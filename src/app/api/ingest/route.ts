/**
 * POST /api/ingest
 * ================
 * Triggers RSS feed ingestion.
 *
 * When Supabase is configured: fetches articles, scores them, and upserts
 * into the database (skipping duplicates via external_id).
 *
 * When Supabase is not configured: returns the ingested articles as JSON
 * for preview / debugging purposes.
 *
 * This endpoint is designed to be called by a cron job (e.g. Vercel Cron)
 * or manually from the Settings page.
 */

import { NextResponse } from "next/server";
import { ingestAllFeeds } from "@/lib/rss/ingest";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { detectDeals, type ArticleInput } from "@/lib/deal-detector";
import { insertDetectedDeals } from "@/lib/deal-inserter";
import { detectOpportunities, type ArticleContext } from "@/lib/opportunity-detector";
import { insertDetectedOpportunities } from "@/lib/opportunity-inserter";
import type { Database } from "@/lib/supabase/types";

export async function POST() {
  try {
    const articles = await ingestAllFeeds();

    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        status: "preview",
        message:
          "Supabase not configured — showing ingested articles without saving.",
        count: articles.length,
        articles: articles.slice(0, 20), // Limit preview
      });
    }

    // When Supabase IS configured, upsert articles
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();

    type NewsInsert = Database["public"]["Tables"]["news_articles"]["Insert"];
    const rows: NewsInsert[] = articles.map((article) => ({
      external_id: article.externalId,
      headline: article.headline,
      source: article.source,
      source_url: article.sourceUrl,
      published_at: article.publishedAt,
      category: article.category as "M&A" | "Financing" | "Regulatory" | "Earnings" | "Management" | "Restructuring" | "IPO" | "Infrastructure" | "Credit" | "Other",
      summary: article.summary || null,
      feed_source: article.feedSource,
      scoring_version: "1.0.0",
    }));

    // Batch upsert in chunks of 50
    let inserted = 0;
    let skipped = 0;
    const CHUNK = 50;

    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error, count } = await (db.from("news_articles") as any)
        .upsert(chunk, { onConflict: "external_id", ignoreDuplicates: true });

      if (error) {
        console.warn(`[Radar] Upsert chunk error: ${error.message}`);
        skipped += chunk.length;
      } else {
        inserted += count ?? chunk.length;
      }
    }

    // ── Phase 2: Detect deals from newly ingested articles ──────────────
    let dealResult = { inserted: 0, skipped: 0, updated: 0, details: [] as string[] };
    let detectedDeals: ReturnType<typeof detectDeals> = [];

    try {
      // Fetch monitored companies
      const { data: companiesRaw } = await db.from("companies").select("*");
      const companies = (companiesRaw ?? []) as Array<{ id: string; name: string }>;

      if (companies.length > 0 && articles.length > 0) {
        // Convert ingested articles to ArticleInput format
        const articleInputs: ArticleInput[] = articles.map((a) => ({
          headline: a.headline,
          summary: a.summary || "",
          sourceUrl: a.sourceUrl,
          source: a.source,
          publishedAt: a.publishedAt,
        }));

        detectedDeals = detectDeals(articleInputs, companies);
        console.log(`[Radar] Deal detection: ${detectedDeals.length} deals detected from ${articles.length} articles`);

        if (detectedDeals.length > 0) {
          dealResult = await insertDetectedDeals(db, detectedDeals);
          console.log(`[Radar] Deal insertion: ${dealResult.inserted} new, ${dealResult.updated} updated, ${dealResult.skipped} skipped`);
        }
      }
    } catch (dealErr) {
      console.error("[Radar] Deal detection error:", dealErr);
      // Don't fail the whole ingest — article ingestion already succeeded
    }

    // ── Phase 2.5: Detect opportunities from deals ────────────────────────
    let oppResult = { inserted: 0, skipped: 0, updated: 0, details: [] as string[] };

    try {
      if (detectedDeals.length > 0) {
        // Build article context map (sourceUrl → article context)
        const articleContextMap = new Map<string, ArticleContext>();
        for (const a of articles) {
          articleContextMap.set(a.sourceUrl, {
            id: a.externalId || "",
            headline: a.headline,
            source: a.source,
            sourceUrl: a.sourceUrl,
            category: a.category,
            summary: a.summary || "",
          });
        }

        // Build deal ID map: fetch recently inserted deals to get their DB IDs
        const dealIdMap = new Map<string, string>();
        try {
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          const { data: recentDeals } = await db
            .from("deals")
            .select("id, company_id, deal_type, announcement_date")
            .gte("announcement_date", thirtyDaysAgo.toISOString().slice(0, 10));

          for (const d of (recentDeals ?? []) as Array<{ id: string; company_id: string; deal_type: string; announcement_date: string }>) {
            const fingerprint = `${d.company_id}:${d.deal_type}:${d.announcement_date.slice(0, 7)}`;
            dealIdMap.set(fingerprint, d.id);
          }
        } catch {
          // Non-critical — opportunities will just have null source_deal_id
        }

        // Run opportunity detection pipeline
        const { opportunities, skippedReasons } = detectOpportunities(
          detectedDeals,
          articleContextMap,
          dealIdMap,
        );

        console.log(`[Radar] Opportunity detection: ${opportunities.length} opportunities from ${detectedDeals.length} deals (${skippedReasons.length} skipped)`);

        if (opportunities.length > 0) {
          oppResult = await insertDetectedOpportunities(db, opportunities);
          console.log(`[Radar] Opportunity insertion: ${oppResult.inserted} new, ${oppResult.updated} updated, ${oppResult.skipped} skipped`);
        }
      }
    } catch (oppErr) {
      console.error("[Radar] Opportunity detection error:", oppErr);
      // Don't fail the whole ingest — deals and articles already succeeded
    }

    // ── Phase 3: Auto-generate daily briefing ───────────────────────────
    let briefingTitle: string | null = null;

    try {
      const briefingRes = await fetch(
        new URL("/api/generate-briefing", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "daily" }) },
      );
      if (briefingRes.ok) {
        const briefingData = await briefingRes.json();
        if (briefingData.status === "ok") {
          briefingTitle = briefingData.title;
          console.log(`[Radar] Briefing generated: ${briefingTitle}`);
        }
      }
    } catch (briefingErr) {
      console.error("[Radar] Briefing generation error:", briefingErr);
    }

    return NextResponse.json({
      status: "ok",
      fetched: articles.length,
      articles_inserted: inserted,
      articles_skipped: skipped,
      deals_detected: dealResult.inserted + dealResult.updated + dealResult.skipped,
      deals_inserted: dealResult.inserted,
      deals_updated: dealResult.updated,
      deals_skipped: dealResult.skipped,
      deal_details: dealResult.details,
      opportunities_detected: oppResult.inserted + oppResult.updated + oppResult.skipped,
      opportunities_inserted: oppResult.inserted,
      opportunities_updated: oppResult.updated,
      opportunities_skipped: oppResult.skipped,
      opportunity_details: oppResult.details,
      briefing: briefingTitle,
    });
  } catch (err) {
    console.error("[Radar] Ingestion error:", err);
    return NextResponse.json(
      { status: "error", message: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}

// Also support GET for easy browser / cron testing
export async function GET() {
  return POST();
}
