/**
 * GET /api/opportunities/debug
 * =============================
 * Diagnostic endpoint — shows what's in the DB and why backfill might fail.
 * DELETE THIS once backfill works.
 */

import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    let supabase;
    try {
      supabase = createServerClient();
    } catch {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
    }

    // 1. Count opportunities already in DB
    const { data: opps, error: oppsErr } = await (supabase.from("opportunities") as any)
      .select("id, headline, company_id, signal_type, priority_level, priority_score, status, detected_at")
      .order("detected_at", { ascending: false })
      .limit(20);

    // 2. Count and sample deals
    const { data: deals, error: dealsErr } = await (supabase.from("deals") as any)
      .select("id, name, company_id, deal_type, status, amount, source_url")
      .order("announcement_date", { ascending: false })
      .limit(10);

    // 3. Count companies
    const { data: companies } = await (supabase.from("companies") as any)
      .select("id, name")
      .limit(5);

    // 4. Count articles
    const { data: articles } = await (supabase.from("news_articles") as any)
      .select("id, headline, source_url")
      .limit(5);

    // 5. Check if deal company_ids exist in companies table
    const { data: allCompanyIds } = await (supabase.from("companies") as any).select("id");
    const companyIdSet = new Set(((allCompanyIds ?? []) as { id: string }[]).map((c) => c.id));

    const { data: allDeals } = await (supabase.from("deals") as any).select("id, company_id, deal_type, name");
    const dealCompanyCheck = ((allDeals ?? []) as Record<string, unknown>[]).map((d) => ({
      dealId: d.id,
      name: (d.name as string)?.slice(0, 50),
      companyId: d.company_id,
      dealType: d.deal_type,
      companyExists: companyIdSet.has(d.company_id as string),
    }));

    const validDeals = dealCompanyCheck.filter((d) => d.companyExists).length;
    const invalidDeals = dealCompanyCheck.filter((d) => !d.companyExists).length;
    const dealTypes = [...new Set(dealCompanyCheck.map((d) => d.dealType))];

    return NextResponse.json({
      opportunities: {
        count: (opps ?? []).length,
        error: oppsErr?.message ?? null,
        sample: (opps ?? []).slice(0, 5),
      },
      deals: {
        total: (allDeals ?? []).length,
        withValidCompany: validDeals,
        withInvalidCompany: invalidDeals,
        dealTypes,
        error: dealsErr?.message ?? null,
        sample: (deals ?? []).slice(0, 5),
      },
      companies: {
        total: (allCompanyIds ?? []).length,
        sample: (companies ?? []).slice(0, 3),
      },
      articles: {
        total: (articles ?? []).length,
        sample: (articles ?? []).slice(0, 3),
      },
      invalidDealExamples: dealCompanyCheck.filter((d) => !d.companyExists).slice(0, 5),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Debug failed", details: err instanceof Error ? err.message : "Unknown" },
      { status: 500 },
    );
  }
}
