const fs = require('fs');
const path = require('path');

// 12 simulated environmental events with realistic report variants
const EVENTS = [
  {
    id: 'E01',
    name: 'Marina Beach Oil Sheen',
    category: 'pollution',
    lat: 13.0490,
    lon: 80.2820,
    time: '2026-10-01T07:00:00Z',
    reports: [
      'Dark oily sheen and strong petroleum smell on Marina shoreline.',
      'Black oil-like residue floating in seawater along promenade.',
      'Fuel leak odor and dark surface film near beach surf zone.',
      'Petroleum slick washing onto sandy shore near fishing boats.'
    ]
  },
  {
    id: 'E02',
    name: 'Guindy Reserve Scrub Fire',
    category: 'forest fire',
    lat: 12.9690,
    lon: 80.1680,
    time: '2026-10-02T14:00:00Z',
    reports: [
      'Smoke rising from dry brush near reserve boundary.',
      'Flames spreading through scrub vegetation along perimeter fence.',
      'Active brush fire with gray smoke plume over tree canopy.',
      'Charred scrubland and small burning patches near forest trail.'
    ]
  },
  {
    id: 'E03',
    name: 'Velachery Roadside Debris Dumping',
    category: 'illegal dumping',
    lat: 13.0660,
    lon: 80.2450,
    time: '2026-10-03T09:30:00Z',
    reports: [
      'Broken tiles concrete blocks and construction debris dumped roadside.',
      'Demolition waste and masonry rubble blocking public pedestrian pathway.',
      'Truck dumped broken bricks and plaster sacks by service road.',
      'Illegal pile of building refuse dumped beside storm drain.'
    ]
  },
  {
    id: 'E04',
    name: 'Vellore Canal Chemical Discoloration',
    category: 'water contamination',
    lat: 12.9165,
    lon: 79.1325,
    time: '2026-10-04T08:00:00Z',
    reports: [
      'Stream water appears vivid dark green with acrid chemical odor.',
      'Chemical foam and green liquid floating down drainage canal.',
      'Industrial wastewater discharge causing pungent fumes and green water.',
      'Discolored canal stream with strong chemical stench near culvert.'
    ]
  },
  {
    id: 'E05',
    name: 'Vandalur Injured Deer Observation',
    category: 'wildlife incident',
    lat: 12.8700,
    lon: 80.2250,
    time: '2026-10-05T06:30:00Z',
    reports: [
      'Injured deer standing beside forest access road unable to walk.',
      'Spotted deer with visible leg injury found near sanctuary perimeter fence.',
      'Distressed wildlife deer limping along forest roadside verge.',
      'Deer needing rescue after getting stuck near reserve boundary road.'
    ]
  },
  {
    id: 'E06',
    name: 'Adyar River Plastic Waste Accumulation',
    category: 'pollution',
    lat: 13.0500,
    lon: 80.2800,
    time: '2026-10-06T10:00:00Z',
    reports: [
      'Dense plastic bottles and packaging accumulating along river bank.',
      'Large floating mat of disposable plastic trash choking river outlet.',
      'Plastic containers and domestic litter trapped in river vegetation.',
      'River shoreline covered with plastic debris and synthetic waste.'
    ]
  },
  {
    id: 'E07',
    name: 'Coimbatore Industrial Smoke Plume',
    category: 'forest fire',
    lat: 11.0168,
    lon: 76.9558,
    time: '2026-10-07T08:30:00Z',
    reports: [
      'Smoke plume observed rising over western hill slopes.',
      'Hillside brush fire smoke and burning vegetation haze.',
      'Wildfire smoke spreading over Coimbatore foothill forests.',
      'Dense smoke and charred scrub on mountain border.'
    ]
  },
  {
    id: 'E08',
    name: 'Peenya Bengaluru Chemical Solvent Odor',
    category: 'pollution',
    lat: 12.9716,
    lon: 77.5946,
    time: '2026-10-08T09:00:00Z',
    reports: [
      'Severe chemical solvent smell and oily drain water in industrial area.',
      'Intense solvent vapors and petroleum odor rising from open drain.',
      'Acrid chemical fumes and oily film in stormwater channel.',
      'Strong petroleum and solvent odor near industrial factory gates.'
    ]
  },
  {
    id: 'E09',
    name: 'Ennore Tidal Creek Runoff',
    category: 'pollution',
    lat: 13.2000,
    lon: 80.3200,
    time: '2026-10-09T07:00:00Z',
    reports: [
      'Unidentified dark liquid trickling into tidal creek mouth.',
      'Chemical film and dark discolored plume spreading in creek water.',
      'Surface sheen and slight chemical odor near creek bridge channel.',
      'Discoloration and oily residue observed along tidal creek bank.'
    ]
  },
  {
    id: 'E10',
    name: 'Ambattur Sewage Line Overflow',
    category: 'water contamination',
    lat: 13.0900,
    lon: 80.1600,
    time: '2026-10-10T08:00:00Z',
    reports: [
      'Untreated domestic sewage flooding street from ruptured sewer main.',
      'Black wastewater overflowing onto public road with foul odor.',
      'Severe sewage overflow inundating roadside ditch and pavement.',
      'Stagnant foul effluent pooling around pedestrian crossing.'
    ]
  },
  {
    id: 'E11',
    name: 'Madurai River Chemical Dumping',
    category: 'water contamination',
    lat: 9.9252,
    lon: 78.1198,
    time: '2026-10-11T11:00:00Z',
    reports: [
      'Dark chemical discharge entering river water near Madurai bridge.',
      'Industrial dye effluents turning river water purple and foul.',
      'Untreated textile chemical waste floating in river stream.',
      'Strong dye odor and discolored runoff entering riverbed.'
    ]
  },
  {
    id: 'E12',
    name: 'Tirupati Foothills Brush Fire',
    category: 'forest fire',
    lat: 13.6288,
    lon: 79.4192,
    time: '2026-10-12T15:00:00Z',
    reports: [
      'Smoke and burning brush visible along temple foothill path.',
      'Wildfire flames creeping along dry ridge forest vegetation.',
      'Scrub fire sending gray smoke over pilgrimage access route.',
      'Brush burning and charred trees observed on lower hill slopes.'
    ]
  }
];

