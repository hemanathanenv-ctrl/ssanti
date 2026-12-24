const router = require('express').Router();
const db = require('../config/db');
const { body, validationResult } = require('express-validator');

/**
 * GET /api/incidents/reviews/pending
 * Lists all reports with associations awaiting administrative review.
 */
router.get('/reviews/pending', async (req, res, next) => {
  try {
    const pending = await db.query(
      `SELECT l.report_id,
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
              l.reason,
              l.created_at AS linked_at,
              r.title AS report_title,
              r.category AS report_category,
              r.description AS report_description,
              r.latitude AS report_latitude,
              r.longitude AS report_longitude,
              r.incident_time AS report_incident_time,
              r.source_name AS report_source,
              cand.title AS candidate_title,
              cand.description AS candidate_description,
              cand.category AS candidate_category,
              cand.incident_time AS candidate_incident_time,
              ci.title AS incident_title,
              ci.status AS incident_status
       FROM incident_report_links l
       JOIN incident_reports r ON r.id = l.report_id
       LEFT JOIN incident_reports cand ON cand.id = l.candidate_report_id
       LEFT JOIN consolidated_incidents ci ON ci.id = l.consolidated_incident_id
       WHERE l.review_status = 'pending'
       ORDER BY l.created_at DESC`
    );
    res.json({ data: pending.rows });
  } catch (e) {
    next(e);
  }
});

/**
 * POST /api/incidents/reviews/:reportId/confirm
 * Human reviewer confirms proposed association.
 */
router.post('/reviews/:reportId/confirm', async (req, res, next) => {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const reportId = req.params.reportId;

    const linkRes = await client.query(
      'SELECT * FROM incident_report_links WHERE report_id = $1 FOR UPDATE',
      [reportId]
    );
    if (!linkRes.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Report link not found' });
    }

    const currentLink = linkRes.rows[0];
    if (currentLink.review_status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `Report is not pending review (current status: ${currentLink.review_status || 'none'})`
      });
    }

    const updatedLink = await client.query(
      `UPDATE incident_report_links
       SET review_status = 'confirmed',
           decision = 'confirmed',
           reviewed_at = NOW(),
           reason = reason || ' [Confirmed by administrator review]'
       WHERE report_id = $1
       RETURNING *`,
      [reportId]
    );

    // Check if incident still has any other pending reviews
    const pendingCount = await client.query(
      "SELECT count(*) FROM incident_report_links WHERE consolidated_incident_id = $1 AND review_status = 'pending'",
      [currentLink.consolidated_incident_id]
    );
    if (Number(pendingCount.rows[0].count) === 0) {
      await client.query(
        "UPDATE consolidated_incidents SET status = 'Open', updated_at = NOW() WHERE id = $1 AND status = 'Under Review'",
        [currentLink.consolidated_incident_id]
      );
    }

    await client.query('COMMIT');
    res.json({
      message: 'Association confirmed successfully.',
      data: updatedLink.rows[0]
    });
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally {
    client.release();
  }
});

/**
 * POST /api/incidents/reviews/:reportId/reject
 * Human reviewer rejects proposed association, safely separating it into a standalone incident.
 */
router.post('/reviews/:reportId/reject', async (req, res, next) => {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const reportId = req.params.reportId;

    const linkRes = await client.query(
      'SELECT * FROM incident_report_links WHERE report_id = $1 FOR UPDATE',
      [reportId]
    );
    if (!linkRes.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Report link not found' });
    }

    const currentLink = linkRes.rows[0];
    if (currentLink.review_status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `Report is not pending review (current status: ${currentLink.review_status || 'none'})`
      });
    }

    const originalIncidentId = currentLink.consolidated_incident_id;

    // Fetch report details to create standalone incident
    const reportRes = await client.query('SELECT * FROM incident_reports WHERE id = $1', [reportId]);
    const report = reportRes.rows[0];

    // Create a new separate consolidated incident for the rejected report
    const newIncident = await client.query(
      `INSERT INTO consolidated_incidents (title, category, latitude, longitude, first_reported_at, last_reported_at, report_count, status)
       VALUES ($1, $2, $3, $4, $5, $5, 1, 'Open')
       RETURNING *`,
      [report.title, report.category, report.latitude, report.longitude, report.incident_time]
    );
    const newIncidentId = newIncident.rows[0].id;

    // Update the link to point to the new incident, marking as rejected
    const updatedLink = await client.query(
      `UPDATE incident_report_links
       SET consolidated_incident_id = $1,
           review_status = 'rejected',
           decision = 'rejected',
           reviewed_at = NOW(),
           reason = reason || ' [Association rejected by administrator review; separated into distinct incident]'
       WHERE report_id = $2
       RETURNING *`,
      [newIncidentId, reportId]
    );

    // Update the original incident: decrement report count and recalculate time bounds
    const remainingReports = await client.query(
      `SELECT r.incident_time
       FROM incident_report_links l
       JOIN incident_reports r ON r.id = l.report_id
       WHERE l.consolidated_incident_id = $1
       ORDER BY r.incident_time`,
      [originalIncidentId]
    );

    if (remainingReports.rowCount > 0) {
      const firstTime = remainingReports.rows[0].incident_time;
      const lastTime = remainingReports.rows[remainingReports.rowCount - 1].incident_time;
      await client.query(
        `UPDATE consolidated_incidents
         SET report_count = $1,
             first_reported_at = $2,
             last_reported_at = $3,
             updated_at = NOW()
         WHERE id = $4`,
        [remainingReports.rowCount, firstTime, lastTime, originalIncidentId]
      );
    }

    // Check if original incident still has pending reviews
    const pendingCount = await client.query(
      "SELECT count(*) FROM incident_report_links WHERE consolidated_incident_id = $1 AND review_status = 'pending'",
      [originalIncidentId]
    );
    if (Number(pendingCount.rows[0].count) === 0) {
      await client.query(
        "UPDATE consolidated_incidents SET status = 'Open', updated_at = NOW() WHERE id = $1 AND status = 'Under Review'",
        [originalIncidentId]
      );
    }

    await client.query('COMMIT');
    res.json({
      message: 'Association rejected; report separated into independent consolidated incident.',
      data: {
        newIncidentId,
        link: updatedLink.rows[0]
      }
    });
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally {
    client.release();
  }
});

