/**
 * POST /api/opportunities/backfill
 * =================================
 * Converts existing deals in the database into scored opportunities.
 * Use this once after running the migration, to populate opportunities
 * from the deals that were already detected before the opportunity
 * pipeline existed.
 *
 * Safe to run multiple times — the inserter deduplicates.
 */

import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { detectOpportunities, type ArticleContext } from "@/lib/opportunity-detector";
import { insertDetectedOpportunities } from "@/lib/opportunity-inserter";
import type { DetectedDeal, DealType, DealStatus } from "@/lib/deal-detector";

export async function POST() {
  try {
    let supabase;
    try {
      supabase = createServerClient();
    } catch {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
    }

    // 1. Fetch all deals from the database
    const { data: dbDeals, error: dealsErr } = await supabase
      .from("deals")
      .select("*")
      .order("announcement_date", { ascending: false });

    if (dealsErr) {
      return NextResponse.json({ error: "Failed to fetch deals", details: dealsErr.message }, { status: 500 });
    }

    if (!dbDeals || dbDeals.length === 0) {
      return NextResponse.json({ message: "No deals found in database", opportunities: 0 });
    }

    // 2. Fetch articles for context (linked via source_url or article_companies)
    const { data: dbArticles } = await (supabase.from("news_articles") as any)
      .select("id, headline, source, source_url, category, summary");

    // Build article context map keyed by source URL
    const articleContextMap = new Map<string, ArticleContext>();
    for (const a of (dbArticles ?? []) as Record<string, unknown>[]) {
      const url = a.source_url as string;
      if (url) {
        articleContextMap.set(url, {
          id: (a.id as string) ?? "",
          headline: (a.headline as string) ?? "",
          source: (a.source as string) ?? "",
          sourceUrl: url,
          category: (a.category as string) ?? "general",
          summary: (a.summary as string) ?? "",
        });
      }
    }

    // 3. Convert DB deals to DetectedDeal format
    const detectedDeals: DetectedDeal[] = (dbDeals as Record<string, unknown>[]).map((d) => ({
      name: (d.name as string) ?? "",
      companyId: (d.company_id as string) ?? "",
      companyName: (d.name as string)?.split("—")[0]?.trim() ?? "Unknown",
      dealType: ((d.deal_type as string) ?? "M&A") as DealType,
      counterparty: (d.counterparty as string) ?? null,
      amount: (d.amount as number) ?? null,
      currency: (d.currency as string) ?? "EUR",
      status: ((d.status as string) ?? "announced") as DealStatus,
      announcementDate: (d.announcement_date as string) ?? "",
      summary: (d.summary as string) ?? "",
      source: (d.source as string) ?? "",
      sourceUrl: (d.source_url as string) ?? "",
      buyers: (d.buyers as string[]) ?? [],
      sellers: (d.sellers as string[]) ?? [],
      advisors: (d.advisors as string[]) ?? [],
      confidence: "medium" as const, // Existing deals are reasonably confident
      matchReason: "backfill from existing deals",
    }));

    // 4. Build deal ID map (deal fingerprint → DB id)
    // Fingerprint must match format in opportunity-detector: companyId:dealType:YYYY-MM
    const dealIdMap = new Map<string, string>();
    for (const d of dbDeals as Record<string, unknown>[]) {
      const companyId = (d.company_id as string) ?? "";
      const dealType = (d.deal_type as string) ?? "";
      const dateStr = (d.announcement_date as string) ?? "";
      const monthKey = dateStr.slice(0, 7); // YYYY-MM
      const fingerprint = `${companyId}:${dealType}:${monthKey}`;
      dealIdMap.set(fingerprint, d.id as string);
    }

    // 5. Fetch valid company IDs to filter out deals with missing FK references
    const { data: companyRows } = await (supabase.from("companies") as any).select("id");
    const validCompanyIds = new Set(
      ((companyRows ?? []) as { id: string }[]).map((c) => c.id),
    );

    // Filter out deals whose company_id doesn't exist in companies table
    const validDeals = detectedDeals.filter((d) => validCompanyIds.has(d.companyId));
    const fkSkipped = detectedDeals.length - validDeals.length;

    // 6. Run the opportunity detection pipeline
    const { opportunities, skippedReasons } = detectOpportunities(
      validDeals,
      articleContextMap,
      dealIdMap,
    );

    // Sanitise: ensure source_article_id is null (not empty string) for UUID column
    for (const opp of opportunities) {
      if (!opp.source_article_id) {
        opp.source_article_id = null;
      }
    }

    if (opportunities.length === 0) {
      return NextResponse.json({
        message: "No opportunities generated",
        dealsProcessed: detectedDeals.length,
        validDeals: validDeals.length,
        fkSkipped,
        skipped: skippedReasons.length,
        skippedReasons: skippedReasons.slice(0, 10),
        articleMapSize: articleContextMap.size,
        dealIdMapSize: dealIdMap.size,
        sampleDealTypes: [...new Set(validDeals.map((d) => d.dealType))],
      });
    }

    // 7. Insert into database with deduplication
    const result = await insertDetectedOpportunities(supabase, opportunities);

    return NextResponse.json({
      message: "Backfill complete",
      dealsProcessed: detectedDeals.length,
      validDeals: validDeals.length,
      fkSkipped,
      opportunitiesGenerated: opportunities.length,
      inserted: result.inserted,
      updated: result.updated,
      skippedDuplicates: result.skipped,
      skippedLowConfidence: skippedReasons.length,
      details: result.details.slice(0, 30),
    });
  } catch (err) {
    console.error("[Backfill] Error:", err);
    return NextResponse.json(
      { error: "Backfill failed", details: err instanceof Error ? err.message : "Unknown" },
      { status: 500 },
    );
  }
}