function generatePairs() {
  const pairs = [];
  let pairId = 1;

  // 1. TRUE RELATED PAIRS (Within same event, slight geo and time offsets)
  for (let eIdx = 0; eIdx < EVENTS.length; eIdx++) {
    const ev = EVENTS[eIdx];
    for (let i = 0; i < ev.reports.length; i++) {
      for (let j = i + 1; j < ev.reports.length; j++) {
        // Slight coordinate variation within 0.5 to 2.5 km
        const latOffset = (j - i) * 0.005;
        const lonOffset = (j - i) * 0.004;
        // Time variation 1 to 8 hours
        const timeOffsetHours = (j - i) * 2.5;
        const timeB = new Date(new Date(ev.time).getTime() + timeOffsetHours * 3600000).toISOString();

        pairs.push({
          pairId: `PAIR-${String(pairId++).padStart(3, '0')}`,
          scenarioCategory: 'Same Event (True Match)',
          groundTruth: 1,
          reportA: {
            title: `${ev.name} Report ${i + 1}`,
            category: ev.category,
            description: ev.reports[i],
            latitude: ev.lat,
            longitude: ev.lon,
            incident_time: ev.time
          },
          reportB: {
            title: `${ev.name} Report ${j + 1}`,
            category: ev.category,
            description: ev.reports[j],
            latitude: ev.lat + latOffset,
            longitude: ev.lon + lonOffset,
            incident_time: timeB
          },
          expectedGeoEligible: true,
          expectedTempEligible: true
        });
      }
    }
  }

  // 2. UNRELATED: Distant locations with similar text (e.g. Marina Beach Oil vs Peenya Chemical vs Madurai River)
  // Text-only methods will fail here; Multi-signal will succeed
  const similarTextDistantPairs = [
    { evA: 0, rA: 0, evB: 7, rB: 0, cat: 'Similar Text, Distant Location (Chennai vs Bengaluru)' },
    { evA: 0, rA: 1, evB: 7, rB: 1, cat: 'Similar Text, Distant Location (Marina vs Peenya)' },
    { evA: 1, rA: 0, evB: 6, rB: 0, cat: 'Similar Text, Distant Location (Guindy Fire vs Coimbatore Fire)' },
    { evA: 1, rA: 1, evB: 6, rB: 1, cat: 'Similar Text, Distant Location (Scrub Fire Guindy vs Coimbatore)' },
    { evA: 1, rA: 2, evB: 11, rB: 0, cat: 'Similar Text, Distant Location (Guindy Fire vs Tirupati Fire)' },
    { evA: 3, rA: 0, evB: 10, rB: 0, cat: 'Similar Text, Distant Location (Vellore Canal vs Madurai River)' },
    { evA: 3, rA: 1, evB: 10, rB: 1, cat: 'Similar Text, Distant Location (Chemical Stream Vellore vs Madurai)' },
    { evA: 5, rA: 0, evB: 2, rB: 0, cat: 'Different Topics, Same City (Plastic Litter vs Construction Dumping)' },
    { evA: 0, rA: 0, evB: 8, rB: 0, cat: 'Similar Text, Borderline Distance (Marina vs Ennore Creek ~22km)' },
    { evA: 0, rA: 2, evB: 8, rB: 1, cat: 'Similar Text, Distant Creek (Marina Oil vs Ennore Creek)' }
  ];

  for (const item of similarTextDistantPairs) {
    const evA = EVENTS[item.evA];
    const evB = EVENTS[item.evB];
    pairs.push({
      pairId: `PAIR-${String(pairId++).padStart(3, '0')}`,
      scenarioCategory: item.cat,
      groundTruth: 0,
      reportA: {
        title: `${evA.name}`,
        category: evA.category,
        description: evA.reports[item.rA],
        latitude: evA.lat,
        longitude: evA.lon,
        incident_time: evA.time
      },
      reportB: {
        title: `${evB.name}`,
        category: evB.category,
        description: evB.reports[item.rB],
        latitude: evB.lat,
        longitude: evB.lon,
        incident_time: evA.time // simultaneous or near-simultaneous
      },
      expectedGeoEligible: false,
      expectedTempEligible: true
    });
  }

  // 3. UNRELATED: Same location, but outside temporal window (e.g. 5 to 15 days later)
  for (let eIdx = 0; eIdx < 8; eIdx++) {
    const ev = EVENTS[eIdx];
    const lateTime = new Date(new Date(ev.time).getTime() + (72 + eIdx * 24) * 3600000).toISOString();
    pairs.push({
      pairId: `PAIR-${String(pairId++).padStart(3, '0')}`,
      scenarioCategory: 'Same Location, Different Time Window (> 48h)',
      groundTruth: 0,
      reportA: {
        title: `${ev.name} Initial`,
        category: ev.category,
        description: ev.reports[0],
        latitude: ev.lat,
        longitude: ev.lon,
        incident_time: ev.time
      },
      reportB: {
        title: `${ev.name} Subsequent Unrelated Event`,
        category: ev.category,
        description: ev.reports[1],
        latitude: ev.lat + 0.002,
        longitude: ev.lon + 0.002,
        incident_time: lateTime
      },
      expectedGeoEligible: true,
      expectedTempEligible: false
    });
  }

  // 4. UNRELATED: Different event in same general area and same time
  const nearbyUnrelated = [
    { evA: 0, evB: 5, cat: 'Nearby Same City Different Incident (Marina Oil vs Adyar River Plastic)' },
    { evA: 0, evB: 2, cat: 'Nearby Same City Different Incident (Marina Oil vs Velachery Dumping)' },
    { evA: 1, evB: 4, cat: 'Nearby Same City Different Incident (Guindy Fire vs Vandalur Deer)' },
    { evA: 2, evB: 5, cat: 'Nearby Same City Different Incident (Velachery Dumping vs Adyar River Plastic)' },
    { evA: 1, evB: 0, cat: 'Nearby Same City Different Incident (Guindy Fire vs Marina Oil)' },
    { evA: 9, evB: 2, cat: 'Nearby Same City Different Incident (Ambattur Sewage vs Velachery Dumping)' }
  ];

  for (const item of nearbyUnrelated) {
    const evA = EVENTS[item.evA];
    const evB = EVENTS[item.evB];
    pairs.push({
      pairId: `PAIR-${String(pairId++).padStart(3, '0')}`,
      scenarioCategory: item.cat,
      groundTruth: 0,
      reportA: {
        title: `${evA.name}`,
        category: evA.category,
        description: evA.reports[0],
        latitude: evA.lat,
        longitude: evA.lon,
        incident_time: evA.time
      },
      reportB: {
        title: `${evB.name}`,
        category: evB.category,
        description: evB.reports[0],
        latitude: evB.lat,
        longitude: evB.lon,
        incident_time: new Date(new Date(evA.time).getTime() + 2 * 3600000).toISOString()
      },
      expectedGeoEligible: true,
      expectedTempEligible: true
    });
  }

  // 5. UNRELATED: Additional Distant Pairs with Shared Keyword "smoke", "fire", "oil", "chemical", "debris"
  const crossCityKeywords = [
    { evA: 0, rA: 3, evB: 7, rB: 2, cat: 'Distant Petroleum/Chemical (Chennai vs Bengaluru)' },
    { evA: 1, rA: 3, evB: 11, rB: 1, cat: 'Distant Fire/Smoke (Guindy vs Tirupati)' },
    { evA: 2, rA: 1, evB: 3, rB: 2, cat: 'Distant Dumping/Waste (Velachery vs Vellore)' },
    { evA: 6, rA: 1, evB: 11, rB: 2, cat: 'Distant Forest Fire (Coimbatore vs Tirupati)' },
    { evA: 7, rA: 3, evB: 10, rB: 3, cat: 'Distant Industrial Chemical (Bengaluru vs Madurai)' },
    { evA: 8, rA: 1, evB: 10, rB: 0, cat: 'Distant Creek Discharge (Ennore vs Madurai River)' },
    { evA: 9, rA: 0, evB: 3, rB: 3, cat: 'Distant Sewage/Canal (Ambattur vs Vellore)' },
    { evA: 4, rA: 0, evB: 1, rB: 3, cat: 'Wildlife vs Forest Fire (Vandalur vs Guindy)' },
    { evA: 5, rA: 1, evB: 9, rB: 2, cat: 'Plastic Trash vs Sewage (Adyar vs Ambattur)' },
    { evA: 2, rA: 3, evB: 8, rB: 3, cat: 'Debris Dumping vs Creek Runoff (Velachery vs Ennore)' },
    { evA: 0, rA: 1, evB: 10, rB: 1, cat: 'Distant Oil vs Dye (Marina vs Madurai)' },
    { evA: 1, rA: 0, evB: 7, rB: 0, cat: 'Smoke vs Solvent (Guindy vs Bengaluru)' },
    { evA: 3, rA: 2, evB: 9, rB: 1, cat: 'Discolored Stream vs Sewage (Vellore vs Ambattur)' },
    { evA: 5, rA: 2, evB: 11, rB: 3, cat: 'River Litter vs Hill Fire (Adyar vs Tirupati)' }
  ];

  for (const item of crossCityKeywords) {
    const evA = EVENTS[item.evA];
    const evB = EVENTS[item.evB];
    pairs.push({
      pairId: `PAIR-${String(pairId++).padStart(3, '0')}`,
      scenarioCategory: item.cat,
      groundTruth: 0,
      reportA: {
        title: `${evA.name}`,
        category: evA.category,
        description: evA.reports[item.rA],
        latitude: evA.lat,
        longitude: evA.lon,
        incident_time: evA.time
      },
      reportB: {
        title: `${evB.name}`,
        category: evB.category,
        description: evB.reports[item.rB],
        latitude: evB.lat,
        longitude: evB.lon,
        incident_time: evA.time
      },
      expectedGeoEligible: false,
      expectedTempEligible: true
    });
  }

  // 6. UNRELATED: Completely disjoint topics and locations
  for (let i = 0; i < 6; i++) {
    const evA = EVENTS[i];
    const evB = EVENTS[11 - i];
    pairs.push({
      pairId: `PAIR-${String(pairId++).padStart(3, '0')}`,
      scenarioCategory: 'Disjoint Location & Topic',
      groundTruth: 0,
      reportA: {
        title: `${evA.name}`,
        category: evA.category,
        description: evA.reports[0],
        latitude: evA.lat,
        longitude: evA.lon,
        incident_time: evA.time
      },
      reportB: {
        title: `${evB.name}`,
        category: evB.category,
        description: evB.reports[2],
        latitude: evB.lat,
        longitude: evB.lon,
        incident_time: evB.time
      },
      expectedGeoEligible: false,
      expectedTempEligible: false
    });
  }

  return pairs;
}

const dir = __dirname;
fs.writeFileSync(path.join(dir, 'labelled_pairs.json'), JSON.stringify(pairs, null, 2));
console.log(`Generated ${pairs.length} labelled report pairs in scripts/evaluation/labelled_pairs.json`);
const relatedCount = pairs.filter(p => p.groundTruth === 1).length;
const unrelatedCount = pairs.filter(p => p.groundTruth === 0).length;
console.log(`Class breakdown: ${relatedCount} Related (Positive), ${unrelatedCount} Unrelated (Negative)`);