/**
 * GET /api/incidents
 * Paginated consolidated incidents with filters.
 */
router.get('/', async (req, res, next) => {
  try {
    const { category, status, keyword, minScore, page = 1, limit = 10 } = req.query;
    const vals = [];
    const where = [];

    const add = (sql, v) => {
      vals.push(v);
      where.push(sql.replace('?', `$${vals.length}`));
    };

    if (category) add('i.category = ?', category);
    if (status) add('i.status = ?', status);
    if (keyword) {
      vals.push(`%${keyword}%`);
      where.push(`i.title ILIKE $${vals.length}`);
    }
    if (minScore) {
      vals.push(+minScore);
      where.push(`scores.average_score >= $${vals.length}`);
    }

    const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const joins = `
      LEFT JOIN (
        SELECT consolidated_incident_id,
               AVG(correlation_score) AS average_score,
               MAX(correlation_score) AS best_score
        FROM incident_report_links
        WHERE correlation_score IS NOT NULL
        GROUP BY consolidated_incident_id
      ) scores ON scores.consolidated_incident_id = i.id
    `;

    const total = await db.query(`SELECT count(*) FROM consolidated_incidents i ${joins} ${clause}`, vals);
    const lim = Math.min(Math.max(1, +limit || 10), 100);
    const off = (Math.max(1, +page || 1) - 1) * lim;

    const list = await db.query(
      `SELECT i.*,
              scores.average_score,
              scores.best_score
       FROM consolidated_incidents i
       ${joins}
       ${clause}
       ORDER BY i.last_reported_at DESC
       LIMIT $${vals.length + 1} OFFSET $${vals.length + 2}`,
      [...vals, lim, off]
    );

    res.json({
      data: list.rows,
      pagination: {
        page: +page || 1,
        limit: lim,
        total: Number(total.rows[0].count)
      }
    });
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/incidents/:id
 * Retrieve single consolidated incident with all associated reports and evidence.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const incident = await db.query('SELECT * FROM consolidated_incidents WHERE id = $1', [req.params.id]);
    if (!incident.rowCount) {
      return res.status(404).json({ error: 'Consolidated incident not found' });
    }

    const reports = await db.query(
      `SELECT r.*,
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
              l.candidate_report_id,
              l.proposed_incident_id,
              l.reason
       FROM incident_reports r
       JOIN incident_report_links l ON l.report_id = r.id
       WHERE l.consolidated_incident_id = $1
       ORDER BY r.incident_time ASC`,
      [req.params.id]
    );

    res.json({
      data: {
        ...incident.rows[0],
        reports: reports.rows
      }
    });
  } catch (e) {
    next(e);
  }
});

/**
 * PATCH /api/incidents/:id/status
 * Updates incident status.
 */
router.patch('/:id/status', body('status').isIn(['Open', 'Under Review', 'Resolved']), async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Validation failed', details: errors.array() });
  }

  try {
    const result = await db.query(
      'UPDATE consolidated_incidents SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [req.body.status, req.params.id]
    );
    if (!result.rowCount) {
      return res.status(404).json({ error: 'Consolidated incident not found' });
    }
    res.json({ data: result.rows[0] });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
