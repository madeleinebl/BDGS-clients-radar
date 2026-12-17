/**
 * Data access layer
 * =================
 * When Supabase is configured (env vars present), reads from the database.
 * Otherwise falls back to sample-data.ts so the app works without a DB.
 *
 * All data returned represents publicly sourced information only.
 */

import { createServerClient } from "./server";

// Check if Supabase server env vars are available (read dynamically, not at build)
function isSupabaseReady(): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  const ready = Boolean(url && key);
  if (!ready) {
    console.warn("[Radar] Supabase server not configured — URL:", url ? "set" : "MISSING", "Service Key:", key ? "set" : "MISSING");
  }
  return ready;
}

function getDb() {
  return createServerClient();
}
import {
  companies as sampleCompanies,
  newsArticles as sampleNews,
  deals as sampleDeals,
  opportunities as sampleOpportunities,
  briefings as sampleBriefings,
  watchlistItems as sampleWatchlist,
  getCompanyById as sampleGetCompanyById,
  getCompanyName as sampleGetCompanyName,
  getNewsByCompany as sampleGetNewsByCompany,
  getDealsByCompany as sampleGetDealsByCompany,
  getOpportunitiesByCompany as sampleGetOpportunitiesByCompany,
} from "@/data/sample-data";

// Sample-data by-id helpers (inline, since sample-data.ts doesn't export them all)
const sampleGetDealById = (id: string) => sampleDeals.find((d) => d.id === id);
const sampleGetOpportunityById = (id: string) => sampleOpportunities.find((o) => o.id === id);
const sampleGetBriefingById = (id: string) => sampleBriefings.find((b) => b.id === id);
const sampleGetNewsArticleById = (id: string) => sampleNews.find((n) => n.id === id);
import type {
  Company,
  CompanyContact,
  NewsArticle,
  Deal,
  Opportunity,
  Briefing,
  WatchlistItem,
} from "@/data/sample-data";

// Re-export types for convenience
export type { Company, CompanyContact, NewsArticle, Deal, Opportunity, Briefing, WatchlistItem };

// ─── Helper: snake_case DB row → camelCase app type ────────────────────────────

function mapCompany(row: Record<string, unknown>): Company {
  return {
    id: row.id as string,
    name: row.name as string,
    sector: row.sector as string,
    country: row.country as string,
    website: (row.website as string) ?? "",
    description: (row.description as string) ?? "",
    isPublic: row.is_public as boolean,
    ticker: row.ticker as string | undefined,
    exchange: row.exchange as string | undefined,
    dealCount: row.deal_count as number,
    latestNewsDate: (row.latest_news_date as string) ?? "",
    watchlisted: row.watchlisted as boolean,
    monitoringStatus: row.monitoring_status as Company["monitoringStatus"],
    priority: row.priority as Company["priority"],
    notes: row.notes as string | null | undefined,
  };
}

function mapNewsArticle(
  row: Record<string, unknown>,
  companyIds: string[] = [],
): NewsArticle {
  return {
    id: row.id as string,
    headline: row.headline as string,
    source: row.source as string,
    sourceUrl: row.source_url as string,
    publishedAt: row.published_at as string,
    companyIds,
    category: row.category as NewsArticle["category"],
    summary: (row.summary as string) ?? "",
    relevanceScore: (row.relevance_override as number) ?? (row.relevance_score as number) ?? 0,
    opportunityScore: (row.opportunity_override as number) ?? (row.opportunity_score as number) ?? 0,
    isRead: row.is_read as boolean,
    watchlisted: row.watchlisted as boolean,
  };
}

