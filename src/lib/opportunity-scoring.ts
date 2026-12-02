/**
 * Opportunity Radar — Scoring Engine (6-Factor Model)
 * ====================================================
 * Scores detected opportunities on a 0–100 scale using six weighted factors.
 *
 * Factor weights (sum to 100):
 *   1. Practice fit           — 25%
 *   2. Existing relationship  — 20%
 *   3. Legal need probability — 20%
 *   4. Commercial value       — 15%
 *   5. Decision-maker access  — 10%
 *   6. Competitive positioning — 10%
 *
 * Priority levels:
 *   A (80–100) — Immediate action required
 *   B (60–79)  — Strategic opportunity
 *   C (40–59)  — Monitor
 *   D (0–39)   — Informational
 *
 * IMPORTANT DISCLAIMERS:
 * - Scores are ESTIMATES derived from automated heuristic analysis.
 * - They are NOT objective certainty and should not be treated as such.
 * - Every score includes per-factor reasoning.
 * - Users can override scores manually and flag incorrect assessments.
 * - The AI must distinguish between confirmed information, reasonable
 *   commercial hypotheses, and unknown information.
 * - Never present an inferred legal need as a confirmed mandate.
 *
 * Methodology version is stored with every scored opportunity.
 */

// ─── Methodology ───────────────────────────────────────────────────────────

export const OPPORTUNITY_SCORING_METHODOLOGY = {
  version: "2.0.0",
  lastUpdated: "2026-12-02",
  description:
    "6-factor weighted scoring for opportunity prioritisation. Practice fit 25%, Existing relationship 20%, Legal need probability 20%, Commercial value 15%, Decision-maker access 10%, Competitive positioning 10%.",
  factors: [
    { name: "Practice fit", weight: 25 },
    { name: "Existing relationship", weight: 20 },
    { name: "Legal need probability", weight: 20 },
    { name: "Commercial value", weight: 15 },
    { name: "Decision-maker access", weight: 10 },
    { name: "Competitive positioning", weight: 10 },
  ],
} as const;

// ─── Types ──────────────────────────────────────────────────────────────────

export interface OpportunityScoreFactor {
  name: string;
  weight: number;        // out of 100
  rawScore: number;      // 0–100 (the sub-score within this factor)
  weightedScore: number; // rawScore * weight / 100
  reasoning: string;
  confidenceLevel: "confirmed" | "hypothesis" | "unknown";
}

export interface OpportunityScoreResult {
  totalScore: number;        // 0–100
  priorityLevel: "A" | "B" | "C" | "D";
  factors: OpportunityScoreFactor[];
  disclaimer: string;
  methodologyVersion: string;
  scoredAt: string;
}

/** Input data needed to score an opportunity */
export interface OpportunityScoringInput {
  // Event / deal info
  signalType: string;
  eventDescription: string;
  transactionAmount: number | null;  // in millions EUR
  transactionCurrency: string;

  // Legal analysis
  legalNeeds: string[];
  bdgsPractice: string | null;

  // Relationship
  clientStatus: "existing_client" | "prospect" | "former_client" | "unknown";
  companyId: string;
  companyName: string;

  // Market context (extracted from article)
  existingAdvisers: string[];
  competitors: string[];
  advisorsNamed: boolean;
  timelineMentioned: boolean;

  // Source metadata
  sourceUrl: string | null;
  sourceName: string | null;
  confidence: "high" | "medium" | "low";
  articleCategory: string;
}

// ─── BDGS Practice Area Mapping ─────────────────────────────────────────────
// Maps event/deal types to BDGS practice areas.
// BDGS Associés core: LBO documentation, structured/leveraged finance,
// project finance (incl. nuclear/EDF), security interests (sûretés),
// cross-border transactions, fund finance, capital markets (debt).

