require('dotenv').config();
const { pool } = require('../src/config/db');
const { calculateCorrelation, settings } = require('../src/services/correlationService');

const DEMO_EVENTS = [
  {
    syntheticKey: 'S01',
    title: 'Marina Beach Oil Spill',
    category: 'pollution',
    latitude: 13.0490,
    longitude: 80.2820,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S01-R1',
        title: 'Dark oil sheen on shoreline',
        description: 'A dark oil-like sheen and strong petroleum smell were observed on the Marina shoreline.',
        latitude: 13.0490,
        longitude: 80.2820,
        incident_time: '2026-10-01T07:00:00+05:30',
        source_name: 'Citizen Observer A'
      },
      {
        syntheticKey: 'S01-R2',
        title: 'Possible fuel leak at beach promenade',
        description: 'Strong fuel smell and dark oily water seen near the Marina beach promenade.',
        latitude: 13.0515,
        longitude: 80.2835,
        incident_time: '2026-10-01T09:30:00+05:30',
        source_name: 'Citizen Observer B'
      },
      {
        syntheticKey: 'S01-R3',
        title: 'Black substance floating in surf',
        description: 'Black oily substance and petroleum residue floating close to the beach shoreline.',
        latitude: 13.0470,
        longitude: 80.2805,
        incident_time: '2026-10-01T11:15:00+05:30',
        source_name: 'Fisherman Association'
      }
    ]
  },
  {
    syntheticKey: 'S02',
    title: 'Guindy Reserve Scrub Fire',
    category: 'forest fire',
    latitude: 12.9690,
    longitude: 80.1680,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S02-R1',
        title: 'Smoke near reserve boundary',
        description: 'Smoke and small flames seen in dry brush near the reserve boundary.',
        latitude: 12.9690,
        longitude: 80.1680,
        incident_time: '2026-10-02T14:00:00+05:30',
        source_name: 'Park Patrol'
      },
      {
        syntheticKey: 'S02-R2',
        title: 'Flames in scrub vegetation',
        description: 'A brush fire with thick smoke was observed spreading along the reserve fence.',
        latitude: 12.9715,
        longitude: 80.1705,
        incident_time: '2026-10-02T16:30:00+05:30',
        source_name: 'Trail Hiker'
      },
      {
        syntheticKey: 'S02-R3',
        title: 'Charred vegetation and burning brush',
        description: 'Active brush fire burning through scrubland near the perimeter path.',
        latitude: 12.9680,
        longitude: 80.1665,
        incident_time: '2026-10-02T17:45:00+05:30',
        source_name: 'Local Resident'
      }
    ]
  },
  {
    syntheticKey: 'S03',
    title: 'Velachery Roadside Debris Dumping',
    category: 'illegal dumping',
    latitude: 13.0660,
    longitude: 80.2450,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S03-R1',
        title: 'Waste dumped by roadside',
        description: 'Broken tiles, concrete blocks and construction debris dumped beside the roadside.',
        latitude: 13.0660,
        longitude: 80.2450,
        incident_time: '2026-10-03T09:30:00+05:30',
        source_name: 'Resident Commuter'
      },
      {
        syntheticKey: 'S03-R2',
        title: 'Demolition waste blocking walkway',
        description: 'Large pile of masonry debris and plaster sacks dumped along the service road.',
        latitude: 13.0675,
        longitude: 80.2465,
        incident_time: '2026-10-03T11:00:00+05:30',
        source_name: 'Shop Owner'
      },
      {
        syntheticKey: 'S03-R3',
        title: 'Unlawful rubble dumping',
        description: 'Heavy construction rubble dumped overnight near the stormwater drain.',
        latitude: 13.0650,
        longitude: 80.2435,
        incident_time: '2026-10-03T14:20:00+05:30',
        source_name: 'Sanitation Worker'
      }
    ]
  },
  {
    syntheticKey: 'S04',
    title: 'Vellore Stream Chemical Discoloration',
    category: 'water contamination',
    latitude: 12.9165,
    longitude: 79.1325,
    status: 'Resolved',
    reports: [
      {
        syntheticKey: 'S04-R1',
        title: 'Unusual green color in stream',
        description: 'The stream water appears dark green with a chemical odor near Vellore industrial canal.',
        latitude: 12.9165,
        longitude: 79.1325,
        incident_time: '2026-10-04T08:00:00+05:30',
        source_name: 'Community Watch'
      },
      {
        syntheticKey: 'S04-R2',
        title: 'Chemical foam in watercourse',
        description: 'Foamy chemical discharge flowing downstream with intense pungent smell.',
        latitude: 12.9180,
        longitude: 79.1340,
        incident_time: '2026-10-04T10:15:00+05:30',
        source_name: 'Farmer Group'
      },
      {
        syntheticKey: 'S04-R3',
        title: 'Discolored stream runoff',
        description: 'Industrial runoff giving water vivid green tint and causing foul fumes.',
        latitude: 12.9150,
        longitude: 79.1310,
        incident_time: '2026-10-04T12:45:00+05:30',
        source_name: 'Water Sampler'
      }
    ]
  },
  {
    syntheticKey: 'S05',
    title: 'Vandalur Reserve Injured Deer',
    category: 'wildlife incident',
    latitude: 12.8700,
    longitude: 80.2250,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S05-R1',
        title: 'Injured deer near forest road',
        description: 'An injured deer was standing close to the forest access road unable to move properly.',
        latitude: 12.8700,
        longitude: 80.2250,
        incident_time: '2026-10-05T06:30:00+05:30',
        source_name: 'Morning Driver'
      },
      {
        syntheticKey: 'S05-R2',
        title: 'Deer needing wildlife rescue',
        description: 'A spotted deer with visible leg injury found resting near the forest perimeter wire.',
        latitude: 12.8720,
        longitude: 80.2270,
        incident_time: '2026-10-05T08:15:00+05:30',
        source_name: 'Wildlife Volunteer'
      },
      {
        syntheticKey: 'S05-R3',
        title: 'Distressed animal sighting',
        description: 'Injured young deer stranded near the reserve roadside verge.',
        latitude: 12.8690,
        longitude: 80.2235,
        incident_time: '2026-10-05T09:40:00+05:30',
        source_name: 'Cyclist'
      }
    ]
  },
  {
    syntheticKey: 'S06',
    title: 'Adyar River Plastic Waste Accumulation',
    category: 'pollution',
    latitude: 13.0500,
    longitude: 80.2800,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S06-R1',
        title: 'Plastic litter choking river bend',
        description: 'Plastic bottles, shopping bags and styrofoam collecting in dense layer along riverbank.',
        latitude: 13.0500,
        longitude: 80.2800,
        incident_time: '2026-10-06T10:00:00+05:30',
        source_name: 'College Student'
      },
      {
        syntheticKey: 'S06-R2',
        title: 'Floating plastic debris island',
        description: 'Large floating mat of disposable plastics and refuse blocking water culvert.',
        latitude: 13.0520,
        longitude: 80.2815,
        incident_time: '2026-10-06T13:30:00+05:30',
        source_name: 'Kayaker'
      },
      {
        syntheticKey: 'S06-R3',
        title: 'River shoreline trash accumulation',
        description: 'Accumulation of plastic containers and synthetic trash trapped along bank vegetation.',
        latitude: 13.0485,
        longitude: 80.2785,
        incident_time: '2026-10-06T15:10:00+05:30',
        source_name: 'Morning Jogger'
      }
    ]
  },
  {
    syntheticKey: 'S07',
    title: 'Coimbatore Industrial Smoke Plume',
    category: 'forest fire',
    latitude: 11.0168,
    longitude: 76.9558,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S07-R1',
        title: 'Smoke plume over western hills',
        description: 'Smoke plume observed over foothills west of Coimbatore near forest edge.',
        latitude: 11.0168,
        longitude: 76.9558,
        incident_time: '2026-10-07T08:30:00+05:30',
        source_name: 'Forest Lookout'
      },
      {
        syntheticKey: 'S07-R2',
        title: 'Brush fire smoke on hill slope',
        description: 'Gray smoke and small burning patches observed ascending the hill scrub.',
        latitude: 11.0185,
        longitude: 76.9575,
        incident_time: '2026-10-07T10:45:00+05:30',
        source_name: 'Village Head'
      },
      {
        syntheticKey: 'S07-R3',
        title: 'Wildfire haze near Coimbatore boundary',
        description: 'Active brush burning sending haze and burnt leaf smell over hillside road.',
        latitude: 11.0150,
        longitude: 76.9540,
        incident_time: '2026-10-07T12:00:00+05:30',
        source_name: 'Field Surveyor'
      }
    ]
  },
  {
    syntheticKey: 'S08',
    title: 'Peenya Industrial Solvent Odour',
    category: 'pollution',
    latitude: 12.9716,
    longitude: 77.5946,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S08-R1',
        title: 'Petroleum solvent smell in Bengaluru',
        description: 'Strong petroleum solvent odor and oily drain water in Bengaluru industrial sector.',
        latitude: 12.9716,
        longitude: 77.5946,
        incident_time: '2026-10-08T09:00:00+05:30',
        source_name: 'Factory Supervisor'
      },
      {
        syntheticKey: 'S08-R2',
        title: 'Chemical vapors from open drain',
        description: 'Intense chemical solvent fumes rising from stormwater channel near factories.',
        latitude: 12.9730,
        longitude: 77.5960,
        incident_time: '2026-10-08T11:20:00+05:30',
        source_name: 'Delivery Driver'
      },
      {
        syntheticKey: 'S08-R3',
        title: 'Oily surface and strong petroleum smell',
        description: 'Dark sheen and acrid fuel odors observed around industrial canal junction.',
        latitude: 12.9700,
        longitude: 77.5930,
        incident_time: '2026-10-08T13:40:00+05:30',
        source_name: 'Safety Inspector'
      }
    ]
  },
  {
    syntheticKey: 'S09',
    title: 'Ennore Creek Ambiguous Industrial Runoff',
    category: 'pollution',
    latitude: 13.2000,
    longitude: 80.3200,
    status: 'Under Review',
    reports: [
      {
        syntheticKey: 'S09-R1',
        title: 'Discharge entering creek mouth',
        description: 'Dark discoloration entering tidal creek, source uncertain between factory and barge.',
        latitude: 13.2000,
        longitude: 80.3200,
        incident_time: '2026-10-09T07:00:00+05:30',
        source_name: 'Port Worker'
      },
      {
        // Borderline/ambiguous scenario: distance ~4.5 km, time ~14 h, category: water contamination (differs from pollution)
        syntheticKey: 'S09-R2',
        title: 'Chemical film on creek surface',
        description: 'Thin oily film and slight odor noticed near creek bridge by tidal channel.',
        latitude: 13.2350,
        longitude: 80.3380,
        incident_time: '2026-10-09T21:00:00+05:30',
        source_name: 'Night Angler',
        forcedDecision: 'needs_review',
        forcedReviewStatus: 'pending'
      },
      {
        syntheticKey: 'S09-R3',
        title: 'Slight discolored plume in water',
        description: 'Discoloration observed near channel bend, borderline distance and smell.',
        latitude: 13.2400,
        longitude: 80.3420,
        incident_time: '2026-10-10T01:30:00+05:30',
        source_name: 'Boat Operator',
        forcedDecision: 'needs_review',
        forcedReviewStatus: 'pending'
      }
    ]
  },
  {
    syntheticKey: 'S10',
    title: 'Ambattur Municipal Sewage Overflow',
    category: 'water contamination',
    latitude: 13.0900,
    longitude: 80.1600,
    status: 'Open',
    reports: [
      {
        syntheticKey: 'S10-R1',
        title: 'Sewage overflow onto main roadway',
        description: 'Untreated domestic sewage flooding roadway from broken sewer line with foul odor.',
        latitude: 13.0900,
        longitude: 80.1600,
        incident_time: '2026-10-10T08:00:00+05:30',
        source_name: 'Local Merchant'
      },
      {
        syntheticKey: 'S10-R2',
        title: 'Foul wastewater accumulation in street',
        description: 'Stagnant black wastewater puddle overflowing into pedestrian path from manhole.',
        latitude: 13.0915,
        longitude: 80.1615,
        incident_time: '2026-10-10T10:30:00+05:30',
        source_name: 'Pedestrian'
      },
      {
        syntheticKey: 'S10-R3',
        title: 'Sewage backing up into stormwater ditch',
        description: 'Severe sewage odor and black effluent discharging into street side ditch.',
        latitude: 13.0885,
        longitude: 80.1585,
        incident_time: '2026-10-10T12:15:00+05:30',
        source_name: 'Health Worker'
      }
    ]
  }
];