function mapDeal(row: Record<string, unknown>): Deal {
  return {
    id: row.id as string,
    name: row.name as string,
    companyId: row.company_id as string,
    dealType: row.deal_type as Deal["dealType"],
    counterparty: row.counterparty as string | undefined,
    amount: row.amount as number | undefined,
    currency: row.currency as string,
    status: row.status as Deal["status"],
    announcementDate: row.announcement_date as string,
    closingDate: row.closing_date as string | undefined,
    lastUpdated: row.last_updated as string,
    source: row.source as string,
    sourceUrl: (row.source_url as string) ?? "",
    summary: (row.summary as string) ?? "",
    buyers: (row.buyers as string[]) ?? [],
    sellers: (row.sellers as string[]) ?? [],
    advisors: (row.advisors as string[]) ?? [],
    watchlisted: false, // Computed from watchlist_items
  };
}

function mapOpportunity(row: Record<string, unknown>): Opportunity {
  return {
    id: row.id as string,
    headline: row.headline as string,
    companyId: row.company_id as string,
    sourceArticleId: (row.source_article_id as string) ?? "",
    signalType: (row.signal_type as string) ?? "other",
    confidence: row.confidence as Opportunity["confidence"],
    status: row.status as Opportunity["status"],
    detectedAt: row.detected_at as string,
    hypothesis: row.hypothesis as string,
    relevanceScore: 0,
    opportunityScore: (row.opportunity_score as number) ?? 0,
    practiceAreas: (row.practice_areas as string[]) ?? [],
    watchlisted: false,
    // Extended Opportunity Radar fields
    eventDescription: row.event_description as string | null | undefined,
    transactionAmount: row.transaction_amount as number | null | undefined,
    transactionCurrency: (row.transaction_currency as string) ?? "EUR",
    legalNeeds: (row.legal_needs as string[]) ?? [],
    bdgsPractice: row.bdgs_practice as string | null | undefined,
    clientStatus: (row.client_status as Opportunity["clientStatus"]) ?? "unknown",
    existingAdvisers: (row.existing_advisers as string[]) ?? [],
    competitors: (row.competitors as string[]) ?? [],
    sourceUrl: row.source_url as string | null | undefined,
    sourceName: row.source_name as string | null | undefined,
    commercialAnalysis: row.commercial_analysis as string | null | undefined,
    recommendedAction: row.recommended_action as string | null | undefined,
    suggestedPartner: row.suggested_partner as string | null | undefined,
    priorityLevel: (row.priority_level as Opportunity["priorityLevel"]) ?? undefined,
    priorityScore: row.priority_score as number | undefined,
    scoreFactors: row.score_factors as Record<string, unknown> | undefined,
    scoreOverride: row.score_override as number | null | undefined,
    scoreOverrideReason: row.score_override_reason as string | null | undefined,
    confidenceDetails: row.confidence_details as Record<string, unknown> | undefined,
    sourceDealId: row.source_deal_id as string | null | undefined,
    scoringVersion: row.scoring_version as string | undefined,
  };
}

function mapBriefing(row: Record<string, unknown>): Briefing {
  return {
    id: row.id as string,
    type: row.type as Briefing["type"],
    date: (row.generated_at as string).slice(0, 10),
    generatedAt: row.generated_at as string,
    title: row.title as string,
    summary: row.summary as string,
    highlights: (row.highlights as string[]) ?? [],
    articleCount: row.article_count as number,
    highlightCount: ((row.highlights as string[]) ?? []).length,
    dealCount: 0,
    articleIds: (row.article_ids as string[]) ?? [],
  };
}

function mapWatchlistItem(row: Record<string, unknown>): WatchlistItem {
  return {
    id: row.id as string,
    entityType: row.entity_type as WatchlistItem["entityType"],
    entityId: row.entity_id as string,
    label: row.label as string,
    companyId: row.company_id as string | undefined,
    addedAt: row.added_at as string,
    reason: row.reason as string | undefined,
  };
}

// ─── Queries ───────────────────────────────────────────────────────────────────

export async function fetchCompanies(): Promise<Company[]> {
  if (!isSupabaseReady()) return sampleCompanies;

  const { data, error } = await getDb()
    .from("companies")
    .select("*")
    .order("name");

  if (error) {
    console.error("[Radar] fetchCompanies error:", error.message);
    return sampleCompanies;
  }

  return (data ?? []).map((r) => mapCompany(r as Record<string, unknown>));
}

