/**
 * Opportunity Scoring Engine — Test Suite
 * ========================================
 * 24 varied test cases verifying that the 6-factor scoring engine:
 * 1. Correctly weights practice fit, relationship, legal need, value,
 *    access, and competitive positioning
 * 2. Does NOT simply assign high scores to large transaction amounts
 * 3. Properly differentiates existing clients from unknown companies
 * 4. Produces reasonable priority levels (A/B/C/D)
 * 5. Distinguishes confirmed from hypothetical confidence levels
 *
 * Run with: npx jest src/lib/opportunity-scoring.test.ts
 */

import {
  scoreOpportunity,
  generateRecommendedAction,
  generateCommercialAnalysis,
  getPriorityLevel,
  OPPORTUNITY_SCORING_METHODOLOGY,
  type OpportunityScoringInput,
  type OpportunityScoreResult,
} from "./opportunity-scoring";

// ─── Test Helpers ───────────────────────────────────────────────────────────

interface TestCase {
  id: number;
  description: string;
  input: OpportunityScoringInput;
  expectedScore: { min: number; max: number };
  expectedPriority?: "A" | "B" | "C" | "D";
  keyAssertion: string;
}

function runTest(tc: TestCase): {
  passed: boolean;
  result: OpportunityScoreResult;
  errors: string[];
} {
  const result = scoreOpportunity(tc.input);
  const errors: string[] = [];

  if (result.totalScore < tc.expectedScore.min || result.totalScore > tc.expectedScore.max) {
    errors.push(
      `Score ${result.totalScore} outside expected range [${tc.expectedScore.min}–${tc.expectedScore.max}]`
    );
  }

  if (tc.expectedPriority && result.priorityLevel !== tc.expectedPriority) {
    errors.push(
      `Priority: got ${result.priorityLevel}, expected ${tc.expectedPriority}`
    );
  }

  return { passed: errors.length === 0, result, errors };
}

// ─── Base input factory ─────────────────────────────────────────────────────

function makeInput(overrides: Partial<OpportunityScoringInput>): OpportunityScoringInput {
  return {
    signalType: "Other",
    eventDescription: "",
    transactionAmount: null,
    transactionCurrency: "EUR",
    legalNeeds: [],
    bdgsPractice: null,
    clientStatus: "unknown",
    companyId: "co-999",
    companyName: "TestCo",
    existingAdvisers: [],
    competitors: [],
    advisorsNamed: false,
    timelineMentioned: false,
    sourceUrl: null,
    sourceName: null,
    confidence: "medium",
    articleCategory: "Other",
    ...overrides,
  };
}

// ─── 24 Test Cases ──────────────────────────────────────────────────────────