async function seedDemo(options = {}) {
  const client = await pool.connect();
  const stats = { createdIncidents: 0, updatedIncidents: 0, createdReports: 0, updatedReports: 0, createdLinks: 0, skipped: 0 };

  try {
    if (options.clean) {
      console.log('Cleaning up existing demo-owned records (synthetic_key IS NOT NULL)...');
      await client.query('BEGIN');
      await client.query(`
        DELETE FROM incident_report_links
        WHERE report_id IN (SELECT id FROM incident_reports WHERE synthetic_key IS NOT NULL)
      `);
      await client.query(`DELETE FROM incident_reports WHERE synthetic_key IS NOT NULL`);
      await client.query(`DELETE FROM consolidated_incidents WHERE synthetic_key IS NOT NULL`);
      await client.query('COMMIT');
      console.log('Demo records cleaned successfully. Non-demo records preserved.');
    }

    console.log('Seeding synthetic demonstration dataset...');
    const config = settings();

    for (const ev of DEMO_EVENTS) {
      await client.query('BEGIN');

      // 1. Check or create consolidated incident
      let incidentId;
      const existingInc = await client.query(
        'SELECT id FROM consolidated_incidents WHERE synthetic_key = $1',
        [ev.syntheticKey]
      );

      const firstReportTime = ev.reports[0].incident_time;
      const lastReportTime = ev.reports[ev.reports.length - 1].incident_time;

      if (existingInc.rowCount > 0) {
        incidentId = existingInc.rows[0].id;
        await client.query(
          `UPDATE consolidated_incidents
           SET title = $1, category = $2, latitude = $3, longitude = $4,
               first_reported_at = $5, last_reported_at = $6, report_count = $7, status = $8, updated_at = NOW()
           WHERE id = $9`,
          [ev.title, ev.category, ev.latitude, ev.longitude, firstReportTime, lastReportTime, ev.reports.length, ev.status, incidentId]
        );
        stats.updatedIncidents++;
      } else {
        const createdInc = await client.query(
          `INSERT INTO consolidated_incidents (
             title, category, latitude, longitude, first_reported_at, last_reported_at, report_count, status, synthetic_key
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id`,
          [ev.title, ev.category, ev.latitude, ev.longitude, firstReportTime, lastReportTime, ev.reports.length, ev.status, ev.syntheticKey]
        );
        incidentId = createdInc.rows[0].id;
        stats.createdIncidents++;
      }

      // 2. Insert reports and links
      let anchorReport = null;

      for (let i = 0; i < ev.reports.length; i++) {
        const rep = ev.reports[i];
        let reportId;

        const existingRep = await client.query(
          'SELECT id FROM incident_reports WHERE synthetic_key = $1',
          [rep.syntheticKey]
        );

        if (existingRep.rowCount > 0) {
          reportId = existingRep.rows[0].id;
          await client.query(
            `UPDATE incident_reports
             SET title = $1, category = $2, description = $3, latitude = $4, longitude = $5, incident_time = $6, source_name = $7
             WHERE id = $8`,
            [rep.title, ev.category, rep.description, rep.latitude, rep.longitude, rep.incident_time, rep.source_name, reportId]
          );
          stats.updatedReports++;
        } else {
          const createdRep = await client.query(
            `INSERT INTO incident_reports (
               title, category, description, latitude, longitude, incident_time, source_name, synthetic_key
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING id`,
            [rep.title, ev.category, rep.description, rep.latitude, rep.longitude, rep.incident_time, rep.source_name, rep.syntheticKey]
          );
          reportId = createdRep.rows[0].id;
          stats.createdReports++;
        }

        const currentReportObj = {
          id: reportId,
          title: rep.title,
          category: ev.category,
          description: rep.description,
          latitude: rep.latitude,
          longitude: rep.longitude,
          incident_time: rep.incident_time
        };

        // Calculate honest correlation against anchor report
        let decision = 'no_match';
        let reviewStatus = rep.forcedReviewStatus || null;
        let correlationData = {
          score: null,
          geographicSimilarity: null,
          temporalSimilarity: null,
          semanticSimilarity: null,
          distanceKm: null,
          timeHours: null,
          categoryMatch: null
        };
        let candidateReportId = null;
        let linkReason = 'Synthetic dashboard seed; initial anchor report.';

        if (i === 0) {
          anchorReport = currentReportObj;
        } else {
          candidateReportId = anchorReport.id;
          const corr = calculateCorrelation(currentReportObj, anchorReport, config);
          decision = rep.forcedDecision || corr.decision;
          linkReason = rep.forcedDecision === 'needs_review'
            ? `Synthetic dashboard seed: borderline evidence score (${corr.score.toFixed(2)}) flagged for demonstration.`
            : `Synthetic dashboard seed: correlated with anchor report #${anchorReport.id} (Score: ${corr.score.toFixed(2)}).`;

          correlationData = {
            score: corr.score,
            geographicSimilarity: corr.geographicSimilarity,
            temporalSimilarity: corr.temporalSimilarity,
            semanticSimilarity: corr.semanticSimilarity,
            distanceKm: corr.distanceKm,
            timeHours: corr.timeHours,
            categoryMatch: corr.categoryMatch
          };
        }

        // Upsert link
        await client.query(
          `INSERT INTO incident_report_links (
             report_id, consolidated_incident_id, candidate_report_id, proposed_incident_id,
             correlation_score, geographic_similarity, temporal_similarity, semantic_similarity,
             distance_km, time_difference_hours, category_match, decision, review_status, reason
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
           ON CONFLICT (report_id) DO UPDATE SET
             consolidated_incident_id = EXCLUDED.consolidated_incident_id,
             candidate_report_id = EXCLUDED.candidate_report_id,
             proposed_incident_id = EXCLUDED.proposed_incident_id,
             correlation_score = EXCLUDED.correlation_score,
             geographic_similarity = EXCLUDED.geographic_similarity,
             temporal_similarity = EXCLUDED.temporal_similarity,
             semantic_similarity = EXCLUDED.semantic_similarity,
             distance_km = EXCLUDED.distance_km,
             time_difference_hours = EXCLUDED.time_difference_hours,
             category_match = EXCLUDED.category_match,
             decision = EXCLUDED.decision,
             review_status = EXCLUDED.review_status,
             reason = EXCLUDED.reason`,
          [
            reportId,
            incidentId,
            candidateReportId,
            incidentId,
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
        stats.createdLinks++;
      }

      await client.query('COMMIT');
    }

    console.log('Demo Seeding Summary:', stats);
    return stats;
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error during demo seeding:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  const isClean = process.argv.includes('--clean');
  seedDemo({ clean: isClean })
    .then(() => pool.end())
    .catch(() => {
      pool.end();
      process.exit(1);
    });
}

module.exports = { seedDemo, DEMO_EVENTS };
