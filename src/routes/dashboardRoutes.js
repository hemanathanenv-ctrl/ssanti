const router = require('express').Router();
const db = require('../config/db');

/**
 * GET /api/dashboard/summary
 * Provides database-derived statistics, grouped count, pending reviews, and recent activity.
 */
router.get('/summary', async (req, res, next) => {
  try {
    const stats = await db.query(`
      SELECT
        (SELECT count(*) FROM incident_reports) AS total_reports,
        (SELECT count(*) FROM consolidated_incidents) AS total_incidents,
        (SELECT count(*) FROM incident_report_links WHERE decision = 'suggested_match' OR (decision = 'seeded' AND correlation_score IS NOT NULL AND correlation_score < 0.999)) AS grouped_reports,
        (SELECT count(*) FROM incident_report_links WHERE review_status = 'pending') AS pending_reviews,
        (SELECT count(*) FROM incident_report_links WHERE decision = 'confirmed') AS confirmed_reviews,
        (SELECT count(*) FROM incident_report_links WHERE decision = 'rejected') AS rejected_reviews
    `);

    const recentReports = await db.query(`
      SELECT r.id, r.title, r.category, r.incident_time, l.decision, l.review_status, l.correlation_score
      FROM incident_reports r
      LEFT JOIN incident_report_links l ON l.report_id = r.id
      ORDER BY r.created_at DESC
      LIMIT 6
    `);

    const recentIncidents = await db.query(`
      SELECT id, title, category, status, report_count, first_reported_at, last_reported_at
      FROM consolidated_incidents
      ORDER BY updated_at DESC
      LIMIT 6
    `);

    res.json({
      data: {
        total_reports: Number(stats.rows[0].total_reports),
        total_incidents: Number(stats.rows[0].total_incidents),
        grouped_reports: Number(stats.rows[0].grouped_reports),
        pending_reviews: Number(stats.rows[0].pending_reviews),
        confirmed_reviews: Number(stats.rows[0].confirmed_reviews),
        rejected_reviews: Number(stats.rows[0].rejected_reviews),
        recentReports: recentReports.rows,
        recentIncidents: recentIncidents.rows
      }
    });
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/dashboard/categories
 * Distribution of consolidated incidents by environmental category.
 */
router.get('/categories', async (req, res, next) => {
  try {
    const r = await db.query(`
      SELECT category, count(*)::int AS count
      FROM consolidated_incidents
      GROUP BY category
      ORDER BY count DESC
    `);
    res.json({ data: r.rows });
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/dashboard/trends
 * 30-day reporting volume and status breakdown.
 */
router.get('/trends', async (req, res, next) => {
  try {
    const r = await db.query(`
      SELECT to_char(date_trunc('day', incident_time), 'YYYY-MM-DD') AS day,
             count(*)::int AS count
      FROM incident_reports
      WHERE incident_time >= NOW() - INTERVAL '30 days'
      GROUP BY 1
      ORDER BY 1
    `);

    const s = await db.query(`
      SELECT status, count(*)::int AS count
      FROM consolidated_incidents
      GROUP BY status
      ORDER BY status
    `);

    res.json({
      data: {
        reports: r.rows,
        statuses: s.rows
      }
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
