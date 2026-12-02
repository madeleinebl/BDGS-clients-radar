"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Lightbulb, TrendingUp, AlertCircle, Eye, Info } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { FilterBar } from "@/components/shared/filter-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Opportunity, Company } from "@/lib/supabase/queries";
import { formatDate, formatCurrency } from "@/lib/utils";

/* ── Priority level styling ─────────────────────────────────────────────── */
const PRIORITY_STYLES: Record<string, { bg: string; text: string; label: string; description: string }> = {
  A: { bg: "bg-danger/10", text: "text-danger", label: "A — Immediate", description: "Act within 48h" },
  B: { bg: "bg-warning/10", text: "text-warning", label: "B — Strategic", description: "Plan this week" },
  C: { bg: "bg-info/10", text: "text-info", label: "C — Monitor", description: "Watch & wait" },
  D: { bg: "bg-foreground-muted/10", text: "text-foreground-muted", label: "D — Info", description: "Informational" },
};

function PriorityBadge({ level }: { level?: string }) {
  const style = PRIORITY_STYLES[level ?? ""] ?? PRIORITY_STYLES.D;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${style.bg} ${style.text}`}>
      {style.label}
    </span>
  );
}

function ScorePill({ score, overridden }: { score: number; overridden: boolean }) {
  const color =
    score >= 80 ? "text-danger border-danger/30 bg-danger/5" :
    score >= 60 ? "text-warning border-warning/30 bg-warning/5" :
    score >= 40 ? "text-info border-info/30 bg-info/5" :
    "text-foreground-muted border-border bg-background-muted";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${color}`}>
      {score}
      {overridden && <span className="text-[9px] font-normal opacity-70">✎</span>}
    </span>
  );
}

function ConfidenceDot({ level }: { level: string }) {
  const color =
    level === "high" ? "bg-success" :
    level === "medium" ? "bg-warning" :
    "bg-foreground-muted";
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-foreground-muted">
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />
      {level}
    </span>
  );
}

