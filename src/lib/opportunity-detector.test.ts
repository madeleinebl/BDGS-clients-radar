// @ts-nocheck — vitest types are resolved by vitest's own tsconfig, not the app's
/**
 * Tests for Opportunity Detector
 * ===============================
 * Tests the pipeline that converts detected deals into scored opportunities.
 */

import { describe, it, expect } from "vitest";
import {
  createOpportunityFromDeal,
  detectOpportunities,
  type ArticleContext,
} from "./opportunity-detector";
import type { DetectedDeal } from "./deal-detector";

// ─── Test Helpers ───────────────────────────────────────────────────────────

function makeDeal(overrides: Partial<DetectedDeal> = {}): DetectedDeal {
  return {
    name: "Test Deal",
    companyId: "co-001",
    companyName: "Test Corp",
    dealType: "M&A",
    counterparty: null,
    amount: null,
    currency: "EUR",
    status: "announced",
    announcementDate: "2026-12-01",
    summary: "Test deal summary",
    source: "Reuters",
    sourceUrl: "https://example.com/article",
    buyers: [],
    sellers: [],
    advisors: [],
    confidence: "high",
    matchReason: "keyword match",
    ...overrides,
  };
}

function makeArticle(overrides: Partial<ArticleContext> = {}): ArticleContext {
  return {
    id: "art-001",
    headline: "Test Article",
    source: "Reuters",
    sourceUrl: "https://example.com/article",
    category: "M&A",
    summary: "Test summary",
    ...overrides,
  };
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("Opportunity Detector", () => {
  describe("createOpportunityFromDeal", () => {
    it("creates an opportunity from a high-confidence M&A deal", () => {
      const deal = makeDeal({
        dealType: "M&A",
        amount: 500,
        companyName: "Acme SA",
        advisors: ["Clifford Chance"],
        confidence: "high",
      });

      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.company_id).toBe("co-001");
      expect(opp!.signal_type).toBe("M&A");
      expect(opp!.transaction_amount).toBe(500);
      expect(opp!.existing_advisers).toEqual(["Clifford Chance"]);
      expect(opp!.client_status).toBe("unknown"); // Never auto-populated
      expect(opp!.status).toBe("new");
      expect(opp!.priority_score).toBeGreaterThan(0);
      expect(opp!.priority_level).toMatch(/^[A-D]$/);
      expect(opp!.scoring_version).toBe("2.0.0");
    });

    it("skips low-confidence deals", () => {
      const deal = makeDeal({ confidence: "low" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp).toBeNull();
    });

    it("creates opportunity from medium-confidence deal", () => {
      const deal = makeDeal({ confidence: "medium", dealType: "LBO", amount: 300 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp).not.toBeNull();
      expect(opp!.confidence).toBe("medium");
    });

    it("maps LBO to correct legal needs and practice", () => {
      const deal = makeDeal({ dealType: "LBO", amount: 1000 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.legal_needs).toContain("LBO financing documentation");
      expect(opp!.legal_needs).toContain("Security package / sûretés");
      expect(opp!.bdgs_practice).toBe("LBO finance");
      expect(opp!.practice_areas).toContain("LBO finance");
    });

    it("maps Refinancing correctly", () => {
      const deal = makeDeal({ dealType: "Refinancing", amount: 800 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.legal_needs).toContain("Refinancing documentation");
      expect(opp!.legal_needs).toContain("Facility documentation (LMA-based)");
      expect(opp!.bdgs_practice).toBe("Leveraged lending");
    });

    it("maps Bond issuance correctly", () => {
      const deal = makeDeal({ dealType: "Bond issuance" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.legal_needs).toContain("Bond documentation / capital markets");
      expect(opp!.legal_needs).toContain("Subscription agreement / placement documentation");
      expect(opp!.bdgs_practice).toBe("Capital markets (debt)");
    });

    it("maps Project finance correctly", () => {
      const deal = makeDeal({ dealType: "Project finance" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.legal_needs).toContain("Project finance documentation");
      expect(opp!.legal_needs).toContain("Project finance security package");
      expect(opp!.bdgs_practice).toBe("Project finance");
    });

    it("maps Infrastructure investment correctly", () => {
      const deal = makeDeal({ dealType: "Infrastructure investment", amount: 2000 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.bdgs_practice).toBe("Project finance");
    });

    it("maps Joint venture correctly", () => {
      const deal = makeDeal({ dealType: "Joint venture" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.legal_needs).toContain("JV financing documentation");
      expect(opp!.bdgs_practice).toBe("Structured finance");
    });

    it("maps Asset disposal correctly", () => {
      const deal = makeDeal({ dealType: "Asset disposal" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.bdgs_practice).toBe("Structured finance");
    });

    it("maps Corporate loan correctly", () => {
      const deal = makeDeal({ dealType: "Corporate loan", amount: 500 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp).not.toBeNull();
      expect(opp!.bdgs_practice).toBe("Leveraged lending");
      expect(opp!.legal_needs).toContain("Facility documentation (LMA-based)");
    });

    // ── Headline tests ───────────────────────────────────────────────────

    it("builds headline with amount", () => {
      const deal = makeDeal({ dealType: "LBO", amount: 500, currency: "EUR", companyName: "Acme" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp!.headline).toBe("LBO (EUR 500M): Acme");
    });

    it("builds headline without amount", () => {
      const deal = makeDeal({ dealType: "M&A", amount: null, companyName: "Acme" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp!.headline).toBe("M&A: Acme");
    });

    // ── Hypothesis and confidence tests ──────────────────────────────────

    it("hypothesis clearly labels confirmed vs inferred information", () => {
      const deal = makeDeal({
        dealType: "LBO",
        amount: 500,
        advisors: ["Latham & Watkins"],
        companyName: "BigCo",
        status: "announced",
      });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp!.hypothesis).toContain("CONFIRMED:");
      expect(opp!.hypothesis).toContain("LBO detected for BigCo");
      expect(opp!.hypothesis).toContain("disclosed amount: EUR 500M");
      expect(opp!.hypothesis).toContain("named advisers: Latham & Watkins");
      expect(opp!.hypothesis).toContain("HYPOTHESIS:");
      expect(opp!.hypothesis).toContain("NOT a confirmed mandate");
      expect(opp!.hypothesis).toContain("BDGS is NOT confirmed as involved");
    });

    it("hypothesis marks unknown fields correctly", () => {
      const deal = makeDeal({ amount: null, advisors: [] });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp!.hypothesis).toContain("UNKNOWN:");
      expect(opp!.hypothesis).toContain("transaction value");
      expect(opp!.hypothesis).toContain("legal advisers");
      expect(opp!.hypothesis).toContain("client relationship status");
    });

    it("confidence details track all provenance", () => {
      const deal = makeDeal({ amount: 500, advisors: ["CMS"], confidence: "high" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      const cd = opp!.confidence_details as Record<string, unknown>;
      expect(cd.dealConfidence).toBe("high");
      expect(cd.amountConfidence).toBe("confirmed");
      expect(cd.advisersConfidence).toBe("confirmed");
      expect(cd.clientStatusConfidence).toBe("unknown");
    });

    it("confidence details show unknown when data is missing", () => {
      const deal = makeDeal({ amount: null, advisors: [], confidence: "medium" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      const cd = opp!.confidence_details as Record<string, unknown>;
      expect(cd.dealConfidence).toBe("medium");
      expect(cd.amountConfidence).toBe("unknown");
      expect(cd.advisersConfidence).toBe("unknown");
    });

    // ── Score factors stored correctly ────────────────────────────────────

    it("stores all 6 score factors", () => {
      const deal = makeDeal({ dealType: "LBO", amount: 1000 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      const sf = opp!.score_factors as { factors: Array<{ name: string; weight: number }> };
      expect(sf.factors).toHaveLength(6);
      const totalWeight = sf.factors.reduce((sum, f) => sum + f.weight, 0);
      expect(totalWeight).toBe(100);
    });

    it("includes disclaimer in score factors", () => {
      const deal = makeDeal();
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      const sf = opp!.score_factors as { disclaimer: string };
      expect(sf.disclaimer).toContain("automated estimate");
      expect(sf.disclaimer).toContain("NOT mean BDGS is involved");
    });

    // ── Commercial analysis tests ────────────────────────────────────────

    it("commercial analysis distinguishes CONFIRMED from HYPOTHESES", () => {
      const deal = makeDeal({ amount: 500, advisors: ["Freshfields"] });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      expect(opp!.commercial_analysis).toContain("CONFIRMED:");
      expect(opp!.commercial_analysis).toContain("€500M");
      expect(opp!.commercial_analysis).toContain("Freshfields");
      expect(opp!.commercial_analysis).toContain("ASSESSMENT:");
    });

    it("commercial analysis shows UNKNOWN section when data missing", () => {
      const deal = makeDeal({ amount: null, advisors: [] });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      // Should show some unknown factors
      expect(opp!.commercial_analysis).toContain("UNKNOWN:");
    });

    // ── Source linkage tests ─────────────────────────────────────────────

    it("links source deal ID when provided", () => {
      const deal = makeDeal();
      const opp = createOpportunityFromDeal(deal, makeArticle(), "deal-123");
      expect(opp!.source_deal_id).toBe("deal-123");
    });

    it("sets source_deal_id to null when not provided", () => {
      const deal = makeDeal();
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp!.source_deal_id).toBeNull();
    });

    it("uses article context for source metadata", () => {
      const deal = makeDeal({ source: "" });
      const article = makeArticle({ id: "art-999", source: "Les Echos" });
      const opp = createOpportunityFromDeal(deal, article, null);
      expect(opp!.source_article_id).toBe("art-999");
      expect(opp!.source_name).toBe("Les Echos");
    });

    it("works without article context", () => {
      const deal = makeDeal({ source: "Bloomberg" });
      const opp = createOpportunityFromDeal(deal, null, null);
      expect(opp).not.toBeNull();
      expect(opp!.source_name).toBe("Bloomberg");
      expect(opp!.source_article_id).toBe("");
    });
  });

  describe("detectOpportunities (batch)", () => {
    it("processes multiple deals into opportunities", () => {
      const deals = [
        makeDeal({ dealType: "LBO", amount: 500, companyName: "Co A", companyId: "co-a" }),
        makeDeal({ dealType: "Refinancing", amount: 800, companyName: "Co B", companyId: "co-b" }),
        makeDeal({ dealType: "Bond issuance", companyName: "Co C", companyId: "co-c" }),
      ];
      const articleMap = new Map<string, ArticleContext>();
      articleMap.set("https://example.com/article", makeArticle());
      const dealIdMap = new Map<string, string>();

      const result = detectOpportunities(deals, articleMap, dealIdMap);

      expect(result.opportunities).toHaveLength(3);
      expect(result.skippedReasons).toHaveLength(0);
    });

    it("skips low-confidence deals and reports reasons", () => {
      const deals = [
        makeDeal({ confidence: "high", companyName: "Good Co" }),
        makeDeal({ confidence: "low", companyName: "Weak Co", name: "Weak deal" }),
      ];

      const result = detectOpportunities(deals, new Map(), new Map());

      expect(result.opportunities).toHaveLength(1);
      expect(result.skippedReasons).toHaveLength(1);
      expect(result.skippedReasons[0]).toContain("Weak deal");
    });

    it("links article context via sourceUrl", () => {
      const deal = makeDeal({ sourceUrl: "https://reuters.com/story" });
      const article = makeArticle({ id: "art-special", sourceUrl: "https://reuters.com/story" });
      const articleMap = new Map<string, ArticleContext>();
      articleMap.set("https://reuters.com/story", article);

      const result = detectOpportunities([deal], articleMap, new Map());

      expect(result.opportunities[0].source_article_id).toBe("art-special");
    });

    it("links deal ID via fingerprint", () => {
      const deal = makeDeal({
        companyId: "co-001",
        dealType: "LBO",
        announcementDate: "2026-12-01",
      });
      const dealIdMap = new Map<string, string>();
      dealIdMap.set("co-001:LBO:2026-12", "deal-abc");

      const result = detectOpportunities([deal], new Map(), dealIdMap);

      expect(result.opportunities[0].source_deal_id).toBe("deal-abc");
    });
  });

  describe("Never invents data", () => {
    it("never sets client_status to anything other than unknown", () => {
      const dealTypes = ["M&A", "LBO", "Refinancing", "Bond issuance", "Project finance"];
      for (const dt of dealTypes) {
        const deal = makeDeal({ dealType: dt as any });
        const opp = createOpportunityFromDeal(deal, makeArticle(), null);
        if (opp) {
          expect(opp.client_status).toBe("unknown");
        }
      }
    });

    it("never invents advisers — only passes through from deal", () => {
      const deal = makeDeal({ advisors: [] });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp!.existing_advisers).toEqual([]);

      const deal2 = makeDeal({ advisors: ["CMS", "Linklaters"] });
      const opp2 = createOpportunityFromDeal(deal2, makeArticle(), null);
      expect(opp2!.existing_advisers).toEqual(["CMS", "Linklaters"]);
    });

    it("never invents amounts — only passes through from deal", () => {
      const deal = makeDeal({ amount: null });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp!.transaction_amount).toBeNull();

      const deal2 = makeDeal({ amount: 500 });
      const opp2 = createOpportunityFromDeal(deal2, makeArticle(), null);
      expect(opp2!.transaction_amount).toBe(500);
    });

    it("never claims BDGS involvement", () => {
      const deal = makeDeal({ dealType: "LBO", amount: 1000 });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);

      // Check hypothesis and commercial analysis don't claim BDGS is involved
      expect(opp!.hypothesis).toContain("BDGS is NOT confirmed as involved");
      expect(opp!.commercial_analysis).not.toMatch(/BDGS is (the |an )?adviser/i);
      expect(opp!.commercial_analysis).not.toMatch(/BDGS is involved/i);
    });

    it("never invents partner assignments", () => {
      const deal = makeDeal({ dealType: "LBO" });
      const opp = createOpportunityFromDeal(deal, makeArticle(), null);
      expect(opp!.suggested_partner).toBeNull();
    });
  });
});