export async function fetchCompanyById(id: string): Promise<Company | undefined> {
  if (!isSupabaseReady()) return sampleGetCompanyById(id);

  const { data, error } = await getDb()
    .from("companies")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return undefined;
  return mapCompany(data as Record<string, unknown>);
}

export async function fetchCompanyName(id: string): Promise<string> {
  if (!isSupabaseReady()) return sampleGetCompanyName(id);

  const company = await fetchCompanyById(id);
  return company?.name ?? "Unknown";
}

export async function fetchNewsArticles(): Promise<NewsArticle[]> {
  if (!isSupabaseReady()) return sampleNews;

  const { data, error } = await getDb()
    .from("news_articles")
    .select("*, article_companies(company_id)")
    .order("published_at", { ascending: false });

  if (error) {
    console.error("[Radar] fetchNewsArticles error:", error.message);
    return sampleNews;
  }

  return (data ?? []).map((r) => {
    const row = r as Record<string, unknown>;
    const junctions = (row.article_companies as Array<{ company_id: string }>) ?? [];
    const companyIds = junctions.map((j) => j.company_id);
    return mapNewsArticle(row, companyIds);
  });
}

export async function fetchNewsByCompany(companyId: string): Promise<NewsArticle[]> {
  if (!isSupabaseReady()) return sampleGetNewsByCompany(companyId);

  const { data, error } = await getDb()
    .from("article_companies")
    .select("article_id, news_articles(*)")
    .eq("company_id", companyId);

  if (error) {
    console.error("[Radar] fetchNewsByCompany error:", error.message);
    return sampleGetNewsByCompany(companyId);
  }

  return (data ?? []).map((r) => {
    const row = r as Record<string, unknown>;
    const article = row.news_articles as Record<string, unknown>;
    return mapNewsArticle(article, [companyId]);
  });
}

export async function fetchDeals(): Promise<Deal[]> {
  if (!isSupabaseReady()) return sampleDeals;

  const { data, error } = await getDb()
    .from("deals")
    .select("*")
    .order("announcement_date", { ascending: false });

  if (error) {
    console.error("[Radar] fetchDeals error:", error.message);
    return sampleDeals;
  }

  return (data ?? []).map((r) => mapDeal(r as Record<string, unknown>));
}

export async function fetchDealsByCompany(companyId: string): Promise<Deal[]> {
  if (!isSupabaseReady()) return sampleGetDealsByCompany(companyId);

  const { data, error } = await getDb()
    .from("deals")
    .select("*")
    .eq("company_id", companyId)
    .order("announcement_date", { ascending: false });

  if (error) return sampleGetDealsByCompany(companyId);
  return (data ?? []).map((r) => mapDeal(r as Record<string, unknown>));
}

export async function fetchOpportunities(): Promise<Opportunity[]> {
  if (!isSupabaseReady()) return sampleOpportunities;

  const { data, error } = await getDb()
    .from("opportunities")
    .select("*")
    .order("detected_at", { ascending: false });

  if (error) {
    console.error("[Radar] fetchOpportunities error:", error.message);
    return sampleOpportunities;
  }

  return (data ?? []).map((r) => mapOpportunity(r as Record<string, unknown>));
}

export async function fetchOpportunitiesByCompany(
  companyId: string,
): Promise<Opportunity[]> {
  if (!isSupabaseReady()) return sampleGetOpportunitiesByCompany(companyId);

  const { data, error } = await getDb()
    .from("opportunities")
    .select("*")
    .eq("company_id", companyId)
    .order("detected_at", { ascending: false });

  if (error) return sampleGetOpportunitiesByCompany(companyId);
  return (data ?? []).map((r) => mapOpportunity(r as Record<string, unknown>));
}

