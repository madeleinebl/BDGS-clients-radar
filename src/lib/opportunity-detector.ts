/**
 * Opportunity Detector
 * ====================
 * Analyses detected deals and their source articles to create scored
 * legal opportunities for BDGS Associés.
 *
 * Pipeline:
 *   DetectedDeal + article metadata
 *     → map to legal opportunity (EVENT_TO_LEGAL_OPPORTUNITY)
 *     → build scoring input
 *     → score with 6-factor model
 *     → generate commercial analysis + recommended action
 *     → return opportunity rows ready for Supabase insertion
 *
 * Design constraints (from project rules):
 *  - NEVER invent deal amounts, advisers, or facts.
 *  - NEVER infer that BDGS is involved in a deal.
 *  - NEVER present an inferred legal need as a confirmed mandate.
 *  - Distinguish confirmed information from hypotheses and unknowns.
 *  - Every factual assertion must be traceable to the source article.
 *  - Use null or 'not disclosed' when information is unavailable.
 *  - Client status defaults to 'unknown' — never auto-populated.
 */

import type { DetectedDeal } from "./deal-detector";
import {
  scoreOpportunity,
  generateRecommendedAction,
  generateCommercialAnalysis,
  suggestPartner,
  EVENT_TO_LEGAL_OPPORTUNITY,
  OPPORTUNITY_SCORING_METHODOLOGY,
  type OpportunityScoringInput,
  type OpportunityScoreResult,
} from "./opportunity-scoring";

// ─── Types ──────────────────────────────────────────────────────────────────

/** Minimal article info needed for opportunity creation */
export interface ArticleContext {
  id: string;
  headline: string;
  source: string;
  sourceUrl: string;
  category: string;
  summary: string;
}

/** A fully scored opportunity ready for database insertion (snake_case for Supabase) */
export interface OpportunityInsertRow {
  headline: string;
  company_id: string;
  source_article_id: string | null;
  signal_type: string;
  confidence: "high" | "medium" | "low";
  status: "new";
  detected_at: string;
  hypothesis: string;
  opportunity_score: number;
  practice_areas: string[];
  // Extended Opportunity Radar fields
  event_description: string;
  transaction_amount: number | null;
  transaction_currency: string;
  legal_needs: string[];
  bdgs_practice: string | null;
  client_status: "existing_client" | "prospect" | "former_client" | "unknown";
  existing_advisers: string[];
  competitors: string[];
  source_url: string | null;
  source_name: string | null;
  commercial_analysis: string;
  recommended_action: string;
  suggested_partner: string | null;
  priority_level: "A" | "B" | "C" | "D";
  priority_score: number;
  score_factors: Record<string, unknown>;
  confidence_details: Record<string, unknown>;
  source_deal_id: string | null;
  scoring_version: string;
}

/** Result returned by the detection pipeline */
export interface DetectionResult {
  opportunities: OpportunityInsertRow[];
  skippedReasons: string[];
}

// ─── Deal type → event type mapping ─────────────────────────────────────────
// Maps deal-detector's DealType to the event keys used in EVENT_TO_LEGAL_OPPORTUNITY

const DEAL_TYPE_TO_EVENT_KEY: Record<string, string> = {
  "LBO":                     "pe_acquisition",
  "M&A":                     "pe_acquisition",   // M&A often involves LBO financing
  "Refinancing":             "debt_maturity",
  "Corporate loan":          "corporate_refinancing",
  "Bond issuance":           "bond_issuance",
  "Private placement":       "bond_issuance",    // Similar legal work
  "Project finance":         "infrastructure",
  "Infrastructure investment": "infrastructure",
  "Asset disposal":          "asset_disposal",
  "Capital increase":        "corporate_refinancing",
  "Joint venture":           "joint_venture",
  "Restructuring":           "restructuring",
};

// ─── Core Detection Logic ───────────────────────────────────────────────────

/**
 * Creates a fully scored opportunity from a detected deal.
 *
 * Returns null if the deal should not generate an opportunity
 * (e.g. low confidence deals, or types with no legal mapping).
 */