const BDGS_PRACTICE_MAP: Record<string, string[]> = {
  // High fit — core practice
  "M&A":                   ["LBO finance", "Leveraged lending", "Security package"],
  "LBO":                   ["LBO finance", "Leveraged lending", "Security package", "Intercreditor agreements"],
  "Refinancing":           ["Leveraged lending", "Debt restructuring", "Security package"],
  "Corporate loan":        ["Leveraged lending", "Structured finance"],
  "Bond issuance":         ["Capital markets (debt)", "Structured finance"],
  "Project finance":       ["Project finance", "Security package"],
  "Infrastructure investment": ["Project finance", "Structured finance"],
  "Restructuring":         ["Debt advisory", "Restructuring", "Security package"],

  // Medium fit — adjacent practice
  "Private placement":     ["Capital markets (debt)", "Fund finance"],
  "Asset disposal":        ["Structured finance"],
  "Joint venture":         ["Structured finance", "Cross-border transactions"],
  "Capital increase":      ["Capital markets"],
  "IPO":                   ["Capital markets"],

  // Lower fit
  "Credit":                ["Leveraged lending"],
  "Management":            [],
  "Regulatory":            [],
  "Earnings":              [],
  "Other":                 [],
};

// Event types mapped to legal opportunity types (the 10 required mappings)
export const EVENT_TO_LEGAL_OPPORTUNITY: Record<string, { legalNeed: string; bdgsPractice: string }> = {
  "pe_acquisition":        { legalNeed: "LBO financing documentation", bdgsPractice: "LBO finance" },
  "debt_maturity":         { legalNeed: "Refinancing documentation", bdgsPractice: "Leveraged lending" },
  "infrastructure":        { legalNeed: "Project finance documentation", bdgsPractice: "Project finance" },
  "new_pe_fund":           { legalNeed: "Fund finance facility", bdgsPractice: "Fund finance" },
  "bond_issuance":         { legalNeed: "Bond documentation / capital markets", bdgsPractice: "Capital markets (debt)" },
  "restructuring":         { legalNeed: "Debt advisory / restructuring", bdgsPractice: "Debt advisory" },
  "cross_border_acquisition": { legalNeed: "International security package", bdgsPractice: "Cross-border transactions" },
  "asset_disposal":        { legalNeed: "Disposal financing / vendor finance", bdgsPractice: "Structured finance" },
  "joint_venture":         { legalNeed: "JV financing documentation", bdgsPractice: "Structured finance" },
  "corporate_refinancing": { legalNeed: "Corporate lending documentation", bdgsPractice: "Leveraged lending" },
};

// ─── Factor 1: Practice Fit (25%) ───────────────────────────────────────────

function scorePracticeFit(input: OpportunityScoringInput): OpportunityScoreFactor {
  let raw = 0;
  const reasons: string[] = [];
  let confidence: "confirmed" | "hypothesis" | "unknown" = "hypothesis";

  // Check if the signal type maps to a core BDGS practice
  const practices = BDGS_PRACTICE_MAP[input.signalType] ?? BDGS_PRACTICE_MAP[input.articleCategory] ?? [];
  const corePractices = ["LBO finance", "Leveraged lending", "Project finance", "Security package",
    "Intercreditor agreements", "Fund finance", "Debt advisory", "Structured finance"];
  const adjacentPractices = ["Capital markets (debt)", "Capital markets", "Cross-border transactions", "Restructuring"];

  const hasCoreMatch = practices.some(p => corePractices.includes(p));
  const hasAdjacentMatch = practices.some(p => adjacentPractices.includes(p));

  if (hasCoreMatch) {
    raw += 70;
    reasons.push(`${input.signalType} maps to core BDGS practice area(s): ${practices.filter(p => corePractices.includes(p)).join(", ")}`);
    confidence = "confirmed";
  } else if (hasAdjacentMatch) {
    raw += 40;
    reasons.push(`${input.signalType} maps to adjacent practice area(s): ${practices.filter(p => adjacentPractices.includes(p)).join(", ")}`);
    confidence = "hypothesis";
  } else if (practices.length > 0) {
    raw += 20;
    reasons.push(`${input.signalType} has limited practice alignment`);
    confidence = "hypothesis";
  } else {
    raw += 5;
    reasons.push(`${input.signalType} does not directly map to BDGS practice areas`);
    confidence = "unknown";
  }

  // Explicit legal needs boost
  if (input.legalNeeds.length > 0) {
    const financeRelated = input.legalNeeds.filter(n =>
      /financ|lend|secur|debt|credit|lbo|project|restructur|bond|capital market/i.test(n)
    );
    if (financeRelated.length > 0) {
      raw += 25;
      reasons.push(`Identified finance-related legal needs: ${financeRelated.join(", ")}`);
      confidence = "confirmed";
    } else {
      raw += 10;
      reasons.push(`Legal needs identified but not directly finance-related: ${input.legalNeeds.join(", ")}`);
    }
  }

  // bdgsPractice field explicitly set
  if (input.bdgsPractice) {
    raw += 5;
    reasons.push(`Specific BDGS practice identified: ${input.bdgsPractice}`);
  }

  return {
    name: "Practice fit",
    weight: 25,
    rawScore: Math.min(raw, 100),
    weightedScore: Math.round(Math.min(raw, 100) * 25 / 100),
    reasoning: reasons.join(". ") + ".",
    confidenceLevel: confidence,
  };
}

