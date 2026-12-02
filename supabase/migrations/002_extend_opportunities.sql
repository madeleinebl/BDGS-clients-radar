-- Migration: Extend opportunities table for full Opportunity Radar module
-- Run this in Supabase SQL Editor

-- Add new columns to opportunities table
ALTER TABLE opportunities
  ADD COLUMN IF NOT EXISTS event_description text,
  ADD COLUMN IF NOT EXISTS transaction_amount numeric,
  ADD COLUMN IF NOT EXISTS transaction_currency text DEFAULT 'EUR',
  ADD COLUMN IF NOT EXISTS legal_needs text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS bdgs_practice text,
  ADD COLUMN IF NOT EXISTS client_status text DEFAULT 'prospect'
    CHECK (client_status IN ('existing_client', 'prospect', 'former_client', 'unknown')),
  ADD COLUMN IF NOT EXISTS existing_advisers text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS competitors text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS source_name text,
  ADD COLUMN IF NOT EXISTS commercial_analysis text,
  ADD COLUMN IF NOT EXISTS recommended_action text,
  ADD COLUMN IF NOT EXISTS suggested_partner text,
  ADD COLUMN IF NOT EXISTS priority_level text DEFAULT 'D'
    CHECK (priority_level IN ('A', 'B', 'C', 'D')),
  ADD COLUMN IF NOT EXISTS priority_score numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS score_factors jsonb DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS score_override numeric,
  ADD COLUMN IF NOT EXISTS score_override_reason text,
  ADD COLUMN IF NOT EXISTS confidence_details jsonb DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS source_deal_id text REFERENCES deals(id),
  ADD COLUMN IF NOT EXISTS scoring_version text DEFAULT '2.0.0';

-- Update status check to include more states
ALTER TABLE opportunities DROP CONSTRAINT IF EXISTS opportunities_status_check;
ALTER TABLE opportunities ADD CONSTRAINT opportunities_status_check
  CHECK (status IN ('new', 'under_review', 'qualified', 'pursuing', 'won', 'lost', 'dismissed'));

-- Add index for priority-based queries
CREATE INDEX IF NOT EXISTS idx_opportunities_priority ON opportunities(priority_level, priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_company ON opportunities(company_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_status ON opportunities(status);
CREATE INDEX IF NOT EXISTS idx_opportunities_detected ON opportunities(detected_at DESC);

-- Allow public read/write for opportunities (no auth yet)
-- (These may already exist — IF NOT EXISTS handles it)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'opportunities' AND policyname = 'Allow public read opportunities'
  ) THEN
    CREATE POLICY "Allow public read opportunities" ON opportunities FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'opportunities' AND policyname = 'Allow public insert opportunities'
  ) THEN
    CREATE POLICY "Allow public insert opportunities" ON opportunities FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'opportunities' AND policyname = 'Allow public update opportunities'
  ) THEN
    CREATE POLICY "Allow public update opportunities" ON opportunities FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