export function createOpportunityFromDeal(
  deal: DetectedDeal,
  article: ArticleContext | null,
  dealDbId: string | null,
): OpportunityInsertRow | null {
  // Skip low-confidence deals — they produce noisy opportunities
  if (deal.confidence === "low") {
    return null;
  }

  // Map deal type to event type for legal need lookup
  const eventKey = DEAL_TYPE_TO_EVENT_KEY[deal.dealType];
  const legalMapping = eventKey ? EVENT_TO_LEGAL_OPPORTUNITY[eventKey] : null;

  // Build legal needs array from the mapping + deal type
  const legalNeeds: string[] = [];
  let bdgsPractice: string | null = null;

  if (legalMapping) {
    legalNeeds.push(legalMapping.legalNeed);
    bdgsPractice = legalMapping.bdgsPractice;
  }

  // Add generic financing legal need based on deal type
  if (deal.dealType === "LBO" || deal.dealType === "M&A") {
    if (!legalNeeds.includes("LBO financing documentation")) {
      legalNeeds.push("Acquisition financing");
    }
    legalNeeds.push("Security package / sûretés");
  }

  if (deal.dealType === "Refinancing" || deal.dealType === "Corporate loan") {
    legalNeeds.push("Facility documentation (LMA-based)");
  }

  if (deal.dealType === "Bond issuance" || deal.dealType === "Private placement") {
    legalNeeds.push("Subscription agreement / placement documentation");
  }

  if (deal.dealType === "Project finance" || deal.dealType === "Infrastructure investment") {
    legalNeeds.push("Project finance security package");
  }

  // Practice areas: derive from BDGS practice + deal type
  const practiceAreas = bdgsPractice ? [bdgsPractice] : [];
  if (deal.dealType === "LBO" && !practiceAreas.includes("LBO finance")) {
    practiceAreas.push("LBO finance");
  }

  // Build the event description from deal data
  const eventDescription = buildEventDescription(deal);

  // Separate advisors into "existing advisers" (competitors for BDGS purposes)
  // and actual competitors. All named advisors are potential competitors
  // since BDGS is never assumed to be involved.
  const existingAdvisers = deal.advisors ?? [];
  const competitors: string[] = []; // Only populated if explicitly known from article

  // Build scoring input
  const scoringInput: OpportunityScoringInput = {
    signalType: deal.dealType,
    eventDescription,
    transactionAmount: deal.amount,
    transactionCurrency: deal.currency || "EUR",
    legalNeeds,
    bdgsPractice,
    clientStatus: "unknown", // Never auto-populated — user must set this
    companyId: deal.companyId,
    companyName: deal.companyName,
    existingAdvisers,
    competitors,
    advisorsNamed: existingAdvisers.length > 0,
    timelineMentioned: deal.status === "in_progress" || deal.status === "announced",
    sourceUrl: deal.sourceUrl || null,
    sourceName: deal.source || (article?.source ?? null),
    confidence: deal.confidence,
    articleCategory: article?.category ?? deal.dealType,
  };

  // Score the opportunity
  const scoreResult = scoreOpportunity(scoringInput);

  // Generate analysis and action
  const commercialAnalysis = generateCommercialAnalysis(scoringInput, scoreResult);
  const recommendedAction = generateRecommendedAction(scoreResult.priorityLevel, scoringInput);
  const partner = suggestPartner(bdgsPractice);

  // Build headline
  const headline = buildOpportunityHeadline(deal);

  // Build hypothesis (what the system infers — clearly labelled)
  const hypothesis = buildHypothesis(deal, legalNeeds, bdgsPractice);

  // Build confidence details for transparency
  const confidenceDetails = buildConfidenceDetails(deal, scoringInput, scoreResult);

  // Serialise score factors for storage
  const scoreFactors: Record<string, unknown> = {
    factors: scoreResult.factors.map((f) => ({
      name: f.name,
      weight: f.weight,
      rawScore: f.rawScore,
      weightedScore: f.weightedScore,
      reasoning: f.reasoning,
      confidenceLevel: f.confidenceLevel,
    })),
    disclaimer: scoreResult.disclaimer,
  };

  const now = new Date().toISOString();

  return {
    headline,
    company_id: deal.companyId,
    source_article_id: article?.id || null,
    signal_type: deal.dealType,
    confidence: deal.confidence,
    status: "new",
    detected_at: now,
    hypothesis,
    opportunity_score: scoreResult.totalScore,
    practice_areas: practiceAreas,
    event_description: eventDescription,
    transaction_amount: deal.amount,
    transaction_currency: deal.currency || "EUR",
    legal_needs: legalNeeds,
    bdgs_practice: bdgsPractice,
    client_status: "unknown",
    existing_advisers: existingAdvisers,
    competitors,
    source_url: deal.sourceUrl || null,
    source_name: deal.source || (article?.source ?? null),
    commercial_analysis: commercialAnalysis,
    recommended_action: recommendedAction,
    suggested_partner: partner,
    priority_level: scoreResult.priorityLevel,
    priority_score: scoreResult.totalScore,
    score_factors: scoreFactors,
    confidence_details: confidenceDetails,
    source_deal_id: dealDbId,
    scoring_version: OPPORTUNITY_SCORING_METHODOLOGY.version,
  };
}

// ─── Batch Pipeline ─────────────────────────────────────────────────────────