// ─── Factor 2: Existing Relationship (20%) ──────────────────────────────────

function scoreExistingRelationship(input: OpportunityScoringInput): OpportunityScoreFactor {
  let raw = 0;
  const reasons: string[] = [];
  let confidence: "confirmed" | "hypothesis" | "unknown" = "unknown";

  switch (input.clientStatus) {
    case "existing_client":
      raw = 90;
      reasons.push("Company is an existing BDGS client — strong relationship basis");
      confidence = "confirmed";
      break;
    case "former_client":
      raw = 50;
      reasons.push("Company is a former BDGS client — relationship exists but may need reactivation");
      confidence = "confirmed";
      break;
    case "prospect":
      raw = 30;
      reasons.push("Company is a known prospect — some groundwork exists");
      confidence = "hypothesis";
      break;
    case "unknown":
    default:
      raw = 10;
      reasons.push("No known relationship with this company — cold outreach required");
      confidence = "unknown";
      break;
  }

  return {
    name: "Existing relationship",
    weight: 20,
    rawScore: Math.min(raw, 100),
    weightedScore: Math.round(Math.min(raw, 100) * 20 / 100),
    reasoning: reasons.join(". ") + ".",
    confidenceLevel: confidence,
  };
}

// ─── Factor 3: Legal Need Probability (20%) ─────────────────────────────────

function scoreLegalNeedProbability(input: OpportunityScoringInput): OpportunityScoreFactor {
  let raw = 0;
  const reasons: string[] = [];
  let confidence: "confirmed" | "hypothesis" | "unknown" = "unknown";

  // Event types that almost always require legal counsel
  const highProbability = ["M&A", "LBO", "Restructuring", "Refinancing", "Bond issuance", "Project finance"];
  const mediumProbability = ["Corporate loan", "Infrastructure investment", "Private placement", "Joint venture", "Asset disposal"];
  const lowProbability = ["Capital increase", "IPO", "Credit", "Management", "Regulatory", "Earnings", "Other"];

  if (highProbability.includes(input.signalType) || highProbability.includes(input.articleCategory)) {
    raw += 50;
    reasons.push(`${input.signalType || input.articleCategory} transactions almost always require legal documentation`);
    confidence = "confirmed";
  } else if (mediumProbability.includes(input.signalType) || mediumProbability.includes(input.articleCategory)) {
    raw += 30;
    reasons.push(`${input.signalType || input.articleCategory} transactions frequently require legal counsel`);
    confidence = "hypothesis";
  } else if (lowProbability.includes(input.signalType) || lowProbability.includes(input.articleCategory)) {
    raw += 10;
    reasons.push(`${input.signalType || input.articleCategory} events do not necessarily create legal work`);
    confidence = "hypothesis";
  }

  // Advisors already named = process is live, more legal work likely
  if (input.advisorsNamed) {
    raw += 20;
    reasons.push("Advisors are already named — legal process is underway");
    confidence = "confirmed";
  }

  // Timeline mentioned = active process
  if (input.timelineMentioned) {
    raw += 15;
    reasons.push("Timeline or deadline mentioned — process has momentum");
  }

  // Multiple legal needs identified
  if (input.legalNeeds.length >= 3) {
    raw += 15;
    reasons.push(`Multiple legal needs identified (${input.legalNeeds.length})`);
  } else if (input.legalNeeds.length >= 1) {
    raw += 10;
    reasons.push(`${input.legalNeeds.length} legal need(s) identified`);
  }

  return {
    name: "Legal need probability",
    weight: 20,
    rawScore: Math.min(raw, 100),
    weightedScore: Math.round(Math.min(raw, 100) * 20 / 100),
    reasoning: reasons.join(". ") + ".",
    confidenceLevel: confidence,
  };
}

