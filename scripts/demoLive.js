require('dotenv').config();
const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const LIVE_SCENARIOS = [
  {
    id: 'SCENARIO-01',
    name: 'Clear Match (Nearby, Short Time Window, Similar Words)',
    groundTruth: 'RELATED',
    report: {
      synthetic_key: 'LIVE-S01',
      title: 'Heavy oil sheen along Marina beach',
      category: 'pollution',
      description: 'Heavy dark oil sheen washing ashore near Marina beach with pungent fuel odor.',
      latitude: 13.0500,
      longitude: 80.2825,
      incident_time: '2026-10-01T10:00:00+05:30',
      source_name: 'Beach Visitor Live'
    },
    expectedOutcome: 'suggested_match',
    expectedExplanation: 'Satisfies 10km, 48h, and combined score >= 0.65 threshold.'
  },
  {
    id: 'SCENARIO-02',
    name: 'Different Wording (Same Simulated Event, Alternate Expressions)',
    groundTruth: 'RELATED',
    report: {
      synthetic_key: 'LIVE-S02',
      title: 'Dark greasy residue and strong kerosene smell',
      category: 'pollution',
      description: 'Dark greasy petroleum film floating on coastal seawater accompanied by strong kerosene stench.',
      latitude: 13.0495,
      longitude: 80.2822,
      incident_time: '2026-10-01T08:30:00+05:30',
      source_name: 'Morning Jogger Live'
    },
    expectedOutcome: 'suggested_match',
    expectedExplanation: 'High geographic and temporal similarity compensates for paraphrase vocabulary.'
  },
  {
    id: 'SCENARIO-03',
    name: 'Similar Wording, Distant Locations (Coimbatore vs Chennai)',
    groundTruth: 'UNRELATED',
    report: {
      synthetic_key: 'LIVE-S03',
      title: 'Dark oil sheen and fuel smell on shoreline',
      category: 'pollution',
      description: 'A dark oil-like sheen and strong petroleum smell were observed on the shoreline.',
      latitude: 11.0168,
      longitude: 76.9558, // Coimbatore (~420 km away)
      incident_time: '2026-10-01T08:00:00+05:30',
      source_name: 'Distant Observer Live'
    },
    expectedOutcome: 'no_match',
    expectedExplanation: 'Fails geographic eligibility constraint (> 10 km).'
  },
  {
    id: 'SCENARIO-04',
    name: 'Similar Wording, Different Times (Outside 48h Window)',
    groundTruth: 'UNRELATED',
    report: {
      synthetic_key: 'LIVE-S04',
      title: 'Dark oil sheen on shoreline',
      category: 'pollution',
      description: 'A dark oil-like sheen and strong petroleum smell were observed on the Marina shoreline.',
      latitude: 13.0490,
      longitude: 80.2820,
      incident_time: '2026-10-15T07:00:00+05:30', // 14 days later
      source_name: 'Late Observer Live'
    },
    expectedOutcome: 'no_match',
    expectedExplanation: 'Fails temporal eligibility constraint (> 48 hours).'
  },
  {
    id: 'SCENARIO-05',
    name: 'Nearby but Unrelated (Different Category and Context)',
    groundTruth: 'UNRELATED',
    report: {
      synthetic_key: 'LIVE-S05',
      title: 'Broken concrete rubble dumped by beach parking',
      category: 'illegal dumping',
      description: 'Large pile of masonry rubble, tiles and cement sacks dumped beside the beach car park.',
      latitude: 13.0492,
      longitude: 80.2821,
      incident_time: '2026-10-01T08:00:00+05:30',
      source_name: 'Traffic Officer Live'
    },
    expectedOutcome: 'no_match',
    expectedExplanation: 'Category mismatch and text dissimilarity keep event distinct.'
  },
  {
    id: 'SCENARIO-06',
    name: 'Ambiguous Evidence (Borderline Score / Needs Review)',
    groundTruth: 'AMBIGUOUS',
    report: {
      synthetic_key: 'LIVE-S06',
      title: 'Sludge and chemical residue near water',
      category: 'pollution',
      description: 'Sludge and chemical residue noticed near the edge of water channel.',
      latitude: 13.0750,
      longitude: 80.3000, // ~3.5 km away
      incident_time: '2026-10-01T19:00:00+05:30', // 12h diff
      source_name: 'Borderline Observer Live'
    },
    expectedOutcome: 'needs_review',
    expectedExplanation: 'Combined score falls in review range [0.50, 0.65); flagged for human review.'
  },
  {
    id: 'SCENARIO-07',
    name: 'No Eligible Candidate (Isolated Geographic Area)',
    groundTruth: 'UNRELATED',
    report: {
      synthetic_key: 'LIVE-S07',
      title: 'Discolored irrigation canal in Thanjavur',
      category: 'water contamination',
      description: 'Agricultural drainage canal discolored with dark foam and fertilizer odors.',
      latitude: 10.7905,
      longitude: 79.1378, // Thanjavur
      incident_time: '2026-10-01T09:00:00+05:30',
      source_name: 'Rural Farmer Live'
    },
    expectedOutcome: 'no_match',
    expectedExplanation: 'Zero candidates within geo-temporal envelope; new consolidated incident created with null component scores.'
  },
  {
    id: 'SCENARIO-08',
    name: 'Multiple Candidates Belonging to One Incident',
    groundTruth: 'RELATED',
    report: {
      synthetic_key: 'LIVE-S08',
      title: 'Oily froth near Marina lighthouse',
      category: 'pollution',
      description: 'Oily froth and petroleum odor accumulating around the Marina lighthouse shoreline.',
      latitude: 13.0505,
      longitude: 80.2830,
      incident_time: '2026-10-01T10:45:00+05:30',
      source_name: 'Lighthouse Guard Live'
    },
    expectedOutcome: 'suggested_match',
    expectedExplanation: 'Matches multiple existing reports from incident S01 without creating duplicate incidents.'
  },
  {
    id: 'SCENARIO-09',
    name: 'Boundary Test (Near 10 km Radius Limit)',
    groundTruth: 'BORDERLINE / UNRELATED',
    report: {
      synthetic_key: 'LIVE-S09',
      title: 'Faint odor and oily sheen at North Port',
      category: 'pollution',
      description: 'Faint oil odor noticed near outer port breakwater.',
      latitude: 13.1300,
      longitude: 80.2950, // ~9.1 km from Marina
      incident_time: '2026-10-02T22:00:00+05:30', // ~39 h later
      source_name: 'Port Pilot Live'
    },
    expectedOutcome: 'no_match',
    expectedExplanation: 'Distance ~9.1 km and time ~39h result in heavy linear decay, dropping score below threshold.'
  },
  {
    id: 'SCENARIO-10',
    name: 'Duplicate Submission (Idempotent Re-Submission of Scenario 1)',
    groundTruth: 'DUPLICATE',
    report: {
      synthetic_key: 'LIVE-S01', // Exact same synthetic key as Scenario 1
      title: 'Heavy oil sheen along Marina beach',
      category: 'pollution',
      description: 'Heavy dark oil sheen washing ashore near Marina beach with pungent fuel odor.',
      latitude: 13.0500,
      longitude: 80.2825,
      incident_time: '2026-10-01T10:00:00+05:30',
      source_name: 'Beach Visitor Live'
    },
    expectedOutcome: 'duplicate_detected',
    expectedExplanation: 'Idempotency detects existing report and returns it without inserting duplicate records.'
  }
];

