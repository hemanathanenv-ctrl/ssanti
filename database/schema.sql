-- Environmental Incident Correlation System schema (PostgreSQL 17)
CREATE TYPE incident_status AS ENUM ('Open', 'Under Review', 'Resolved');

CREATE TABLE IF NOT EXISTS consolidated_incidents (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK(category IN ('pollution','illegal dumping','forest fire','water contamination','wildlife incident','other')),
  latitude DOUBLE PRECISION NOT NULL CHECK(latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK(longitude BETWEEN -180 AND 180),
  first_reported_at TIMESTAMPTZ NOT NULL,
  last_reported_at TIMESTAMPTZ NOT NULL,
  report_count INTEGER NOT NULL DEFAULT 1,
  status incident_status NOT NULL DEFAULT 'Open',
  synthetic_key VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incident_reports (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK(category IN ('pollution','illegal dumping','forest fire','water contamination','wildlife incident','other')),
  description TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK(latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK(longitude BETWEEN -180 AND 180),
  incident_time TIMESTAMPTZ NOT NULL,
  source_name VARCHAR(160),
  synthetic_key VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incident_report_links (
  report_id BIGINT PRIMARY KEY REFERENCES incident_reports(id) ON DELETE RESTRICT,
  consolidated_incident_id BIGINT NOT NULL REFERENCES consolidated_incidents(id) ON DELETE RESTRICT,
  candidate_report_id BIGINT REFERENCES incident_reports(id) ON DELETE RESTRICT,
  proposed_incident_id BIGINT REFERENCES consolidated_incidents(id) ON DELETE RESTRICT,
  correlation_score NUMERIC(5,4),
  geographic_similarity NUMERIC(5,4),
  temporal_similarity NUMERIC(5,4),
  semantic_similarity NUMERIC(5,4),
  distance_km NUMERIC(8,3),
  time_difference_hours NUMERIC(8,3),
  category_match BOOLEAN,
  decision VARCHAR(40) NOT NULL DEFAULT 'seeded' CHECK (decision IN ('seeded', 'suggested_match', 'needs_review', 'no_match', 'confirmed', 'rejected')),
  review_status VARCHAR(40) CHECK (review_status IS NULL OR review_status IN ('pending', 'confirmed', 'rejected')),
  reviewed_at TIMESTAMPTZ,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_time ON incident_reports(incident_time);
CREATE INDEX IF NOT EXISTS idx_reports_category ON incident_reports(category);
CREATE INDEX IF NOT EXISTS idx_reports_synthetic_key ON incident_reports(synthetic_key);
CREATE INDEX IF NOT EXISTS idx_links_incident ON incident_report_links(consolidated_incident_id);
CREATE INDEX IF NOT EXISTS idx_links_review_status ON incident_report_links(review_status);
CREATE INDEX IF NOT EXISTS idx_links_decision ON incident_report_links(decision);
CREATE INDEX IF NOT EXISTS idx_incidents_status_category ON consolidated_incidents(status, category);
CREATE INDEX IF NOT EXISTS idx_incidents_synthetic_key ON consolidated_incidents(synthetic_key);