// ─── Factor 4: Commercial Value (15%) ───────────────────────────────────────

function scoreCommercialValue(input: OpportunityScoringInput): OpportunityScoreFactor {
  let raw = 0;
  const reasons: string[] = [];
  let confidence: "confirmed" | "hypothesis" | "unknown" = "unknown";

  // Transaction amount (stored in millions)
  if (input.transactionAmount !== null && input.transactionAmount > 0) {
    confidence = "confirmed";
    if (input.transactionAmount >= 2000) {
      raw += 80;
      reasons.push(`Transaction amount: €${input.transactionAmount}M — very high commercial value`);
    } else if (input.transactionAmount >= 1000) {
      raw += 65;
      reasons.push(`Transaction amount: €${input.transactionAmount}M — high commercial value`);
    } else if (input.transactionAmount >= 500) {
      raw += 50;
      reasons.push(`Transaction amount: €${input.transactionAmount}M — significant commercial value`);
    } else if (input.transactionAmount >= 200) {
      raw += 35;
      reasons.push(`Transaction amount: €${input.transactionAmount}M — moderate commercial value`);
    } else if (input.transactionAmount >= 50) {
      raw += 20;
      reasons.push(`Transaction amount: €${input.transactionAmount}M — mid-market`);
    } else {
      raw += 10;
      reasons.push(`Transaction amount: €${input.transactionAmount}M — smaller deal`);
    }
  } else {
    // No amount disclosed — estimate from event type
    confidence = "hypothesis";
    const typicallyLarge = ["M&A", "LBO", "Restructuring", "Bond issuance", "Project finance", "Infrastructure investment"];
    if (typicallyLarge.includes(input.signalType) || typicallyLarge.includes(input.articleCategory)) {
      raw += 25;
      reasons.push("Amount not disclosed, but event type typically involves significant sums (hypothesis — not a confirmed figure)");
    } else {
      raw += 10;
      reasons.push("Amount not disclosed — commercial value is unknown");
    }
  }

  // Recurring mandate potential
  const recurringTypes = ["Refinancing", "Corporate loan", "Infrastructure investment", "Project finance"];
  if (recurringTypes.includes(input.signalType)) {
    raw += 15;
    reasons.push(`${input.signalType} often leads to recurring mandates`);
  }

  return {
    name: "Commercial value",
    weight: 15,
    rawScore: Math.min(raw, 100),
    weightedScore: Math.round(Math.min(raw, 100) * 15 / 100),
    reasoning: reasons.join(". ") + ".",
    confidenceLevel: confidence,
  };
}

// ─── Factor 5: Decision-Maker Access (10%) ──────────────────────────────────

function scoreDecisionMakerAccess(input: OpportunityScoringInput): OpportunityScoreFactor {
  let raw = 0;
  const reasons: string[] = [];
  let confidence: "confirmed" | "hypothesis" | "unknown" = "unknown";

  // Client status is the main proxy for access
  switch (input.clientStatus) {
    case "existing_client":
      raw = 80;
      reasons.push("Existing client — direct access to decision-makers likely");
      confidence = "confirmed";
      break;
    case "former_client":
      raw = 45;
      reasons.push("Former client — contacts may still be accessible");
      confidence = "hypothesis";
      break;
    case "prospect":
      raw = 25;
      reasons.push("Known prospect — some contacts identified");
      confidence = "hypothesis";
      break;
    case "unknown":
    default:
      raw = 5;
      reasons.push("No known relationship — decision-maker access would need to be established");
      confidence = "unknown";
      break;
  }

  // If existing advisers are named, there's a known entry point
  if (input.existingAdvisers.length > 0 && input.clientStatus !== "existing_client") {
    raw += 10;
    reasons.push(`Known advisers (${input.existingAdvisers.join(", ")}) may provide networking path`);
  }

  return {
    name: "Decision-maker access",
    weight: 10,
    rawScore: Math.min(raw, 100),
    weightedScore: Math.round(Math.min(raw, 100) * 10 / 100),
    reasoning: reasons.join(". ") + ".",
    confidenceLevel: confidence,
  };
}

