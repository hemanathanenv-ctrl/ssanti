-- Migration 001: Add review workflow and synthetic demo keys (Additive, Safe & Idempotent)

ALTER TABLE consolidated_incidents
  ADD COLUMN IF NOT EXISTS synthetic_key VARCHAR(100);

ALTER TABLE incident_reports
  ADD COLUMN IF NOT EXISTS synthetic_key VARCHAR(100);

ALTER TABLE incident_report_links
  ADD COLUMN IF NOT EXISTS candidate_report_id BIGINT REFERENCES incident_reports(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS proposed_incident_id BIGINT REFERENCES consolidated_incidents(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS decision VARCHAR(40) NOT NULL DEFAULT 'seeded',
  ADD COLUMN IF NOT EXISTS review_status VARCHAR(40),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Allow NULL component scores for unmatched reports (no fabricated perfect scores)
ALTER TABLE incident_report_links
  ALTER COLUMN correlation_score DROP NOT NULL,
  ALTER COLUMN geographic_similarity DROP NOT NULL,
  ALTER COLUMN temporal_similarity DROP NOT NULL,
  ALTER COLUMN semantic_similarity DROP NOT NULL,
  ALTER COLUMN distance_km DROP NOT NULL,
  ALTER COLUMN time_difference_hours DROP NOT NULL,
  ALTER COLUMN category_match DROP NOT NULL;

-- Safe check constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'incident_link_decision_check'
  ) THEN
    ALTER TABLE incident_report_links
      ADD CONSTRAINT incident_link_decision_check
      CHECK (decision IN ('seeded', 'suggested_match', 'needs_review', 'no_match', 'confirmed', 'rejected'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'incident_link_review_check'
  ) THEN
    ALTER TABLE incident_report_links
      ADD CONSTRAINT incident_link_review_check
      CHECK (review_status IS NULL OR review_status IN ('pending', 'confirmed', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reports_synthetic_key ON incident_reports(synthetic_key);
CREATE INDEX IF NOT EXISTS idx_incidents_synthetic_key ON consolidated_incidents(synthetic_key);
CREATE INDEX IF NOT EXISTS idx_links_review_status ON incident_report_links(review_status);
CREATE INDEX IF NOT EXISTS idx_links_decision ON incident_report_links(decision);
