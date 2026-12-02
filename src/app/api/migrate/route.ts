import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

/**
 * POST /api/migrate — Run schema migrations
 * This endpoint extends the opportunities table for the Opportunity Radar module.
 * Safe to run multiple times (all operations use IF NOT EXISTS / ADD COLUMN IF NOT EXISTS).
 */
export async function POST() {
  try {
    let supabase;
    try {
      supabase = createServerClient();
    } catch {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
    }

    const results: string[] = [];

    // Add new columns one by one (Supabase doesn't support multi-statement ALTER easily via API)
    const columns = [
      { name: "event_description", type: "text" },
      { name: "transaction_amount", type: "numeric" },
      { name: "transaction_currency", type: "text", default: "'EUR'" },
      { name: "legal_needs", type: "text[]", default: "'{}'" },
      { name: "bdgs_practice", type: "text" },
      { name: "client_status", type: "text", default: "'prospect'" },
      { name: "existing_advisers", type: "text[]", default: "'{}'" },
      { name: "competitors", type: "text[]", default: "'{}'" },
      { name: "source_url", type: "text" },
      { name: "source_name", type: "text" },
      { name: "commercial_analysis", type: "text" },
      { name: "recommended_action", type: "text" },
      { name: "suggested_partner", type: "text" },
      { name: "priority_level", type: "text", default: "'D'" },
      { name: "priority_score", type: "numeric", default: "0" },
      { name: "score_factors", type: "jsonb", default: "'{}'" },
      { name: "score_override", type: "numeric" },
      { name: "score_override_reason", type: "text" },
      { name: "confidence_details", type: "jsonb", default: "'{}'" },
      { name: "source_deal_id", type: "text" },
      { name: "scoring_version", type: "text", default: "'2.0.0'" },
    ];

    for (const col of columns) {
      const defaultClause = col.default ? ` DEFAULT ${col.default}` : "";
      const { error } = await (supabase as any).rpc("exec_sql", {
        sql: `ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS ${col.name} ${col.type}${defaultClause};`,
      });
      if (error) {
        // Try direct query if rpc doesn't exist
        results.push(`${col.name}: ${error.message}`);
      } else {
        results.push(`${col.name}: OK`);
      }
    }

    // Try to update the status constraint
    const constraintSql = `
      ALTER TABLE opportunities DROP CONSTRAINT IF EXISTS opportunities_status_check;
      ALTER TABLE opportunities ADD CONSTRAINT opportunities_status_check
        CHECK (status IN ('new', 'under_review', 'qualified', 'pursuing', 'won', 'lost', 'dismissed'));
    `;
    const { error: constraintError } = await (supabase as any).rpc("exec_sql", { sql: constraintSql });
    results.push(`status_constraint: ${constraintError ? constraintError.message : "OK"}`);

    return NextResponse.json({
      status: "migration_attempted",
      message: "If rpc exec_sql is not available, run the SQL file directly in Supabase SQL Editor: supabase/migrations/002_extend_opportunities.sql",
      results,
    });
  } catch (err) {
    console.error("[Migrate] Error:", err);
    return NextResponse.json(
      { error: "Migration failed", details: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