export async function fetchBriefings(): Promise<Briefing[]> {
  if (!isSupabaseReady()) return sampleBriefings;

  const { data, error } = await getDb()
    .from("briefings")
    .select("*")
    .order("generated_at", { ascending: false });

  if (error) {
    console.error("[Radar] fetchBriefings error:", error.message);
    return [];
  }

  return (data ?? []).map((r) => mapBriefing(r as Record<string, unknown>));
}

// ─── Dashboard-optimised queries (counts + limited rows) ─────────────────────

export interface DashboardStats {
  activeCompanies: number;
  totalCompanies: number;
  totalDeals: number;
  activeDeals: number;
  closedDeals: number;
  totalOpportunities: number;
  totalArticles: number;
  totalDealValue: number; // sum of disclosed amounts in EUR-equivalent
  largestDeal: { name: string; amount: number; currency: string } | null;
  recentDeals: Deal[];
  companies: Company[];
  allDeals: Deal[];
  recentArticles: NewsArticle[];
}

function computeDealAggregates(deals: Deal[]) {
  let totalValue = 0;
  let largest: { name: string; amount: number; currency: string } | null = null;
  for (const d of deals) {
    if (d.amount) {
      totalValue += d.amount;
      if (!largest || d.amount > largest.amount) {
        largest = { name: d.name, amount: d.amount, currency: d.currency };
      }
    }
  }
  return { totalValue, largest };
}

export async function fetchDashboardData(): Promise<DashboardStats> {
  if (!isSupabaseReady()) {
    const { totalValue, largest } = computeDealAggregates(sampleDeals);
    return {
      activeCompanies: sampleCompanies.filter((c) => c.monitoringStatus === "active").length,
      totalCompanies: sampleCompanies.length,
      totalDeals: sampleDeals.length,
      activeDeals: sampleDeals.filter((d) => d.status === "announced" || d.status === "in_progress").length,
      closedDeals: sampleDeals.filter((d) => d.status === "closed").length,
      totalOpportunities: sampleOpportunities.filter((o) => o.status !== "dismissed").length,
      totalArticles: sampleNews.length,
      totalDealValue: totalValue,
      largestDeal: largest,
      recentDeals: sampleDeals.slice(0, 8),
      companies: sampleCompanies,
      allDeals: sampleDeals,
      recentArticles: sampleNews.slice(0, 10),
    };
  }

  const db = getDb();

  const [
    { count: activeCompanies },
    { count: totalCompanies },
    { count: totalDeals },
    { count: activeDeals },
    { count: closedDeals },
    { count: totalOpportunities },
    { count: totalArticles },
    { data: allDealsRaw },
    { data: recentDealsRaw },
    { data: companiesRaw },
    { data: recentArticlesRaw },
  ] = await Promise.all([
    db.from("companies").select("*", { count: "exact", head: true }).eq("monitoring_status", "active"),
    db.from("companies").select("*", { count: "exact", head: true }),
    db.from("deals").select("*", { count: "exact", head: true }),
    db.from("deals").select("*", { count: "exact", head: true }).in("status", ["announced", "in_progress"]),
    db.from("deals").select("*", { count: "exact", head: true }).eq("status", "closed"),
    db.from("opportunities").select("*", { count: "exact", head: true }).neq("status", "dismissed"),
    db.from("news_articles").select("*", { count: "exact", head: true }),
    db.from("deals").select("*").order("announcement_date", { ascending: false }),
    db.from("deals").select("*").order("last_updated", { ascending: false }).limit(8),
    db.from("companies").select("*").order("name"),
    db.from("news_articles").select("*").order("published_at", { ascending: false }).limit(10),
  ]);

  const allDeals = (allDealsRaw ?? []).map((r) => mapDeal(r as Record<string, unknown>));
  const { totalValue, largest } = computeDealAggregates(allDeals);

  return {
    activeCompanies: activeCompanies ?? 0,
    totalCompanies: totalCompanies ?? 0,
    totalDeals: totalDeals ?? 0,
    activeDeals: activeDeals ?? 0,
    closedDeals: closedDeals ?? 0,
    totalOpportunities: totalOpportunities ?? 0,
    totalArticles: totalArticles ?? 0,
    totalDealValue: totalValue,
    largestDeal: largest,
    recentDeals: (recentDealsRaw ?? []).map((r) => mapDeal(r as Record<string, unknown>)),
    companies: (companiesRaw ?? []).map((r) => mapCompany(r as Record<string, unknown>)),
    allDeals,
    recentArticles: (recentArticlesRaw ?? []).map((r) => mapNewsArticle(r as Record<string, unknown>, [])),
  };
}