/**
 * Process multiple detected deals into scored opportunities.
 *
 * @param deals - Array of detected deals from deal-detector
 * @param articleMap - Map of sourceUrl → ArticleContext for enrichment
 * @param dealIdMap - Map of "companyId:dealType:date" → database deal ID
 * @returns DetectionResult with opportunities ready for insertion
 */
export function detectOpportunities(
  deals: DetectedDeal[],
  articleMap: Map<string, ArticleContext>,
  dealIdMap: Map<string, string>,
): DetectionResult {
  const opportunities: OpportunityInsertRow[] = [];
  const skippedReasons: string[] = [];

  for (const deal of deals) {
    // Look up article context by source URL
    const article = articleMap.get(deal.sourceUrl) ?? null;

    // Look up database deal ID using fingerprint
    const dealFingerprint = `${deal.companyId}:${deal.dealType}:${deal.announcementDate.slice(0, 7)}`;
    const dealDbId = dealIdMap.get(dealFingerprint) ?? null;

    const opportunity = createOpportunityFromDeal(deal, article, dealDbId);

    if (opportunity) {
      opportunities.push(opportunity);
    } else {
      skippedReasons.push(`Skipped: ${deal.name} (${deal.confidence} confidence)`);
    }
  }

  return { opportunities, skippedReasons };
}

// ─── Helper: Build event description ────────────────────────────────────────

function buildEventDescription(deal: DetectedDeal): string {
  const parts: string[] = [];

  parts.push(`${deal.dealType} involving ${deal.companyName}`);

  if (deal.counterparty) {
    parts.push(`counterparty: ${deal.counterparty}`);
  }

  if (deal.amount !== null) {
    parts.push(`${deal.currency} ${deal.amount}M`);
  } else {
    parts.push("amount not disclosed");
  }

  parts.push(`status: ${deal.status}`);

  if (deal.advisors.length > 0) {
    parts.push(`advisers: ${deal.advisors.join(", ")}`);
  }

  return parts.join(" — ");
}

// ─── Helper: Build opportunity headline ─────────────────────────────────────

function buildOpportunityHeadline(deal: DetectedDeal): string {
  const amount = deal.amount !== null ? ` (${deal.currency} ${deal.amount}M)` : "";
  return `${deal.dealType}${amount}: ${deal.companyName}`;
}

// ─── Helper: Build hypothesis ───────────────────────────────────────────────
// The hypothesis clearly labels what is inferred vs confirmed.

function buildHypothesis(
  deal: DetectedDeal,
  legalNeeds: string[],
  bdgsPractice: string | null,
): string {
  const lines: string[] = [];

  // Confirmed: what we know from the article
  const confirmed: string[] = [];
  confirmed.push(`${deal.dealType} detected for ${deal.companyName} (${deal.status})`);
  if (deal.amount !== null) {
    confirmed.push(`disclosed amount: ${deal.currency} ${deal.amount}M`);
  }
  if (deal.advisors.length > 0) {
    confirmed.push(`named advisers: ${deal.advisors.join(", ")}`);
  }
  lines.push(`CONFIRMED: ${confirmed.join("; ")}.`);

  // Hypothesis: what we infer
  if (legalNeeds.length > 0) {
    lines.push(
      `HYPOTHESIS: This ${deal.dealType} may require: ${legalNeeds.join(", ")}. ` +
      `This is a reasonable commercial inference, NOT a confirmed mandate.`,
    );
  }

  if (bdgsPractice) {
    lines.push(
      `HYPOTHESIS: Relevant BDGS practice area: ${bdgsPractice}. ` +
      `BDGS is NOT confirmed as involved in this transaction.`,
    );
  }

  // Unknown
  const unknowns: string[] = [];
  if (deal.amount === null) unknowns.push("transaction value");
  if (deal.advisors.length === 0) unknowns.push("legal advisers");
  unknowns.push("client relationship status");

  if (unknowns.length > 0) {
    lines.push(`UNKNOWN: ${unknowns.join(", ")}.`);
  }

  return lines.join("\n");
}

// ─── Helper: Build confidence details ───────────────────────────────────────

function buildConfidenceDetails(
  deal: DetectedDeal,
  input: OpportunityScoringInput,
  scoreResult: OpportunityScoreResult,
): Record<string, unknown> {
  return {
    dealConfidence: deal.confidence,
    amountConfidence: deal.amount !== null ? "confirmed" : "unknown",
    advisersConfidence: deal.advisors.length > 0 ? "confirmed" : "unknown",
    clientStatusConfidence: "unknown", // Always unknown for auto-detected opportunities
    factorConfidences: scoreResult.factors.map((f) => ({
      name: f.name,
      level: f.confidenceLevel,
    })),
    sourceArticle: input.sourceUrl,
    matchReason: deal.matchReason,
  };
}
