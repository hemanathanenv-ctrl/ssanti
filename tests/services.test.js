const test = require('node:test');
const assert = require('node:assert/strict');
const { haversineKm, isValidCoordinate } = require('../src/services/geoService');
const { jaccardSimilarity, tfidfCosineSimilarity, tokens, tokenize } = require('../src/services/similarityService');
const { timeDifferenceHours, calculateCorrelation, rankCandidates, settings } = require('../src/services/correlationService');

test('Haversine: returns 0 for identical coordinates', () => {
  assert.equal(haversineKm(13.0827, 80.2707, 13.0827, 80.2707), 0);
  assert.equal(haversineKm(0, 0, 0, 0), 0);
  assert.equal(haversineKm(-45.5, 170.2, -45.5, 170.2), 0);
});

test('Haversine: known distance approximation (~111 km per latitude degree)', () => {
  const d = haversineKm(0, 0, 1, 0);
  assert.ok(Math.abs(d - 111.19) < 0.5, `Expected ~111.19 km, got ${d}`);
});

test('Haversine: known real-world distance between Chennai and Vellore (~125-135 km)', () => {
  const chennaiLat = 13.0827, chennaiLon = 80.2707;
  const velloreLat = 12.9165, velloreLon = 79.1325;
  const d = haversineKm(chennaiLat, chennaiLon, velloreLat, velloreLon);
  assert.ok(d > 120 && d < 140, `Chennai-Vellore distance expected ~125-135 km, got ${d}`);
});

test('Haversine: rejects invalid coordinates with RangeError', () => {
  assert.throws(() => haversineKm(95, 0, 0, 0), RangeError);
  assert.throws(() => haversineKm(0, -190, 0, 0), RangeError);
  assert.throws(() => haversineKm('invalid', 0, 0, 0), RangeError);
});

test('Coordinate validation utility works accurately', () => {
  assert.equal(isValidCoordinate(13.0, 80.0), true);
  assert.equal(isValidCoordinate(-90, 180), true);
  assert.equal(isValidCoordinate(91, 50), false);
  assert.equal(isValidCoordinate(50, -181), false);
  assert.equal(isValidCoordinate(NaN, 50), false);
});

test('Temporal similarity: measures absolute time difference in hours', () => {
  assert.equal(timeDifferenceHours('2026-09-20T00:00:00Z', '2026-09-20T12:00:00Z'), 12);
  assert.equal(timeDifferenceHours('2026-09-20T12:00:00Z', '2026-09-20T00:00:00Z'), 12);
  assert.equal(timeDifferenceHours('2026-09-20T08:00:00+05:30', '2026-09-20T02:30:00Z'), 0);
});

test('Temporal similarity: rejects invalid date formats with TypeError', () => {
  assert.throws(() => timeDifferenceHours('not-a-date', '2026-09-20T00:00:00Z'), TypeError);
});

test('Jaccard similarity: identical, overlapping, and disjoint token sets', () => {
  // Identical text
  assert.equal(jaccardSimilarity('Dark oil spill observed on beach', 'Dark oil spill observed on beach'), 1);

  // Overlapping text
  const overlap = jaccardSimilarity('Dark oil spill on beach promenade', 'Oil spill and dark oily water near beach');
  assert.ok(overlap > 0.35, `Overlap score expected > 0.35, got ${overlap}`);

  // Completely disjoint text
  assert.equal(jaccardSimilarity('Chemical factory fumes', 'Injured deer on highway'), 0);

  // Empty or stop-word only text
  assert.equal(jaccardSimilarity('', ''), 0);
  assert.equal(jaccardSimilarity('the in at to', 'a of on with'), 0);
});

test('TF-IDF Cosine similarity: behaves consistently with semantic overlap', () => {
  const simIdentical = tfidfCosineSimilarity('Dark oil sheen on water', 'Dark oil sheen on water');
  assert.ok(Math.abs(simIdentical - 1.0) < 0.001);

  const simDisjoint = tfidfCosineSimilarity('Dark oil sheen', 'Injured deer forest');
  assert.equal(simDisjoint, 0);

  const simOverlap = tfidfCosineSimilarity('Dark oil sheen on beach', 'Oil leak observed at beach');
  assert.ok(simOverlap > 0.3);
});

test('Correlation: clear match groups nearby reports with similar descriptions', () => {
  const config = { radius: 10, hours: 48, threshold: 0.65, reviewThreshold: 0.50 };
  const reportA = {
    id: 1,
    latitude: 13.050,
    longitude: 80.282,
    incident_time: '2026-09-20T07:00:00Z',
    description: 'Dark oil spill on Marina beach shoreline',
    category: 'pollution'
  };
  const reportB = {
    id: 2,
    latitude: 13.052,
    longitude: 80.284,
    incident_time: '2026-09-20T09:00:00Z',
    description: 'Oil spill and dark oily water on Marina beach',
    category: 'pollution'
  };

  const res = calculateCorrelation(reportB, reportA, config);
  assert.equal(res.eligible, true);
  assert.ok(res.score >= 0.65, `Score expected >= 0.65, got ${res.score}`);
  assert.equal(res.decision, 'suggested_match');
  assert.ok(res.reason.includes('satisfy matching threshold'));
});