/* ── Filter options ──────────────────────────────────────────────────── */
const statusOptions = [
  { value: "All Statuses", label: "All Statuses" },
  { value: "new", label: "New" },
  { value: "under_review", label: "Under Review" },
  { value: "qualified", label: "Qualified" },
  { value: "pursuing", label: "Pursuing" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "dismissed", label: "Dismissed" },
];
const priorityOptions = [
  { value: "All Priorities", label: "All Priorities" },
  { value: "A", label: "A — Immediate" },
  { value: "B", label: "B — Strategic" },
  { value: "C", label: "C — Monitor" },
  { value: "D", label: "D — Info" },
];
const confidenceOptions = [
  { value: "All Confidence", label: "All Confidence" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];
const clientStatusOptions = [
  { value: "All Clients", label: "All Clients" },
  { value: "existing_client", label: "Existing Client" },
  { value: "prospect", label: "Prospect" },
  { value: "former_client", label: "Former Client" },
  { value: "unknown", label: "Unknown" },
];
const sortOptions = [
  { value: "Priority (High)", label: "Priority Score ↓" },
  { value: "Priority (Low)", label: "Priority Score ↑" },
  { value: "Newest First", label: "Newest First" },
  { value: "Oldest First", label: "Oldest First" },
];

/* ── Main client component ──────────────────────────────────────────── */
export function OpportunitiesClient({
  sampleOpportunities,
  companies,
}: {
  sampleOpportunities: Opportunity[];
  companies: Company[];
}) {
  const companyNameMap = new Map(companies.map((c) => [c.id, c.name]));
  const getCompanyName = (id: string) => companyNameMap.get(id) ?? "Unknown";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Statuses");
  const [priority, setPriority] = useState("All Priorities");
  const [confidence, setConfidence] = useState("All Confidence");
  const [clientStatus, setClientStatus] = useState("All Clients");
  const [sort, setSort] = useState("Priority (High)");

  const filtered = useMemo(() => {
    let opps = [...sampleOpportunities];

    if (search) {
      const q = search.toLowerCase();
      opps = opps.filter(
        (o) =>
          o.headline.toLowerCase().includes(q) ||
          getCompanyName(o.companyId).toLowerCase().includes(q) ||
          o.hypothesis.toLowerCase().includes(q) ||
          (o.bdgsPractice ?? "").toLowerCase().includes(q) ||
          (o.legalNeeds ?? []).some((n) => n.toLowerCase().includes(q)),
      );
    }
    if (status !== "All Statuses") opps = opps.filter((o) => o.status === status);
    if (priority !== "All Priorities") opps = opps.filter((o) => o.priorityLevel === priority);
    if (confidence !== "All Confidence") opps = opps.filter((o) => o.confidence === confidence);
    if (clientStatus !== "All Clients") opps = opps.filter((o) => o.clientStatus === clientStatus);

    opps.sort((a, b) => {
      switch (sort) {
        case "Priority (Low)":
          return (a.priorityScore ?? a.opportunityScore) - (b.priorityScore ?? b.opportunityScore);
        case "Oldest First":
          return new Date(a.detectedAt).getTime() - new Date(b.detectedAt).getTime();
        case "Newest First":
          return new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime();
        default: // Priority (High)
          return (b.priorityScore ?? b.opportunityScore) - (a.priorityScore ?? a.opportunityScore);
      }
    });
    return opps;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, priority, confidence, clientStatus, sort, sampleOpportunities]);

  /* summary stats */
  const countA = sampleOpportunities.filter((o) => o.priorityLevel === "A").length;
  const countB = sampleOpportunities.filter((o) => o.priorityLevel === "B").length;

  return (
    <div className="max-w-[1280px] mx-auto space-y-6">
      <PageHeader
        title="Opportunity Radar"
        description="AI-detected financing signals and potential mandates"
      />

      {/* Quick stats */}
      {(countA > 0 || countB > 0) && (
        <div className="flex gap-3">
          {countA > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger/5 px-4 py-2">
              <AlertCircle className="h-4 w-4 text-danger" />
              <span className="text-sm font-semibold text-danger">{countA}</span>
              <span className="text-xs text-danger/80">immediate action</span>
            </div>
          )}
          {countB > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-warning/20 bg-warning/5 px-4 py-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              <span className="text-sm font-semibold text-warning">{countB}</span>
              <span className="text-xs text-warning/80">strategic opportunities</span>
            </div>
          )}
        </div>
      )}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search opportunities, practice areas, legal needs..."
        filters={[
          { key: "priority", label: "Priority", value: priority, onChange: setPriority, options: priorityOptions },
          { key: "status", label: "Status", value: status, onChange: setStatus, options: statusOptions },
          { key: "confidence", label: "Confidence", value: confidence, onChange: setConfidence, options: confidenceOptions },
          { key: "client", label: "Client Status", value: clientStatus, onChange: setClientStatus, options: clientStatusOptions },
          { key: "sort", label: "Sort", value: sort, onChange: setSort, options: sortOptions },
        ]}
      />

      <div className="space-y-3">
        {filtered.map((opp) => {
          const score = opp.priorityScore ?? opp.opportunityScore;
          const isOverridden = opp.scoreOverride != null;
          const amount = opp.transactionAmount;
          const currency = opp.transactionCurrency ?? "EUR";

          return (
            <Link
              key={opp.id}
              href={`/opportunities/${opp.id}`}
              className="block rounded-lg border border-border p-5 hover:bg-background-subtle transition-colors"
            >
              {/* Row 1: Company, date, badges */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <PriorityBadge level={opp.priorityLevel} />
                  <span className="text-xs font-medium text-foreground-muted">{getCompanyName(opp.companyId)}</span>
                  <span className="text-xs text-foreground-muted">·</span>
                  <span className="text-xs text-foreground-muted">{formatDate(opp.detectedAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <ConfidenceDot level={opp.confidence} />
                  <StatusBadge status={opp.status} />
                </div>
              </div>

              {/* Row 2: Headline */}
              <h3 className="text-sm font-semibold text-foreground">{opp.headline}</h3>

              {/* Row 3: Hypothesis excerpt */}
              <p className="mt-1 text-sm text-foreground-muted line-clamp-2">{opp.hypothesis}</p>

              {/* Row 4: Score, amount, practice, signal */}
              <div className="flex items-center gap-3 mt-3 flex-wrap">
                <ScorePill score={score} overridden={isOverridden} />
                {amount != null && amount > 0 && (
                  <span className="text-xs font-medium text-foreground">
                    {formatCurrency(amount, currency)}
                  </span>
                )}
                {opp.bdgsPractice && (
                  <span className="rounded-md bg-primary-light px-2 py-0.5 text-[10px] font-medium text-primary">
                    {opp.bdgsPractice}
                  </span>
                )}
                <span className="rounded bg-background-muted px-2 py-0.5 text-[10px] font-medium text-foreground-muted">
                  {opp.signalType}
                </span>
                {opp.clientStatus && opp.clientStatus !== "unknown" && (
                  <span className="text-[10px] text-foreground-muted capitalize">
                    {opp.clientStatus.replace("_", " ")}
                  </span>
                )}
              </div>
            </Link>
          );
        })}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Lightbulb className="h-10 w-10 text-foreground-muted/50 mb-3" />
            <p className="text-sm font-medium">No opportunities match your filters</p>
            <p className="text-xs text-foreground-muted mt-1">Try adjusting your search or filters</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-foreground-muted">
          Showing {filtered.length} of {sampleOpportunities.length} opportunities
        </p>
        <p className="flex items-center gap-1 text-[10px] text-foreground-muted">
          <Info className="h-3 w-3" />
          Scores are AI-generated estimates, not objective certainty
        </p>
      </div>
    </div>
  );
}
