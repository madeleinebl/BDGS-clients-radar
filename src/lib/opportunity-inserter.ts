/**
 * Opportunity Inserter
 * ====================
 * Takes scored OpportunityInsertRow objects from opportunity-detector
 * and inserts them into the Supabase opportunities table, with deduplication.
 *
 * Dedup strategy:
 *  - Same company + same signal_type within 30 days → skip (same opportunity)
 *  - If new data enriches existing opportunity (e.g. amount, advisers) → update
 *  - Scoring is re-run on updates to keep scores fresh
 *
 * Design constraints:
 *  - Never overwrite user-set fields (score overrides, client status set by user, manual notes)
 *  - Never fabricate data — only insert what the detection pipeline provides
 *  - Preserve source_deal_id linkage
 */

import type { OpportunityInsertRow } from "./opportunity-detector";

interface SupabaseClient {
  from(table: string): any;
}

interface InsertResult {
  inserted: number;
  skipped: number;
  updated: number;
  details: string[];
}

export async function insertDetectedOpportunities(
  db: SupabaseClient,
  opportunities: OpportunityInsertRow[],
): Promise<InsertResult> {
  const result: InsertResult = { inserted: 0, skipped: 0, updated: 0, details: [] };

  if (opportunities.length === 0) return result;

  // Fetch existing opportunities for dedup (last 90 days)
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const { data: existingRaw } = await db
    .from("opportunities")
    .select("id, company_id, signal_type, detected_at, transaction_amount, existing_advisers, score_override, client_status")
    .gte("detected_at", ninetyDaysAgo.toISOString());

  const existing = (existingRaw ?? []) as Array<{
    id: string;
    company_id: string;
    signal_type: string;
    detected_at: string;
    transaction_amount: number | null;
    existing_advisers: string[] | null;
    score_override: number | null;
    client_status: string;
  }>;

  for (const opp of opportunities) {
    // Dedup: same company + same signal type within ±30 days
    const oppDate = new Date(opp.detected_at);
    const duplicate = existing.find((e) => {
      if (e.company_id !== opp.company_id) return false;
      if (e.signal_type !== opp.signal_type) return false;
      const existDate = new Date(e.detected_at);
      const daysDiff = Math.abs(oppDate.getTime() - existDate.getTime()) / (1000 * 60 * 60 * 24);
      return daysDiff <= 30;
    });

    if (duplicate) {
      // Check if we can enrich the existing opportunity
      const updates: Record<string, unknown> = {};
      const updateReasons: string[] = [];

      // If new opportunity has amount and existing doesn't → update
      if (opp.transaction_amount !== null && duplicate.transaction_amount === null) {
        updates.transaction_amount = opp.transaction_amount;
        updates.transaction_currency = opp.transaction_currency;
        updateReasons.push(`amount → ${opp.transaction_currency} ${opp.transaction_amount}M`);
      }

      // Merge advisers: add new ones not already present
      const existingAdvisers = new Set(duplicate.existing_advisers ?? []);
      const newAdvisers = opp.existing_advisers.filter((a) => !existingAdvisers.has(a));
      if (newAdvisers.length > 0) {
        updates.existing_advisers = [...(duplicate.existing_advisers ?? []), ...newAdvisers];
        updateReasons.push(`advisers +${newAdvisers.length}: ${newAdvisers.join(", ")}`);
      }

      // Update score only if user has NOT overridden it
      if (duplicate.score_override === null) {
        updates.priority_score = opp.priority_score;
        updates.priority_level = opp.priority_level;
        updates.score_factors = opp.score_factors;
        updates.commercial_analysis = opp.commercial_analysis;
        updates.recommended_action = opp.recommended_action;
        updates.scoring_version = opp.scoring_version;
        if (updateReasons.length > 0) {
          updateReasons.push("re-scored");
        }
      }

      // Never overwrite user-set client_status (if changed from 'unknown')
      // Never overwrite score_override

      if (Object.keys(updates).length > 0 && updateReasons.length > 0) {
        const { error } = await db
          .from("opportunities")
          .update(updates)
          .eq("id", duplicate.id);

        if (!error) {
          result.updated++;
          result.details.push(`Updated "${opp.headline}": ${updateReasons.join("; ")}`);
          // Update in-memory for intra-batch dedup
          if (updates.existing_advisers) {
            duplicate.existing_advisers = updates.existing_advisers as string[];
          }
          if (updates.transaction_amount !== undefined) {
            duplicate.transaction_amount = updates.transaction_amount as number | null;
          }
        } else {
          result.skipped++;
          result.details.push(`Update failed (${error.message}): ${opp.headline}`);
        }
      } else {
        result.skipped++;
        result.details.push(`Skipped (duplicate of existing): ${opp.headline}`);
      }
      continue;
    }

    // Insert new opportunity
    const { error } = await (db.from("opportunities") as any).insert(opp);

    if (error) {
      result.skipped++;
      result.details.push(`Insert failed (${error.message}): ${opp.headline}`);
    } else {
      result.inserted++;
      result.details.push(`Inserted: ${opp.headline} [${opp.priority_level}/${opp.priority_score}]`);
      // Add to existing array for intra-batch dedup
      existing.push({
        id: "new",
        company_id: opp.company_id,
        signal_type: opp.signal_type,
        detected_at: opp.detected_at,
        transaction_amount: opp.transaction_amount,
        existing_advisers: opp.existing_advisers,
        score_override: null,
        client_status: opp.client_status,
      });
    }
  }

  return result;
}