test('Correlation: outside geographic or temporal boundary is ineligible', () => {
  const config = { radius: 10, hours: 48, threshold: 0.65, reviewThreshold: 0.50 };
  const reportA = {
    id: 1,
    latitude: 13.05,
    longitude: 80.28,
    incident_time: '2026-09-20T07:00:00Z',
    description: 'Oil spill on beach',
    category: 'pollution'
  };

  // Too far (Coimbatore ~420km away)
  const reportDistant = {
    id: 2,
    latitude: 11.01,
    longitude: 76.95,
    incident_time: '2026-09-20T08:00:00Z',
    description: 'Oil spill on beach',
    category: 'pollution'
  };
  const resDistant = calculateCorrelation(reportDistant, reportA, config);
  assert.equal(resDistant.eligible, false);
  assert.equal(resDistant.decision, 'no_match');
  assert.ok(resDistant.reason.includes('exceeds 10 km eligibility limit'));

  // Too late (5 days later)
  const reportLate = {
    id: 3,
    latitude: 13.052,
    longitude: 80.282,
    incident_time: '2026-09-25T07:00:00Z',
    description: 'Oil spill on beach',
    category: 'pollution'
  };
  const resLate = calculateCorrelation(reportLate, reportA, config);
  assert.equal(resLate.eligible, false);
  assert.equal(resLate.decision, 'no_match');
  assert.ok(resLate.reason.includes('exceeds 48 h eligibility limit'));
});

test('Correlation: ambiguous/borderline evidence results in needs_review', () => {
  const config = { radius: 10, hours: 48, threshold: 0.65, reviewThreshold: 0.50 };
  const reportA = {
    id: 1,
    latitude: 13.050,
    longitude: 80.280,
    incident_time: '2026-09-20T07:00:00Z',
    description: 'Unusual black sludge noticed near water edge',
    category: 'pollution'
  };

  // Distance ~3.5km, time difference 12h, partial text overlap
  const reportBorderline = {
    id: 2,
    latitude: 13.075,
    longitude: 80.300,
    incident_time: '2026-09-20T19:00:00Z',
    description: 'Sludge and chemical residue near edge of water',
    category: 'pollution'
  };

  const res = calculateCorrelation(reportBorderline, reportA, config);
  assert.equal(res.eligible, true);
  assert.ok(res.score >= 0.50 && res.score < 0.65, `Expected score in [0.50, 0.65), got ${res.score}`);
  assert.equal(res.decision, 'needs_review');
  assert.ok(res.reason.includes('borderline'));
});

test('Correlation: conflicting category with high similarity flags needs_review', () => {
  const config = { radius: 10, hours: 48, threshold: 0.65, reviewThreshold: 0.50 };
  const reportA = {
    id: 1,
    latitude: 13.050,
    longitude: 80.280,
    incident_time: '2026-09-20T07:00:00Z',
    description: 'Chemical drums leaking liquid into stream',
    category: 'pollution'
  };

  const reportB = {
    id: 2,
    latitude: 13.051,
    longitude: 80.281,
    incident_time: '2026-09-20T08:00:00Z',
    description: 'Chemical drums leaking liquid into stream',
    category: 'water contamination' // Different category
  };

  const res = calculateCorrelation(reportB, reportA, config);
  assert.equal(res.eligible, true);
  assert.ok(res.score >= 0.65);
  assert.equal(res.categoryMatch, false);
  assert.equal(res.decision, 'needs_review');
  assert.ok(res.reason.includes('category differs'));
});

test('rankCandidates: deterministically breaks ties by score, time, distance, and ID', () => {
  const candidate1 = {
    row: { id: 10 },
    metrics: { score: 0.75, timeHours: 4.0, distanceKm: 2.0 }
  };
  const candidate2 = {
    row: { id: 5 },
    metrics: { score: 0.85, timeHours: 2.0, distanceKm: 1.5 }
  };
  const candidate3 = {
    row: { id: 8 },
    metrics: { score: 0.75, timeHours: 2.0, distanceKm: 2.0 } // Same score as #1, but closer in time
  };
  const candidate4 = {
    row: { id: 3 },
    metrics: { score: 0.75, timeHours: 2.0, distanceKm: 1.0 } // Same score & time as #3, closer in distance
  };

  const ranked = rankCandidates([candidate1, candidate2, candidate3, candidate4]);
  assert.equal(ranked[0].row.id, 5);  // Highest score (0.85)
  assert.equal(ranked[1].row.id, 3);  // Score 0.75, time 2.0h, dist 1.0km
  assert.equal(ranked[2].row.id, 8);  // Score 0.75, time 2.0h, dist 2.0km
  assert.equal(ranked[3].row.id, 10); // Score 0.75, time 4.0h
});
