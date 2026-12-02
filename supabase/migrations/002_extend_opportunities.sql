-- Migration: Extend opportunities table for full Opportunity Radar module
-- Run this in Supabase SQL Editor
-- Safe to run multiple times.

-- Step 1: Add columns one at a time (each is idempotent)
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS event_description text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS transaction_amount numeric;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS transaction_currency text DEFAULT 'EUR';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS legal_needs text[] DEFAULT '{}';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS bdgs_practice text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS client_status text DEFAULT 'unknown';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS existing_advisers text[] DEFAULT '{}';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS competitors text[] DEFAULT '{}';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS source_name text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS commercial_analysis text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS recommended_action text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS suggested_partner text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS priority_level text DEFAULT 'D';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS priority_score numeric DEFAULT 0;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS score_factors jsonb DEFAULT '{}';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS score_override numeric;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS score_override_reason text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS confidence_details jsonb DEFAULT '{}';
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS source_deal_id text;
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS scoring_version text DEFAULT '2.0.0';

-- Step 2: Update status constraint (drop first to avoid duplicate)
ALTER TABLE opportunities DROP CONSTRAINT IF EXISTS opportunities_status_check;
ALTER TABLE opportunities ADD CONSTRAINT opportunities_status_check
  CHECK (status IN ('new', 'under_review', 'qualified', 'pursuing', 'won', 'lost', 'dismissed'));

-- Step 3: Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_opportunities_priority ON opportunities(priority_level, priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_company ON opportunities(company_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_status ON opportunities(status);
CREATE INDEX IF NOT EXISTS idx_opportunities_detected ON opportunities(detected_at DESC);

-- Step 4: Ensure RLS policies exist for public access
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
