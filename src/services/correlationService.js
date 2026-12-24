const { haversineKm } = require('./geoService');
const { jaccardSimilarity, tfidfCosineSimilarity } = require('./similarityService');

function settings() {
  return {
    radius: Number(process.env.CORRELATION_RADIUS_KM || 10),
    hours: Number(process.env.CORRELATION_TIME_HOURS || 48),
    threshold: Number(process.env.CORRELATION_THRESHOLD || 0.65),
    reviewThreshold: Number(process.env.CORRELATION_REVIEW_THRESHOLD || 0.50),
    geoWeight: Number(process.env.CORRELATION_GEO_WEIGHT || 0.40),
    tempWeight: Number(process.env.CORRELATION_TEMP_WEIGHT || 0.30),
    textWeight: Number(process.env.CORRELATION_TEXT_WEIGHT || 0.30)
  };
}

function timeDifferenceHours(a, b) {
  const dateA = new Date(a);
  const dateB = new Date(b);
  if (Number.isNaN(dateA.getTime()) || Number.isNaN(dateB.getTime())) {
    throw new TypeError(`Invalid date provided for temporal difference: "${a}", "${b}"`);
  }
  return Math.abs(dateA.getTime() - dateB.getTime()) / 3600000;
}

/**
 * Calculates correlation evidence between a newly submitted report and an existing candidate report.
 *
 * Formula:
 *   G = max(0, 1 - distanceKm / radius)
 *   T = max(0, 1 - timeDifferenceHours / hours)
 *   S = jaccardSimilarity(report.description, candidate.description)
 *   Score = 0.40 * G + 0.30 * T + 0.30 * S
 *
 * Decisions:
 *   - 'suggested_match': eligible, Score >= threshold, category matches
 *   - 'needs_review': eligible, (reviewThreshold <= Score < threshold) OR (Score >= threshold with conflicting category but positive semantic overlap)
 *   - 'no_match': ineligible OR Score < reviewThreshold OR (conflicting category with negligible semantic overlap)
 */
function calculateCorrelation(report, candidate, config = settings(), options = {}) {
  const distanceKm = haversineKm(report.latitude, report.longitude, candidate.latitude, candidate.longitude);
  const timeHours = timeDifferenceHours(report.incident_time, candidate.incident_time);

  const radius = config.radius;
  const hours = config.hours;
  const matchThreshold = config.threshold;
  const reviewThreshold = config.reviewThreshold ?? 0.50;
  const geoWeight = config.geoWeight ?? 0.40;
  const tempWeight = config.tempWeight ?? 0.30;
  const textWeight = config.textWeight ?? 0.30;

  const geographicSimilarity = Math.max(0, 1 - distanceKm / radius);
  const temporalSimilarity = Math.max(0, 1 - timeHours / hours);

  const textMethod = options.textMethod || 'jaccard';
  const semanticSimilarity = textMethod === 'tfidf'
    ? tfidfCosineSimilarity(report.description, candidate.description, options.corpus || [])
    : jaccardSimilarity(report.description, candidate.description);

  const categoryMatch = report.category === candidate.category;
  const eligible = distanceKm <= radius && timeHours <= hours;

  const score = Number(
    (geoWeight * geographicSimilarity + tempWeight * temporalSimilarity + textWeight * semanticSimilarity).toFixed(4)
  );

  let decision = 'no_match';
  let explanation = '';

  if (!eligible) {
    if (distanceKm > radius && timeHours > hours) {
      explanation = `Candidate rejected: distance (${distanceKm.toFixed(2)} km) exceeds ${radius} km and time difference (${timeHours.toFixed(2)} h) exceeds ${hours} h limit.`;
    } else if (distanceKm > radius) {
      explanation = `Candidate rejected: distance (${distanceKm.toFixed(2)} km) exceeds ${radius} km eligibility limit.`;
    } else {
      explanation = `Candidate rejected: time difference (${timeHours.toFixed(2)} h) exceeds ${hours} h eligibility limit.`;
    }
  } else if (!categoryMatch && semanticSimilarity < 0.15) {
    // Unrelated events in the same general area: different category and no supporting description overlap
    decision = 'no_match';
    explanation = `Candidate rejected: category differs ("${report.category}" vs "${candidate.category}") with negligible textual similarity (${semanticSimilarity.toFixed(2)}); distinct environmental events.`;
  } else if (score >= matchThreshold) {
    if (!categoryMatch) {
      decision = 'needs_review';
      explanation = `Candidate flagged for review: high evidence score (${score.toFixed(2)} >= ${matchThreshold}) but category differs ("${report.category}" vs "${candidate.category}").`;
    } else {
      decision = 'suggested_match';
      explanation = `Candidate recommended: geographic (${geographicSimilarity.toFixed(2)}), temporal (${temporalSimilarity.toFixed(2)}), and text (${semanticSimilarity.toFixed(2)}) satisfy matching threshold (${score.toFixed(2)} >= ${matchThreshold}).`;
    }
  } else if (score >= reviewThreshold) {
    decision = 'needs_review';
    explanation = `Candidate flagged for review: evidence score (${score.toFixed(2)}) is borderline within review range [${reviewThreshold}, ${matchThreshold}).`;
  } else {
    decision = 'no_match';
    explanation = `Candidate rejected: similarity score (${score.toFixed(2)}) is below the association threshold (${reviewThreshold}).`;
  }

  return {
    candidateReportId: candidate.id || null,
    candidateIncidentId: candidate.consolidated_incident_id || null,
    distanceKm: Number(distanceKm.toFixed(3)),
    timeHours: Number(timeHours.toFixed(3)),
    geographicSimilarity: Number(geographicSimilarity.toFixed(4)),
    temporalSimilarity: Number(temporalSimilarity.toFixed(4)),
    semanticSimilarity: Number(semanticSimilarity.toFixed(4)),
    categoryMatch,
    score,
    eligible,
    decision,
    reason: explanation
  };
}

/**
 * Deterministically ranks candidates evaluated against a report.
 * Tie-breaker:
 *   1. Higher score
 *   2. Smaller time difference
 *   3. Smaller geographic distance
 *   4. Smaller candidate report ID
 */
function rankCandidates(evaluatedCandidates) {
  return [...evaluatedCandidates].sort((a, b) => {
    if (b.metrics.score !== a.metrics.score) {
      return b.metrics.score - a.metrics.score;
    }
    if (a.metrics.timeHours !== b.metrics.timeHours) {
      return a.metrics.timeHours - b.metrics.timeHours;
    }
    if (a.metrics.distanceKm !== b.metrics.distanceKm) {
      return a.metrics.distanceKm - b.metrics.distanceKm;
    }
    const idA = Number(a.row.id || 0);
    const idB = Number(b.row.id || 0);
    return idA - idB;
  });
}

module.exports = {
  settings,
  timeDifferenceHours,
  calculateCorrelation,
  rankCandidates
};