async function runLiveDemonstration() {
  console.log('='.repeat(80));
  console.log('ECO INCIDENT HUB — LIVE CORRELATION DEMONSTRATION (MODE B)');
  console.log('Running 10 realistic scenarios through the live Express REST API & PostgreSQL');
  console.log('='.repeat(80));

  // Clean up any previous LIVE-* demo records for repeatable run
  const cleanClient = await pool.connect();
  try {
    await cleanClient.query('BEGIN');
    await cleanClient.query(`
      DELETE FROM incident_report_links
      WHERE report_id IN (SELECT id FROM incident_reports WHERE synthetic_key LIKE 'LIVE-%')
    `);
    await cleanClient.query(`DELETE FROM incident_reports WHERE synthetic_key LIKE 'LIVE-%'`);
    await cleanClient.query(`DELETE FROM consolidated_incidents WHERE synthetic_key LIKE 'LIVE-%'`);
    await cleanClient.query('COMMIT');
  } catch (e) {
    await cleanClient.query('ROLLBACK');
  } finally {
    cleanClient.release();
  }

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  let passedScenarios = 0;

  try {
    for (const sc of LIVE_SCENARIOS) {
      console.log(`\n▶ [${sc.id}] ${sc.name}`);
      console.log(`  Ground-Truth Label:  ${sc.groundTruth}`);
      console.log(`  Input Report:        "${sc.report.title}" (${sc.report.category})`);
      console.log(`  Location:            (${sc.report.latitude}, ${sc.report.longitude}) | Time: ${sc.report.incident_time}`);

      const resp = await fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sc.report)
      });

      const body = await resp.json();
      const status = resp.status;
      const data = body.data || {};
      const actualDecision = data.isDuplicate ? 'duplicate_detected' : data.decision;
      const corr = data.correlation || {};

      console.log(`  HTTP Response:       ${status}`);
      console.log(`  Assigned Decision:   ${actualDecision} (reviewStatus: ${data.reviewStatus || 'none'})`);
      console.log(`  Incident ID:         #${data.consolidatedIncidentId}`);

      if (corr.score != null) {
        console.log(`  Scores:              Combined=${corr.score} | Geo=${corr.geographicSimilarity} (${corr.distanceKm} km) | Temp=${corr.temporalSimilarity} (${corr.timeHours} h) | Text=${corr.semanticSimilarity}`);
      } else {
        console.log(`  Scores:              No candidate scores (honest null, no fabricated scores)`);
      }
      console.log(`  Engine Explanation:  "${corr.reason || body.message || 'N/A'}"`);

      const passed = (actualDecision === sc.expectedOutcome);
      if (passed) {
        console.log(`  Result:              ✓ PASS (Matched expected behavior)`);
        passedScenarios++;
      } else {
        console.log(`  Result:              ✗ MISMATCH (Expected: ${sc.expectedOutcome}, Got: ${actualDecision})`);
      }
    }

    console.log('\n' + '='.repeat(80));
    console.log(`LIVE DEMONSTRATION COMPLETE: ${passedScenarios} / ${LIVE_SCENARIOS.length} scenarios passed.`);
    console.log('='.repeat(80));
  } finally {
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
}

if (require.main === module) {
  runLiveDemonstration().catch(err => {
    console.error('Demonstration error:', err);
    process.exit(1);
  });
}

module.exports = { runLiveDemonstration, LIVE_SCENARIOS };
