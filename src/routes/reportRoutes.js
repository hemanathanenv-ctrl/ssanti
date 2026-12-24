const router = require('express').Router();
const db = require('../config/db');
const { validateReport, handleValidation } = require('../validators/reportValidator');
const { calculateCorrelation, rankCandidates, settings } = require('../services/correlationService');

/**
 * POST /api/reports
 * Intakes, validates, evaluates against candidate reports, makes explainable decision,
 * and persists records atomically in PostgreSQL.
 */
router.post('/', validateReport, handleValidation, async (req, res, next) => {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const input = req.body;
    const config = settings();

    // Idempotency check for synthetic demo reports or identical re-submissions
    if (input.synthetic_key) {
      const existing = await client.query(
        'SELECT r.*, l.consolidated_incident_id, l.decision, l.review_status FROM incident_reports r LEFT JOIN incident_report_links l ON l.report_id = r.id WHERE r.synthetic_key = $1',
        [input.synthetic_key]
      );
      if (existing.rowCount > 0) {
        await client.query('COMMIT');
        return res.status(200).json({
          message: 'Report already exists (idempotent submission)',
          data: {
            report: existing.rows[0],
            consolidatedIncidentId: existing.rows[0].consolidated_incident_id,
            grouped: existing.rows[0].decision === 'suggested_match',
            decision: existing.rows[0].decision,
            reviewStatus: existing.rows[0].review_status,
            isDuplicate: true
          }
        });
      }
    } else {
      // Check for exact duplicate within short time window
      const exactDup = await client.query(
        `SELECT r.*, l.consolidated_incident_id, l.decision FROM incident_reports r
         JOIN incident_report_links l ON l.report_id = r.id
         WHERE r.title = $1 AND r.category = $2 AND r.description = $3
           AND ABS(r.latitude - $4) < 0.0001 AND ABS(r.longitude - $5) < 0.0001
           AND ABS(EXTRACT(EPOCH FROM (r.incident_time - $6::timestamptz))) < 300
         LIMIT 1`,
        [input.title, input.category, input.description, input.latitude, input.longitude, input.incident_time]
      );
      if (exactDup.rowCount > 0) {
        await client.query('COMMIT');
        return res.status(200).json({
          message: 'Exact duplicate report detected; existing record returned',
          data: {
            report: exactDup.rows[0],
            consolidatedIncidentId: exactDup.rows[0].consolidated_incident_id,
            grouped: exactDup.rows[0].decision === 'suggested_match',
            decision: exactDup.rows[0].decision,
            isDuplicate: true
          }
        });
      }
    }

    // Retrieve eligible candidates within temporal window
    const candidates = await client.query(
      `SELECT r.*, l.consolidated_incident_id
       FROM incident_reports r
       JOIN incident_report_links l ON l.report_id = r.id
       WHERE r.incident_time BETWEEN $1::timestamptz - ($2 || ' hours')::interval
                                 AND $1::timestamptz + ($2 || ' hours')::interval`,
      [input.incident_time, config.hours]
    );

    // Evaluate all candidates
    const evaluated = [];
    for (const row of candidates.rows) {
      const metrics = calculateCorrelation(input, row, config);
      if (metrics.eligible) {
        evaluated.push({ row, metrics });
      }
    }

    // Rank candidates deterministically
    const ranked = rankCandidates(evaluated);
    const best = ranked.length > 0 ? ranked[0] : null;

    // Insert original report (immutable)
    const reportRes = await client.query(
      `INSERT INTO incident_reports (title, category, description, latitude, longitude, incident_time, source_name, synthetic_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.title,
        input.category,
        input.description,
        input.latitude,
        input.longitude,
        input.incident_time,
        input.source_name || null,
        input.synthetic_key || null
      ]
    );
    const newReport = reportRes.rows[0];

    let incidentId;
    let decision = 'no_match';
    let reviewStatus = null;
    let candidateReportId = null;
    let proposedIncidentId = null;
    let linkReason = '';
    let correlationData = null;

    if (!best) {
      // Scenario 7: No eligible candidates within geo-temporal boundary
      decision = 'no_match';
      linkReason = 'No eligible candidate within geographic and temporal boundaries; created a new consolidated incident.';

      const createdInc = await client.query(
        `INSERT INTO consolidated_incidents (title, category, latitude, longitude, first_reported_at, last_reported_at, report_count, status, synthetic_key)
         VALUES ($1, $2, $3, $4, $5, $5, 1, 'Open', $6)
         RETURNING id`,
        [input.title, input.category, input.latitude, input.longitude, input.incident_time, input.incident_synthetic_key || null]
      );
      incidentId = createdInc.rows[0].id;

      // DO NOT fabricate 1.00 scores! Store nulls.
      correlationData = {
        score: null,
        geographicSimilarity: null,
        temporalSimilarity: null,
        semanticSimilarity: null,
        distanceKm: null,
        timeHours: null,
        categoryMatch: null,
        eligible: false,
        decision: 'no_match',
        reason: linkReason
      };
    } else {
      candidateReportId = best.row.id;
      proposedIncidentId = best.row.consolidated_incident_id;
      decision = best.metrics.decision;
      linkReason = best.metrics.reason;
      correlationData = best.metrics;

      if (decision === 'suggested_match') {
        // High confidence match: associate directly with existing consolidated incident
        incidentId = proposedIncidentId;
        await client.query(
          `UPDATE consolidated_incidents
           SET first_reported_at = LEAST(first_reported_at, $1),
               last_reported_at = GREATEST(last_reported_at, $1),
               report_count = report_count + 1,
               updated_at = NOW()
           WHERE id = $2`,
          [input.incident_time, incidentId]
        );
      } else if (decision === 'needs_review') {
        // Ambiguous / borderline match: link with pending review status
        incidentId = proposedIncidentId;
        reviewStatus = 'pending';
        // Set incident status to 'Under Review' to alert human reviewers
        await client.query(
          `UPDATE consolidated_incidents
           SET first_reported_at = LEAST(first_reported_at, $1),
               last_reported_at = GREATEST(last_reported_at, $1),
               report_count = report_count + 1,
               status = 'Under Review',
               updated_at = NOW()
           WHERE id = $2`,
          [input.incident_time, incidentId]
        );
      } else {
        // Eligible candidate existed but score too low (< reviewThreshold)
        decision = 'no_match';
        const createdInc = await client.query(
          `INSERT INTO consolidated_incidents (title, category, latitude, longitude, first_reported_at, last_reported_at, report_count, status, synthetic_key)
           VALUES ($1, $2, $3, $4, $5, $5, 1, 'Open', $6)
           RETURNING id`,
          [input.title, input.category, input.latitude, input.longitude, input.incident_time, input.incident_synthetic_key || null]
        );
        incidentId = createdInc.rows[0].id;
      }
    }

    // Persist explicit link with honest component scores
    await client.query(
      `INSERT INTO incident_report_links (
         report_id, consolidated_incident_id, candidate_report_id, proposed_incident_id,
         correlation_score, geographic_similarity, temporal_similarity, semantic_similarity,
         distance_km, time_difference_hours, category_match, decision, review_status, reason
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        newReport.id,
        incidentId,
        candidateReportId,
        proposedIncidentId,
        correlationData.score,
        correlationData.geographicSimilarity,
        correlationData.temporalSimilarity,
        correlationData.semanticSimilarity,
        correlationData.distanceKm,
        correlationData.timeHours,
        correlationData.categoryMatch,
        decision,
        reviewStatus,
        linkReason
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      data: {
        report: newReport,
        consolidatedIncidentId: incidentId,
        grouped: decision === 'suggested_match',
        decision,
        reviewStatus,
        correlation: correlationData
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

/**
 * GET /api/reports
 * Paginated reports with search and category filters.
 */
router.get('/', async (req, res, next) => {
  try {
    const { category, keyword, startDate, endDate, page = 1, limit = 10 } = req.query;
    const where = [];
    const values = [];

    const add = (clause, val) => {
      values.push(val);
      where.push(clause.replace('?', `$${values.length}`));
    };

    if (category) add('r.category = ?', category);
    if (keyword) {
      values.push(`%${keyword}%`);
      const p = `$${values.length}`;
      where.push(`(r.title ILIKE ${p} OR r.description ILIKE ${p})`);
    }
    if (startDate) add('r.incident_time >= ?', startDate);
    if (endDate) add('r.incident_time <= ?', endDate);

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const countRes = await db.query(`SELECT COUNT(*) FROM incident_reports r ${whereClause}`, values);

    const lim = Math.min(Math.max(1, +limit || 10), 100);
    const off = (Math.max(1, +page || 1) - 1) * lim;

    const dataRes = await db.query(
      `SELECT r.*, l.consolidated_incident_id, l.correlation_score, l.decision, l.review_status, l.reason
       FROM incident_reports r
       JOIN incident_report_links l ON l.report_id = r.id
       ${whereClause}
       ORDER BY r.incident_time DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, lim, off]
    );

    res.json({
      data: dataRes.rows,
      pagination: {
        page: +page || 1,
        limit: lim,
        total: Number(countRes.rows[0].count)
      }
    });
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/reports/:id
 * Retrieve single report with full evidence links.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT r.*,
              l.consolidated_incident_id,
              l.candidate_report_id,
              l.proposed_incident_id,
              l.correlation_score,
              l.geographic_similarity,
              l.temporal_similarity,
              l.semantic_similarity,
              l.distance_km,
              l.time_difference_hours,
              l.category_match,
              l.decision,
              l.review_status,
              l.reviewed_at,
              l.reason
       FROM incident_reports r
       JOIN incident_report_links l ON l.report_id = r.id
       WHERE r.id = $1`,
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({ error: 'Report not found' });
    }
    res.json({ data: result.rows[0] });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