// ─── Factor 6: Competitive Positioning (10%) ────────────────────────────────

function scoreCompetitivePositioning(input: OpportunityScoringInput): OpportunityScoreFactor {
  let raw = 0;
  const reasons: string[] = [];
  let confidence: "confirmed" | "hypothesis" | "unknown" = "unknown";

  // No competitors named = more room
  if (input.competitors.length === 0 && input.existingAdvisers.length === 0) {
    raw = 60;
    reasons.push("No competing law firms or advisers named — potential open field");
    confidence = "hypothesis";
  } else if (input.existingAdvisers.length > 0) {
    // Advisers already in place — harder to displace
    const isBDGSAdviser = input.existingAdvisers.some(a =>
      /bdgs/i.test(a)
    );
    if (isBDGSAdviser) {
      raw = 95;
      reasons.push("BDGS is already named as an adviser — existing position");
      confidence = "confirmed";
    } else {
      // Count how many big firms are already on it
      const adviserCount = input.existingAdvisers.length;
      if (adviserCount >= 3) {
        raw = 15;
        reasons.push(`${adviserCount} advisers already named (${input.existingAdvisers.join(", ")}) — heavily contested`);
      } else if (adviserCount >= 1) {
        raw = 30;
        reasons.push(`${adviserCount} adviser(s) named (${input.existingAdvisers.join(", ")}) — position may still be available for additional counsel`);
      }
      confidence = "confirmed";
    }
  }

  // Named competitors reduce positioning
  if (input.competitors.length > 0) {
    const penalty = Math.min(input.competitors.length * 10, 30);
    raw = Math.max(raw - penalty, 0);
    reasons.push(`${input.competitors.length} competitor(s) identified: ${input.competitors.join(", ")}`);
    confidence = "confirmed";
  }

  // Existing clients give competitive advantage
  if (input.clientStatus === "existing_client") {
    raw += 20;
    reasons.push("Existing client relationship provides competitive advantage");
  }

  return {
    name: "Competitive positioning",
    weight: 10,
    rawScore: Math.min(raw, 100),
    weightedScore: Math.round(Math.min(raw, 100) * 10 / 100),
    reasoning: reasons.join(". ") + ".",
    confidenceLevel: confidence,
  };
}

// ─── Priority Level ─────────────────────────────────────────────────────────

export function getPriorityLevel(score: number): "A" | "B" | "C" | "D" {
  if (score >= 80) return "A";
  if (score >= 60) return "B";
  if (score >= 40) return "C";
  return "D";
}

export function getPriorityLabel(level: "A" | "B" | "C" | "D"): string {
  switch (level) {
    case "A": return "Immediate action";
    case "B": return "Strategic opportunity";
    case "C": return "Monitor";
    case "D": return "Informational";
  }
}

// ─── Main Scoring Function ──────────────────────────────────────────────────

export function scoreOpportunity(input: OpportunityScoringInput): OpportunityScoreResult {
  const factors = [
    scorePracticeFit(input),
    scoreExistingRelationship(input),
    scoreLegalNeedProbability(input),
    scoreCommercialValue(input),
    scoreDecisionMakerAccess(input),
    scoreCompetitivePositioning(input),
  ];

  const totalScore = factors.reduce((sum, f) => sum + f.weightedScore, 0);

  return {
    totalScore: Math.min(totalScore, 100),
    priorityLevel: getPriorityLevel(totalScore),
    factors,
    disclaimer:
      "This priority score is an automated estimate based on publicly available information. " +
      "It does NOT mean BDGS is involved in this transaction or that the opportunity has been verified. " +
      "Factors marked 'hypothesis' are reasonable commercial inferences, not confirmed facts. " +
      "Every hypothesis must be validated before action.",
    methodologyVersion: OPPORTUNITY_SCORING_METHODOLOGY.version,
    scoredAt: new Date().toISOString(),
  };
}