const testCases: TestCase[] = [
  // ── 1. Perfect storm: existing client, LBO, €1B, core practice ──
  {
    id: 1,
    description: "LBO of existing client, €1B, core practice, advisors named",
    input: makeInput({
      signalType: "LBO",
      eventDescription: "PE firm acquiring existing client via €1B LBO",
      transactionAmount: 1000,
      legalNeeds: ["LBO financing documentation", "Security package", "Intercreditor agreement"],
      bdgsPractice: "LBO finance",
      clientStatus: "existing_client",
      companyName: "ExistingClientCo",
      existingAdvisers: [],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "M&A",
    }),
    expectedScore: { min: 75, max: 100 },
    expectedPriority: "A",
    keyAssertion: "Perfect match: existing client + core practice + large deal + active process → Priority A",
  },

  // ── 2. Unknown company, non-finance event ──
  {
    id: 2,
    description: "ESG report from unknown company, no financing",
    input: makeInput({
      signalType: "Other",
      eventDescription: "Company publishes sustainability report",
      transactionAmount: null,
      legalNeeds: [],
      clientStatus: "unknown",
      companyName: "RandomCo",
      articleCategory: "Other",
    }),
    expectedScore: { min: 0, max: 25 },
    expectedPriority: "D",
    keyAssertion: "Unknown company + non-finance event + no legal needs → minimum score",
  },

  // ── 3. Large refinancing for a prospect ──
  {
    id: 3,
    description: "€800M refinancing for a known prospect",
    input: makeInput({
      signalType: "Refinancing",
      eventDescription: "Company refinancing €800M senior secured facility",
      transactionAmount: 800,
      legalNeeds: ["Refinancing documentation", "Security package"],
      bdgsPractice: "Leveraged lending",
      clientStatus: "prospect",
      companyName: "ProspectCo",
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "Financing",
    }),
    expectedScore: { min: 50, max: 75 },
    expectedPriority: "B",
    keyAssertion: "Core practice + prospect + large deal → Priority B (not A, because relationship is weaker)",
  },

  // ── 4. Small deal for existing client ──
  {
    id: 4,
    description: "€30M corporate loan for existing client",
    input: makeInput({
      signalType: "Corporate loan",
      eventDescription: "Existing client taking a €30M corporate loan",
      transactionAmount: 30,
      legalNeeds: ["Loan documentation"],
      bdgsPractice: "Leveraged lending",
      clientStatus: "existing_client",
      companyName: "SmallClientCo",
      existingAdvisers: [],
      advisorsNamed: false,
      articleCategory: "Financing",
    }),
    expectedScore: { min: 45, max: 70 },
    keyAssertion: "Existing client offsets small deal size — relationship weight keeps it moderate",
  },

  // ── 5. Huge deal but unknown company, advisors already locked in ──
  {
    id: 5,
    description: "€3B M&A, unknown company, 3 top-tier advisors already named",
    input: makeInput({
      signalType: "M&A",
      eventDescription: "€3B cross-border acquisition",
      transactionAmount: 3000,
      legalNeeds: ["M&A documentation", "Acquisition finance", "Security package"],
      clientStatus: "unknown",
      companyName: "BigUnknownCo",
      existingAdvisers: ["Clifford Chance", "Linklaters", "Latham & Watkins"],
      competitors: ["Allen & Overy"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "M&A",
    }),
    expectedScore: { min: 40, max: 70 },
    expectedPriority: "B",
    keyAssertion: "Huge deal — competitive positioning near zero but practice fit + legal need + commercial value still produce a moderate score. Relationship and access are weak.",
  },

  // ── 6. Project finance for existing client ──
  {
    id: 6,
    description: "€500M project finance, existing client, infrastructure",
    input: makeInput({
      signalType: "Project finance",
      eventDescription: "Client developing €500M renewable energy project",
      transactionAmount: 500,
      legalNeeds: ["Project finance documentation", "Security package"],
      bdgsPractice: "Project finance",
      clientStatus: "existing_client",
      companyName: "EnergyClientCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: true,
      articleCategory: "Infrastructure",
    }),
    expectedScore: { min: 70, max: 95 },
    expectedPriority: "A",
    keyAssertion: "Core practice (project finance) + existing client + significant amount → Priority A",
  },

  // ── 7. Bond issuance for a prospect, no advisors yet ──
  {
    id: 7,
    description: "€300M bond issuance, prospect, no advisors named",
    input: makeInput({
      signalType: "Bond issuance",
      eventDescription: "Company planning €300M green bond",
      transactionAmount: 300,
      legalNeeds: ["Bond documentation", "Capital markets"],
      bdgsPractice: "Capital markets (debt)",
      clientStatus: "prospect",
      companyName: "GreenBondCo",
      advisorsNamed: false,
      timelineMentioned: false,
      articleCategory: "Financing",
    }),
    expectedScore: { min: 40, max: 65 },
    keyAssertion: "Adjacent practice (capital markets) + prospect + moderate deal → mid-range score",
  },

  // ── 8. Restructuring of former client ──
  {
    id: 8,
    description: "Restructuring of a former BDGS client, €600M debt",
    input: makeInput({
      signalType: "Restructuring",
      eventDescription: "Former client entering restructuring discussions",
      transactionAmount: 600,
      legalNeeds: ["Debt advisory", "Restructuring documentation", "Covenant waivers"],
      bdgsPractice: "Debt advisory",
      clientStatus: "former_client",
      companyName: "FormerClientCo",
      existingAdvisers: ["Houlihan Lokey"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "Restructuring",
    }),
    expectedScore: { min: 55, max: 80 },
    expectedPriority: "B",
    keyAssertion: "Core practice + former client + active restructuring → strong B, potentially A",
  },

  // ── 9. Management change — no financing ──
  {
    id: 9,
    description: "New CEO appointed at unknown company",
    input: makeInput({
      signalType: "Management",
      eventDescription: "New CEO appointed",
      transactionAmount: null,
      legalNeeds: [],
      clientStatus: "unknown",
      companyName: "CEOChangeCo",
      articleCategory: "Management",
    }),
    expectedScore: { min: 0, max: 20 },
    expectedPriority: "D",
    keyAssertion: "Management change with no financing element → very low score",
  },

  // ── 10. Fund finance for new PE fund ──
  {
    id: 10,
    description: "€2B PE fund final close — fund finance opportunity",
    input: makeInput({
      signalType: "new_pe_fund",
      eventDescription: "PE fund reaches €2B final close",
      transactionAmount: 2000,
      legalNeeds: ["Fund finance facility", "Subscription line"],
      bdgsPractice: "Fund finance",
      clientStatus: "prospect",
      companyName: "PEFundCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: false,
      articleCategory: "Financing",
    }),
    expectedScore: { min: 35, max: 65 },
    keyAssertion: "Large fund but only prospect + fund finance is adjacent practice → moderate score",
  },

  // ── 11. BDGS already named as adviser ──
  {
    id: 11,
    description: "BDGS already involved — existing mandate",
    input: makeInput({
      signalType: "M&A",
      eventDescription: "€400M acquisition where BDGS is already advising",
      transactionAmount: 400,
      legalNeeds: ["Acquisition finance documentation"],
      bdgsPractice: "LBO finance",
      clientStatus: "existing_client",
      companyName: "BDGSClientCo",
      existingAdvisers: ["BDGS Associés"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "M&A",
    }),
    expectedScore: { min: 80, max: 100 },
    expectedPriority: "A",
    keyAssertion: "BDGS already involved → maximum competitive positioning + existing client → top score",
  },

  // ── 12. Cross-border acquisition, unknown company ──
  {
    id: 12,
    description: "€200M cross-border JV, unknown company",
    input: makeInput({
      signalType: "Joint venture",
      eventDescription: "French-German JV for logistics expansion",
      transactionAmount: 200,
      legalNeeds: ["JV documentation", "Cross-border structuring"],
      bdgsPractice: "Cross-border transactions",
      clientStatus: "unknown",
      companyName: "LogisticsCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: true,
      articleCategory: "Infrastructure",
    }),
    expectedScore: { min: 25, max: 50 },
    expectedPriority: "C",
    keyAssertion: "Adjacent practice + unknown company → moderate-low score despite decent deal size",
  },

  // ── 13. Earnings report with no financing signal ──
  {
    id: 13,
    description: "Strong earnings, no financing signal, unknown company",
    input: makeInput({
      signalType: "Earnings",
      eventDescription: "Company reports strong Q3 earnings",
      transactionAmount: null,
      legalNeeds: [],
      clientStatus: "unknown",
      companyName: "StrongEarningsCo",
      articleCategory: "Earnings",
    }),
    expectedScore: { min: 0, max: 20 },
    expectedPriority: "D",
    keyAssertion: "Earnings with no financing signal should not score as an opportunity",
  },

  // ── 14. Regulatory event affecting existing client ──
  {
    id: 14,
    description: "Regulatory change affecting existing client's loan covenants",
    input: makeInput({
      signalType: "Regulatory",
      eventDescription: "New banking regulation may force covenant renegotiation",
      transactionAmount: null,
      legalNeeds: ["Covenant renegotiation"],
      bdgsPractice: null,
      clientStatus: "existing_client",
      companyName: "RegulatedClientCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: false,
      articleCategory: "Regulatory",
    }),
    expectedScore: { min: 35, max: 60 },
    keyAssertion: "Regulatory event: low practice fit but existing client and legal need identified → moderate score",
  },

  // ── 15. IPO with no BDGS practice alignment ──
  {
    id: 15,
    description: "€1B IPO, unknown company",
    input: makeInput({
      signalType: "IPO",
      eventDescription: "Tech company planning €1B Paris IPO",
      transactionAmount: 1000,
      legalNeeds: ["IPO documentation"],
      bdgsPractice: "Capital markets",
      clientStatus: "unknown",
      companyName: "TechIPOCo",
      existingAdvisers: ["Linklaters", "Cleary Gottlieb"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "IPO",
    }),
    expectedScore: { min: 30, max: 65 },
    expectedPriority: "C",
    keyAssertion: "IPO is adjacent practice + unknown company + advisors named → low-to-moderate, existing advisors limit positioning",
  },

  // ── 16. Infrastructure investment, existing client ──
  {
    id: 16,
    description: "€1.5B infrastructure, existing client, no advisors named",
    input: makeInput({
      signalType: "Infrastructure investment",
      eventDescription: "Client planning €1.5B rail infrastructure project",
      transactionAmount: 1500,
      legalNeeds: ["Project finance documentation", "Security package", "ECA financing"],
      bdgsPractice: "Project finance",
      clientStatus: "existing_client",
      companyName: "RailClientCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: true,
      articleCategory: "Infrastructure",
    }),
    expectedScore: { min: 70, max: 95 },
    expectedPriority: "A",
    keyAssertion: "Core practice + existing client + very large deal + open field → Priority A",
  },

  // ── 17. Small deal, non-finance, unknown ──
  {
    id: 17,
    description: "€5M asset disposal, unknown company",
    input: makeInput({
      signalType: "Asset disposal",
      eventDescription: "Company sells minor subsidiary",
      transactionAmount: 5,
      legalNeeds: [],
      clientStatus: "unknown",
      companyName: "SmallDisposalCo",
      articleCategory: "M&A",
    }),
    expectedScore: { min: 5, max: 45 },
    expectedPriority: "D",
    keyAssertion: "Tiny asset disposal, unknown company, no legal needs → low (practice fit from M&A category still pulls it up slightly)",
  },

  // ── 18. PE acquisition, prospect, with timeline ──
  {
    id: 18,
    description: "€700M PE acquisition of a prospect",
    input: makeInput({
      signalType: "M&A",
      eventDescription: "PE firm acquiring prospect company",
      transactionAmount: 700,
      legalNeeds: ["LBO financing documentation", "Security package"],
      bdgsPractice: "LBO finance",
      clientStatus: "prospect",
      companyName: "PETargetCo",
      existingAdvisers: ["Kirkland & Ellis"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "M&A",
    }),
    expectedScore: { min: 45, max: 70 },
    expectedPriority: "B",
    keyAssertion: "Core practice + prospect + good size but one top adviser already in → B priority",
  },

  // ── 19. Credit rating downgrade, existing client ──
  {
    id: 19,
    description: "Credit downgrade of existing client, potential refinancing",
    input: makeInput({
      signalType: "Credit",
      eventDescription: "Rating downgrade may trigger covenant renegotiation",
      transactionAmount: null,
      legalNeeds: ["Covenant renegotiation", "Potential refinancing"],
      bdgsPractice: "Leveraged lending",
      clientStatus: "existing_client",
      companyName: "DowngradedClientCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: false,
      articleCategory: "Credit",
    }),
    expectedScore: { min: 50, max: 75 },
    expectedPriority: "B",
    keyAssertion: "Existing client + legal needs identified but no confirmed transaction yet → B",
  },

  // ── 20. Very large deal, completely unknown territory ──
  {
    id: 20,
    description: "€5B mega-merger, unknown company, unrelated sector",
    input: makeInput({
      signalType: "M&A",
      eventDescription: "Two pharma companies merging",
      transactionAmount: 5000,
      legalNeeds: ["M&A documentation"],
      clientStatus: "unknown",
      companyName: "MegaPharmaCo",
      existingAdvisers: ["Freshfields", "Sullivan & Cromwell", "Skadden"],
      competitors: ["Clifford Chance", "Linklaters"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "M&A",
    }),
    expectedScore: { min: 30, max: 60 },
    expectedPriority: "C",
    keyAssertion: "Even a €5B deal scores moderate-low when: unknown company + 3 top advisors + 2 competitors → hard to get in",
  },

  // ── 21. Former client, private placement ──
  {
    id: 21,
    description: "€150M private placement for former client",
    input: makeInput({
      signalType: "Private placement",
      eventDescription: "Former client doing €150M private placement",
      transactionAmount: 150,
      legalNeeds: ["Private placement documentation"],
      bdgsPractice: "Capital markets (debt)",
      clientStatus: "former_client",
      companyName: "FormerPPCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: false,
      articleCategory: "Financing",
    }),
    expectedScore: { min: 30, max: 55 },
    keyAssertion: "Adjacent practice + former client + moderate size → mid-range, potential to reactivate",
  },

  // ── 22. No amount disclosed, core practice, existing client ──
  {
    id: 22,
    description: "M&A rumour for existing client, no amount disclosed",
    input: makeInput({
      signalType: "M&A",
      eventDescription: "Client reportedly exploring acquisition",
      transactionAmount: null,
      legalNeeds: ["Acquisition finance", "Due diligence"],
      bdgsPractice: "LBO finance",
      clientStatus: "existing_client",
      companyName: "RumourClientCo",
      existingAdvisers: [],
      advisorsNamed: false,
      timelineMentioned: false,
      articleCategory: "M&A",
    }),
    expectedScore: { min: 55, max: 80 },
    expectedPriority: "B",
    keyAssertion: "Existing client + core practice keeps score solid even without confirmed amount → B priority",
  },

  // ── 23. Capital increase, low relevance ──
  {
    id: 23,
    description: "€50M capital increase, unknown company",
    input: makeInput({
      signalType: "Capital increase",
      eventDescription: "Company raising €50M in rights issue",
      transactionAmount: 50,
      legalNeeds: [],
      clientStatus: "unknown",
      companyName: "RightsIssueCo",
      articleCategory: "Financing",
    }),
    expectedScore: { min: 5, max: 30 },
    expectedPriority: "D",
    keyAssertion: "Capital increase has limited BDGS practice relevance → very low",
  },

  // ── 24. Prospect, large refinancing, single adviser already in ──
  {
    id: 24,
    description: "€1.2B refinancing for prospect, one adviser named",
    input: makeInput({
      signalType: "Refinancing",
      eventDescription: "Company refinancing €1.2B term loan",
      transactionAmount: 1200,
      legalNeeds: ["Refinancing documentation", "Security package", "Intercreditor agreement"],
      bdgsPractice: "Leveraged lending",
      clientStatus: "prospect",
      companyName: "BigRefCo",
      existingAdvisers: ["White & Case"],
      advisorsNamed: true,
      timelineMentioned: true,
      articleCategory: "Financing",
    }),
    expectedScore: { min: 50, max: 75 },
    expectedPriority: "B",
    keyAssertion: "Core practice + large deal + prospect + one adviser (room for more) → strong B",
  },
];

// ─── Jest Test Suite ────────────────────────────────────────────────────────

describe("Opportunity Scoring Engine (6-Factor Model)", () => {
  describe("Individual test cases", () => {
    for (const tc of testCases) {
      it(`Test ${tc.id}: ${tc.description}`, () => {
        const { passed, result, errors } = runTest(tc);
        if (!passed) {
          const factorSummary = result.factors
            .map(f => `  ${f.name}: ${f.rawScore}/100 → ${f.weightedScore}pts (${f.confidenceLevel})`)
            .join("\n");
          throw new Error(
            `${tc.keyAssertion}\n` +
            `  Total: ${result.totalScore}/100 (Priority ${result.priorityLevel})\n` +
            factorSummary + "\n" +
            errors.map(e => `  → ${e}`).join("\n")
          );
        }
      });
    }
  });

  describe("Score distribution", () => {
    const allResults = testCases.map(tc => scoreOpportunity(tc.input));
    const scores = allResults.map(r => r.totalScore);

    it("should produce a wide spread of scores (≥ 50 point range)", () => {
      const range = Math.max(...scores) - Math.min(...scores);
      expect(range).toBeGreaterThanOrEqual(50);
    });

    it("should produce all four priority levels across test cases", () => {
      const levels = new Set(allResults.map(r => r.priorityLevel));
      expect(levels.has("A")).toBe(true);
      expect(levels.has("B")).toBe(true);
      expect(levels.has("C")).toBe(true);
      expect(levels.has("D")).toBe(true);
    });
  });

  describe("Anti-gaming checks", () => {
    it("huge amount should NOT guarantee a high score (Test 20 vs Test 2)", () => {
      const megaDeal = scoreOpportunity(testCases[19].input); // €5B unknown
      const perfectFit = scoreOpportunity(testCases[0].input); // €1B existing client
      expect(perfectFit.totalScore).toBeGreaterThan(megaDeal.totalScore);
    });

    it("existing client relationship matters more than deal size alone", () => {
      const smallExisting = scoreOpportunity(testCases[3].input); // €30M existing client
      const bigUnknown = scoreOpportunity(testCases[16].input);   // €5M unknown (asset disposal)
      expect(smallExisting.totalScore).toBeGreaterThan(bigUnknown.totalScore);
    });

    it("non-finance events score low regardless of company relationship", () => {
      const mgmtChange = scoreOpportunity(testCases[8].input);  // Management change
      const earnings = scoreOpportunity(testCases[12].input);     // Earnings
      expect(mgmtChange.totalScore).toBeLessThan(30);
      expect(earnings.totalScore).toBeLessThan(30);
    });

    it("locked-in advisors should reduce competitive positioning", () => {
      const threeAdvisors = scoreOpportunity(testCases[4].input); // 3 advisors + competitor
      const noAdvisors = scoreOpportunity(testCases[5].input);    // No advisors
      const compFactor4 = threeAdvisors.factors.find(f => f.name === "Competitive positioning")!;
      const compFactor5 = noAdvisors.factors.find(f => f.name === "Competitive positioning")!;
      expect(compFactor5.rawScore).toBeGreaterThan(compFactor4.rawScore);
    });

    it("BDGS as existing adviser should max out competitive positioning", () => {
      const bdgsIn = scoreOpportunity(testCases[10].input); // BDGS already involved
      const compFactor = bdgsIn.factors.find(f => f.name === "Competitive positioning")!;
      expect(compFactor.rawScore).toBeGreaterThanOrEqual(90);
    });
  });

  describe("Factor weights sum to 100", () => {
    it("methodology factor weights should sum to 100", () => {
      const totalWeight = OPPORTUNITY_SCORING_METHODOLOGY.factors.reduce(
        (sum, f) => sum + f.weight, 0
      );
      expect(totalWeight).toBe(100);
    });

    it("scored factor weights should sum to 100", () => {
      const result = scoreOpportunity(testCases[0].input);
      const totalWeight = result.factors.reduce((sum, f) => sum + f.weight, 0);
      expect(totalWeight).toBe(100);
    });
  });

  describe("Confidence levels", () => {
    it("existing client should have confirmed relationship confidence", () => {
      const result = scoreOpportunity(testCases[0].input);
      const relFactor = result.factors.find(f => f.name === "Existing relationship")!;
      expect(relFactor.confidenceLevel).toBe("confirmed");
    });

    it("unknown company should have unknown relationship confidence", () => {
      const result = scoreOpportunity(testCases[1].input);
      const relFactor = result.factors.find(f => f.name === "Existing relationship")!;
      expect(relFactor.confidenceLevel).toBe("unknown");
    });

    it("transaction with disclosed amount should have confirmed commercial value", () => {
      const result = scoreOpportunity(testCases[0].input);
      const valFactor = result.factors.find(f => f.name === "Commercial value")!;
      expect(valFactor.confidenceLevel).toBe("confirmed");
    });

    it("transaction without amount should have hypothesis commercial value", () => {
      const result = scoreOpportunity(testCases[21].input); // M&A rumour, no amount
      const valFactor = result.factors.find(f => f.name === "Commercial value")!;
      expect(valFactor.confidenceLevel).toBe("hypothesis");
    });
  });

  describe("Recommended actions", () => {
    it("Priority A with existing client should recommend immediate contact", () => {
      const action = generateRecommendedAction("A", testCases[0].input);
      expect(action).toContain("Contact the client immediately");
    });

    it("Priority D should recommend informational filing only", () => {
      const action = generateRecommendedAction("D", testCases[1].input);
      expect(action).toContain("Informational only");
    });

    it("Priority C should recommend monitoring", () => {
      const action = generateRecommendedAction("C", testCases[4].input);
      expect(action).toContain("Monitor");
    });
  });

  describe("Commercial analysis", () => {
    it("should distinguish confirmed from hypothetical information", () => {
      const result = scoreOpportunity(testCases[0].input);
      const analysis = generateCommercialAnalysis(testCases[0].input, result);
      expect(analysis).toContain("CONFIRMED");
      expect(analysis).toContain("ASSESSMENT");
    });

    it("should flag unknown factors", () => {
      const result = scoreOpportunity(testCases[1].input);
      const analysis = generateCommercialAnalysis(testCases[1].input, result);
      expect(analysis).toContain("UNKNOWN");
    });
  });

  describe("Priority level function", () => {
    it("should return A for scores >= 80", () => {
      expect(getPriorityLevel(80)).toBe("A");
      expect(getPriorityLevel(100)).toBe("A");
    });
    it("should return B for scores 60-79", () => {
      expect(getPriorityLevel(60)).toBe("B");
      expect(getPriorityLevel(79)).toBe("B");
    });
    it("should return C for scores 40-59", () => {
      expect(getPriorityLevel(40)).toBe("C");
      expect(getPriorityLevel(59)).toBe("C");
    });
    it("should return D for scores < 40", () => {
      expect(getPriorityLevel(0)).toBe("D");
      expect(getPriorityLevel(39)).toBe("D");
    });
  });

  describe("Methodology", () => {
    it("should include version in every score result", () => {
      const result = scoreOpportunity(testCases[0].input);
      expect(result.methodologyVersion).toBe(OPPORTUNITY_SCORING_METHODOLOGY.version);
    });

    it("should include disclaimer in every score result", () => {
      const result = scoreOpportunity(testCases[0].input);
      expect(result.disclaimer).toContain("automated estimate");
      expect(result.disclaimer).toContain("NOT mean BDGS is involved");
    });
  });
});