export async function fetchDealById(id: string): Promise<Deal | undefined> {
  if (!isSupabaseReady()) return sampleGetDealById(id);

  const { data, error } = await getDb()
    .from("deals")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return undefined;
  return mapDeal(data as Record<string, unknown>);
}

export async function fetchOpportunityById(id: string): Promise<Opportunity | undefined> {
  if (!isSupabaseReady()) return sampleGetOpportunityById(id);

  const { data, error } = await getDb()
    .from("opportunities")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return undefined;
  return mapOpportunity(data as Record<string, unknown>);
}

export async function fetchBriefingById(id: string): Promise<Briefing | undefined> {
  if (!isSupabaseReady()) return sampleGetBriefingById(id);

  const { data, error } = await getDb()
    .from("briefings")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return undefined;
  return mapBriefing(data as Record<string, unknown>);
}

export async function fetchNewsArticleById(id: string): Promise<NewsArticle | undefined> {
  if (!isSupabaseReady()) return sampleGetNewsArticleById(id);

  const { data, error } = await getDb()
    .from("news_articles")
    .select("*, article_companies(company_id)")
    .eq("id", id)
    .single();

  if (error || !data) return undefined;
  const row = data as Record<string, unknown>;
  const junctions = (row.article_companies as Array<{ company_id: string }>) ?? [];
  return mapNewsArticle(row, junctions.map((j) => j.company_id));
}

export async function fetchWatchlistItems(): Promise<WatchlistItem[]> {
  if (!isSupabaseReady()) return sampleWatchlist;

  const { data, error } = await getDb()
    .from("watchlist_items")
    .select("*")
    .order("added_at", { ascending: false });

  if (error) {
    console.error("[Radar] fetchWatchlistItems error:", error.message);
    return sampleWatchlist;
  }

  return (data ?? []).map((r) => mapWatchlistItem(r as Record<string, unknown>));
}

// ─── Company Contacts ─────────────────────────────────────────────────────────

function mapContact(row: Record<string, unknown>): CompanyContact {
  return {
    id: row.id as string,
    companyId: row.company_id as string,
    fullName: row.full_name as string,
    role: row.role as string,
    education: (row.education as string) ?? null,
    hobbies: (row.hobbies as string) ?? null,
    linkedinUrl: (row.linkedin_url as string) ?? null,
    email: (row.email as string) ?? null,
    phone: (row.phone as string) ?? null,
    notes: (row.notes as string) ?? null,
    source: (row.source as string) ?? null,
  };
}

export async function fetchContactsByCompanyId(companyId: string): Promise<CompanyContact[]> {
  if (!isSupabaseReady()) return [];

  const { data, error } = await (getDb().from("company_contacts") as any)
    .select("*")
    .eq("company_id", companyId)
    .order("role");

  if (error) {
    console.error("[Radar] fetchContactsByCompanyId error:", error.message);
    return [];
  }

  return (data ?? []).map((r: Record<string, unknown>) => mapContact(r));
}

export async function fetchAllContacts(): Promise<CompanyContact[]> {
  if (!isSupabaseReady()) return [];

  const { data, error } = await (getDb().from("company_contacts") as any)
    .select("*")
    .order("full_name");

  if (error) {
    console.error("[Radar] fetchAllContacts error:", error.message);
    return [];
  }

  return (data ?? []).map((r: Record<string, unknown>) => mapContact(r));
}