// ─── Recommended Action Generator ───────────────────────────────────────────

export function generateRecommendedAction(
  priorityLevel: "A" | "B" | "C" | "D",
  input: OpportunityScoringInput,
): string {
  switch (priorityLevel) {
    case "A":
      if (input.clientStatus === "existing_client") {
        return `Contact the client immediately regarding ${input.signalType}. Existing relationship provides direct access. Prepare a tailored proposal covering ${input.legalNeeds.slice(0, 2).join(" and ") || "potential legal needs"}.`;
      }
      return `High-priority opportunity. Research decision-makers at ${input.companyName} and prepare initial outreach. Event type (${input.signalType}) strongly matches BDGS practice.`;

    case "B":
      if (input.clientStatus === "existing_client" || input.clientStatus === "former_client") {
        return `Schedule a discussion with the ${input.clientStatus === "existing_client" ? "client" : "former client"} to explore this ${input.signalType} opportunity. No immediate urgency but strategic value.`;
      }
      return `Strategic opportunity — add to business development pipeline. Monitor for developments and identify connection paths to ${input.companyName}.`;

    case "C":
      return `Monitor this opportunity for developments. Set an alert for ${input.companyName} / ${input.signalType}. Revisit if the transaction advances or new information surfaces.`;

    case "D":
      return `Informational only. File for reference. No immediate action required.`;
  }
}

// ─── Suggested Partner Logic ────────────────────────────────────────────────
// Maps practice areas to BDGS partners (placeholder — to be populated with real data)

export function suggestPartner(bdgsPractice: string | null): string | null {
  // This mapping should be populated with actual BDGS partner assignments.
  // For now, return null — never invent partner assignments.
  // The user can manually assign partners via the UI.
  if (!bdgsPractice) return null;
  return null;
}

// ─── Commercial Analysis Generator ──────────────────────────────────────────
// Generates a brief AI analysis distinguishing confirmed info from hypotheses.

export function generateCommercialAnalysis(
  input: OpportunityScoringInput,
  scoreResult: OpportunityScoreResult,
): string {
  const lines: string[] = [];

  // Confirmed information
  const confirmed: string[] = [];
  if (input.transactionAmount !== null) {
    confirmed.push(`Transaction value: €${input.transactionAmount}M ${input.transactionCurrency}`);
  }
  if (input.existingAdvisers.length > 0) {
    confirmed.push(`Named advisers: ${input.existingAdvisers.join(", ")}`);
  }
  if (input.sourceName) {
    confirmed.push(`Source: ${input.sourceName}`);
  }

  if (confirmed.length > 0) {
    lines.push(`CONFIRMED: ${confirmed.join(". ")}.`);
  }

  // Hypotheses
  const hypotheses: string[] = [];
  const confirmedFactors = scoreResult.factors.filter(f => f.confidenceLevel === "confirmed");
  const hypothesisFactors = scoreResult.factors.filter(f => f.confidenceLevel === "hypothesis");

  if (hypothesisFactors.length > 0) {
    for (const f of hypothesisFactors) {
      hypotheses.push(`${f.name}: ${f.reasoning}`);
    }
    lines.push(`HYPOTHESES: ${hypotheses.join(" ")}`);
  }

  // Unknown
  const unknownFactors = scoreResult.factors.filter(f => f.confidenceLevel === "unknown");
  if (unknownFactors.length > 0) {
    const unknownNames = unknownFactors.map(f => f.name).join(", ");
    lines.push(`UNKNOWN: Insufficient data to assess ${unknownNames}.`);
  }

  // Overall assessment
  const level = getPriorityLabel(scoreResult.priorityLevel);
  lines.push(`ASSESSMENT: Priority ${scoreResult.priorityLevel} (${level}) — score ${scoreResult.totalScore}/100.`);

  return lines.join("\n\n");
}
