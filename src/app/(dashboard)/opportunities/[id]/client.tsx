"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, Lightbulb, ExternalLink, CheckCircle, XCircle, AlertTriangle,
  ChevronDown, ChevronUp, Scale, Target, Users, Building, Shield, TrendingUp,
  Edit3, Flag, Info, FileText, Briefcase, DollarSign,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Opportunity, NewsArticle } from "@/lib/supabase/queries";
import { formatDate, formatCurrency } from "@/lib/utils";

/* ── Types for scoreFactors from the scoring engine ───────────────── */
interface ScoreFactor {
  name: string;
  weight: number;
  rawScore: number;
  weightedScore: number;
  reasoning: string;
  confidenceLevel: string;
}

interface ScoreFactorsData {
  factors: ScoreFactor[];
  totalScore: number;
  disclaimer?: string;
  scoringVersion?: string;
}

/* ── Priority level styling ─────────────────────────────────────────── */
const PRIORITY_CONFIG: Record<string, { bg: string; text: string; border: string; label: string; description: string }> = {
  A: { bg: "bg-danger/10", text: "text-danger", border: "border-danger/30", label: "A — Immediate Action", description: "High-value opportunity requiring engagement within 48 hours" },
  B: { bg: "bg-warning/10", text: "text-warning", border: "border-warning/30", label: "B — Strategic Opportunity", description: "Significant opportunity — plan approach this week" },
  C: { bg: "bg-info/10", text: "text-info", border: "border-info/30", label: "C — Monitor", description: "Watch for developments; act when timing is right" },
  D: { bg: "bg-foreground-muted/10", text: "text-foreground-muted", border: "border-border", label: "D — Informational", description: "Background intelligence, no action required" },
};

const FACTOR_ICONS: Record<string, React.ReactNode> = {
  "Practice Fit": <Scale className="h-3.5 w-3.5" />,
  "Existing Relationship": <Users className="h-3.5 w-3.5" />,
  "Legal Need Probability": <Target className="h-3.5 w-3.5" />,
  "Commercial Value": <DollarSign className="h-3.5 w-3.5" />,
  "Decision-Maker Access": <Briefcase className="h-3.5 w-3.5" />,
  "Competitive Positioning": <Shield className="h-3.5 w-3.5" />,
};

const CONFIDENCE_STYLES: Record<string, { bg: string; text: string }> = {
  high: { bg: "bg-success/10", text: "text-success" },
  medium: { bg: "bg-warning/10", text: "text-warning" },
  low: { bg: "bg-foreground-muted/10", text: "text-foreground-muted" },
};

/* ── Sub-components ─────────────────────────────────────────────────── */

function PriorityBanner({ level }: { level?: string }) {
  const config = PRIORITY_CONFIG[level ?? ""] ?? PRIORITY_CONFIG.D;
  return (
    <div className={`rounded-lg border ${config.border} ${config.bg} px-5 py-3`}>
      <div className="flex items-center gap-2">
        <span className={`text-sm font-bold ${config.text}`}>{config.label}</span>
      </div>
      <p className={`text-xs mt-0.5 ${config.text} opacity-80`}>{config.description}</p>
    </div>
  );
}

function ScoreBar({ score, maxScore = 100 }: { score: number; maxScore?: number }) {
  const pct = Math.min(100, Math.max(0, (score / maxScore) * 100));
  const color =
    pct >= 80 ? "bg-danger" :
    pct >= 60 ? "bg-warning" :
    pct >= 40 ? "bg-info" :
    "bg-foreground-muted";
  return (
    <div className="h-1.5 w-full rounded-full bg-background-muted">
      <div className={`h-1.5 rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function ConfidenceBadge({ level }: { level: string }) {
  const style = CONFIDENCE_STYLES[level] ?? CONFIDENCE_STYLES.low;
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium capitalize ${style.bg} ${style.text}`}>
      {level}
    </span>
  );
}

function ScoringBreakdown({ data, overrideScore, overrideReason }: { data: ScoreFactorsData; overrideScore?: number | null; overrideReason?: string | null }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="rounded-lg border border-border">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between p-4 text-left hover:bg-background-subtle transition-colors"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Priority Score Breakdown</span>
          <span className="rounded-full bg-primary text-white px-2.5 py-0.5 text-xs font-bold tabular-nums">
            {overrideScore ?? data.totalScore}
          </span>
          {overrideScore != null && (
            <span className="text-[10px] text-warning font-medium">(overridden from {data.totalScore})</span>
          )}
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-foreground-muted" /> : <ChevronDown className="h-4 w-4 text-foreground-muted" />}
      </button>

      {expanded && (
        <div className="border-t border-border px-4 pb-4 space-y-3">
          {data.factors.map((f) => (
            <div key={f.name} className="pt-3">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  {FACTOR_ICONS[f.name] ?? <Target className="h-3.5 w-3.5" />}
                  <span className="text-xs font-medium">{f.name}</span>
                  <span className="text-[10px] text-foreground-muted">({f.weight}%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <ConfidenceBadge level={f.confidenceLevel} />
                  <span className="text-xs font-semibold tabular-nums">{f.rawScore}</span>
                  <span className="text-[10px] text-foreground-muted">→ {f.weightedScore.toFixed(1)}</span>
                </div>
              </div>
              <ScoreBar score={f.rawScore} />
              <p className="mt-1 text-[11px] text-foreground-muted leading-relaxed">{f.reasoning}</p>
            </div>
          ))}

          {/* Override notice */}
          {overrideScore != null && overrideReason && (
            <div className="mt-3 rounded-md border border-warning/30 bg-warning/5 p-3">
              <div className="flex items-center gap-1.5">
                <Edit3 className="h-3.5 w-3.5 text-warning" />
                <span className="text-xs font-medium text-warning">Manual Override Applied</span>
              </div>
              <p className="mt-1 text-xs text-foreground-muted">{overrideReason}</p>
            </div>
          )}

          {/* Flag notice */}
          {!overrideScore && overrideReason?.startsWith("[FLAGGED]") && (
            <div className="mt-3 rounded-md border border-danger/30 bg-danger/5 p-3">
              <div className="flex items-center gap-1.5">
                <Flag className="h-3.5 w-3.5 text-danger" />
                <span className="text-xs font-medium text-danger">Score Flagged for Review</span>
              </div>
              <p className="mt-1 text-xs text-foreground-muted">{overrideReason.replace("[FLAGGED] ", "")}</p>
            </div>
          )}

          {/* Disclaimer */}
          {data.disclaimer && (
            <p className="mt-3 text-[10px] text-foreground-muted italic flex items-start gap-1">
              <Info className="h-3 w-3 mt-0.5 shrink-0" />
              {data.disclaimer}
            </p>
          )}
          {data.scoringVersion && (
            <p className="text-[10px] text-foreground-muted">Scoring methodology v{data.scoringVersion}</p>
          )}
        </div>
      )}
    </div>
  );
}

function SectionCard({
  title,
  content,
  icon,
}: {
  title: string;
  content: string | null | undefined;
  icon?: React.ReactNode;
}) {
  if (!content) return null;

  /* Split on clearly delimited sections: "CONFIRMED:", "HYPOTHESES:", "UNKNOWN:" etc. */
  const sections = content.split(/\n(?=(?:CONFIRMED|HYPOTHESES|HYPOTHESIS|UNKNOWN|ACTIONS?|RECOMMENDED):?\s)/i);

  return (
    <div className="rounded-lg border border-border p-5">
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted">{title}</h3>
      </div>
      <div className="space-y-3 text-sm leading-relaxed">
        {sections.map((s, i) => {
          const trimmed = s.trim();
          /* Detect section headers for color coding */
          if (/^CONFIRMED/i.test(trimmed)) {
            return (
              <div key={i}>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-success mb-1">
                  <CheckCircle className="h-3 w-3" /> CONFIRMED
                </span>
                <p className="text-sm text-foreground">{trimmed.replace(/^CONFIRMED:?\s*/i, "")}</p>
              </div>
            );
          }
          if (/^HYPOTH/i.test(trimmed)) {
            return (
              <div key={i}>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-warning mb-1">
                  <AlertTriangle className="h-3 w-3" /> HYPOTHESES
                </span>
                <p className="text-sm text-foreground">{trimmed.replace(/^HYPOTHES[IE]S?:?\s*/i, "")}</p>
              </div>
            );
          }
          if (/^UNKNOWN/i.test(trimmed)) {
            return (
              <div key={i}>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-foreground-muted mb-1">
                  <Info className="h-3 w-3" /> UNKNOWN
                </span>
                <p className="text-sm text-foreground-muted">{trimmed.replace(/^UNKNOWN:?\s*/i, "")}</p>
              </div>
            );
          }
          return <p key={i}>{trimmed}</p>;
        })}
      </div>
    </div>
  );
}

/* ── Score Override Form ─────────────────────────────────────────────── */
function ScoreOverrideForm({ opportunityId, currentScore }: { opportunityId: string; currentScore: number }) {
  const [mode, setMode] = useState<"idle" | "override" | "flag">("idle");
  const [newScore, setNewScore] = useState(currentScore);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    if (!reason.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      const body =
        mode === "override"
          ? { opportunityId, action: "override_score", newScore, reason }
          : { opportunityId, action: "flag_score", reason, suggestedScore: newScore !== currentScore ? newScore : undefined };

      const res = await fetch("/api/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed");
      }
      setMessage(mode === "override" ? "Score updated — refresh to see changes" : "Score flagged for review");
      setMode("idle");
      setReason("");
    } catch (err: unknown) {
      setMessage(`Error: ${err instanceof Error ? err.message : "unexpected error"}`);
    } finally {
      setSaving(false);
    }
  }

  if (mode === "idle") {
    return (
      <div className="flex gap-2 mt-3">
        <button
          onClick={() => setMode("override")}
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          <Edit3 className="h-3 w-3" /> Override Score
        </button>
        <button
          onClick={() => setMode("flag")}
          className="flex items-center gap-1 text-xs text-danger hover:underline"
        >
          <Flag className="h-3 w-3" /> Flag Score
        </button>
        {message && <span className="text-xs text-success">{message}</span>}
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-md border border-border p-3 bg-background-subtle space-y-2">
      <p className="text-xs font-medium">
        {mode === "override" ? "Override Priority Score" : "Flag Incorrect Score"}
      </p>
      {mode === "override" && (
        <div className="flex items-center gap-2">
          <label className="text-xs text-foreground-muted">New score:</label>
          <input
            type="number"
            min={0}
            max={100}
            value={newScore}
            onChange={(e) => setNewScore(Number(e.target.value))}
            className="w-16 rounded border border-border bg-background px-2 py-1 text-xs"
          />
        </div>
      )}
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={mode === "override" ? "Why are you changing this score?" : "What seems incorrect about this score?"}
        className="w-full rounded border border-border bg-background px-3 py-2 text-xs resize-none"
        rows={2}
      />
      <div className="flex items-center gap-2">
        <button
          onClick={submit}
          disabled={saving || !reason.trim()}
          className="rounded bg-primary px-3 py-1 text-xs font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? "Saving..." : mode === "override" ? "Apply Override" : "Submit Flag"}
        </button>
        <button
          onClick={() => { setMode("idle"); setReason(""); }}
          className="text-xs text-foreground-muted hover:underline"
        >
          Cancel
        </button>
      </div>
      {message && <p className="text-xs text-danger">{message}</p>}
    </div>
  );
}

/* ── Status Action Buttons ──────────────────────────────────────────── */
function StatusActions({ opportunityId, currentStatus }: { opportunityId: string; currentStatus: string }) {
  const [saving, setSaving] = useState(false);

  async function updateStatus(status: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId, action: "update_status", status }),
      });
      if (res.ok) {
        window.location.reload();
      }
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex gap-3 flex-wrap">
      {currentStatus !== "qualified" && (
        <button
          onClick={() => updateStatus("qualified")}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md bg-success px-4 py-2 text-sm font-medium text-white hover:bg-success/90 disabled:opacity-50"
        >
          <CheckCircle className="h-4 w-4" /> Qualify
        </button>
      )}
      {currentStatus !== "pursuing" && currentStatus !== "won" && (
        <button
          onClick={() => updateStatus("pursuing")}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          <Target className="h-4 w-4" /> Pursue
        </button>
      )}
      {currentStatus !== "under_review" && (
        <button
          onClick={() => updateStatus("under_review")}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-background-subtle disabled:opacity-50"
        >
          <AlertTriangle className="h-4 w-4" /> Review
        </button>
      )}
      {currentStatus !== "dismissed" && (
        <button
          onClick={() => updateStatus("dismissed")}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md border border-danger text-danger px-4 py-2 text-sm font-medium hover:bg-danger/5 disabled:opacity-50"
        >
          <XCircle className="h-4 w-4" /> Dismiss
        </button>
      )}
    </div>
  );
}

/* ── Client Status Selector ─────────────────────────────────────────── */
function ClientStatusSelector({ opportunityId, current }: { opportunityId: string; current: string }) {
  const [saving, setSaving] = useState(false);

  async function update(clientStatus: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId, action: "update_client_status", clientStatus }),
      });
      if (res.ok) window.location.reload();
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  }

  const options = ["existing_client", "prospect", "former_client", "unknown"];
  return (
    <select
      value={current}
      onChange={(e) => update(e.target.value)}
      disabled={saving}
      className="rounded border border-border bg-background px-2 py-1 text-xs capitalize disabled:opacity-50"
    >
      {options.map((o) => (
        <option key={o} value={o}>{o.replace("_", " ")}</option>
      ))}
    </select>
  );
}

/* ── Props ──────────────────────────────────────────────────────────── */
interface Props {
  opp: Opportunity | undefined;
  companyName: string;
  sourceArticle: NewsArticle | undefined;
}

/* ── Main detail component ──────────────────────────────────────────── */
export function OpportunityDetailClient({ opp, companyName, sourceArticle }: Props) {
  if (!opp) {
    return (
      <div className="max-w-[1280px] mx-auto py-12 text-center">
        <Lightbulb className="h-12 w-12 mx-auto text-foreground-muted/50" />
        <h2 className="mt-4 text-lg font-semibold">Opportunity not found</h2>
        <Link href="/opportunities" className="mt-2 text-sm text-primary hover:underline">
          Back to Opportunities
        </Link>
      </div>
    );
  }

  const scoreData: ScoreFactorsData | null =
    opp.scoreFactors && typeof opp.scoreFactors === "object" && "factors" in opp.scoreFactors
      ? (opp.scoreFactors as unknown as ScoreFactorsData)
      : null;

  const priorityConfig = PRIORITY_CONFIG[opp.priorityLevel ?? ""] ?? PRIORITY_CONFIG.D;
  const displayScore = opp.scoreOverride ?? opp.priorityScore ?? opp.opportunityScore;

  return (
    <div className="max-w-[1280px] mx-auto space-y-6">
      {/* Back link */}
      <Link href="/opportunities" className="inline-flex items-center gap-1 text-sm text-foreground-muted hover:text-primary">
        <ArrowLeft className="h-3.5 w-3.5" /> Opportunities
      </Link>

      {/* Priority banner */}
      <PriorityBanner level={opp.priorityLevel} />

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{opp.headline}</h1>
          <div className="flex items-center gap-3 mt-1.5 text-sm text-foreground-muted flex-wrap">
            <Link href={`/companies/${opp.companyId}`} className="hover:text-primary font-medium">
              {companyName}
            </Link>
            <span>·</span>
            <span>{opp.signalType}</span>
            <span>·</span>
            <span>Detected {formatDate(opp.detectedAt)}</span>
            {opp.transactionAmount != null && opp.transactionAmount > 0 && (
              <>
                <span>·</span>
                <span className="font-medium text-foreground">
                  {formatCurrency(opp.transactionAmount, opp.transactionCurrency ?? "EUR")}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <StatusBadge status={opp.confidence} />
          <StatusBadge status={opp.status} />
        </div>
      </div>

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column — main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI Hypothesis with CONFIRMED/HYPOTHESIS/UNKNOWN labels */}
          <SectionCard
            title="AI Hypothesis"
            content={opp.hypothesis}
            icon={<Lightbulb className="h-4 w-4 text-warning" />}
          />

          {/* Commercial Analysis */}
          <SectionCard
            title="Commercial Analysis"
            content={opp.commercialAnalysis}
            icon={<TrendingUp className="h-4 w-4 text-primary" />}
          />

          {/* Recommended Action */}
          <SectionCard
            title="Recommended Action"
            content={opp.recommendedAction}
            icon={<Target className="h-4 w-4 text-success" />}
          />

          {/* Event Description */}
          <SectionCard
            title="Event Description"
            content={opp.eventDescription}
            icon={<FileText className="h-4 w-4 text-info" />}
          />

          {/* 6-factor Scoring Breakdown */}
          {scoreData && (
            <div>
              <ScoringBreakdown
                data={scoreData}
                overrideScore={opp.scoreOverride}
                overrideReason={opp.scoreOverrideReason}
              />
              <ScoreOverrideForm
                opportunityId={opp.id}
                currentScore={displayScore}
              />
            </div>
          )}

          {/* If no scoreFactors, show simple score display */}
          {!scoreData && (
            <div className="rounded-lg border border-border p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-3">
                Opportunity Score
              </h3>
              <div className="flex items-center gap-3">
                <span className="text-3xl font-bold tabular-nums">{displayScore}</span>
                <span className="text-sm text-foreground-muted">/ 100</span>
              </div>
              <ScoreBar score={displayScore} />
              <p className="mt-3 text-xs text-foreground-muted italic">
                Score components not available for this opportunity.
              </p>
              <ScoreOverrideForm opportunityId={opp.id} currentScore={displayScore} />
            </div>
          )}

          {/* Legal Needs */}
          {(opp.legalNeeds ?? []).length > 0 && (
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-2">
                Potential Legal Needs
              </h3>
              <div className="flex flex-wrap gap-2">
                {(opp.legalNeeds ?? []).map((need) => (
                  <span key={need} className="rounded-md border border-primary/20 bg-primary-light px-3 py-1 text-xs font-medium text-primary">
                    {need}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Practice Areas */}
          {opp.practiceAreas.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-2">
                Relevant Practice Areas
              </h3>
              <div className="flex flex-wrap gap-2">
                {opp.practiceAreas.map((area) => (
                  <span key={area} className="rounded-md bg-primary-light px-3 py-1 text-xs font-medium text-primary">
                    {area}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Source Article */}
          {sourceArticle && (
            <div className="rounded-lg border border-border p-5 bg-background-subtle">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-2">Source Article</h3>
              <p className="text-sm font-medium">{sourceArticle.headline}</p>
              <div className="flex items-center gap-2 mt-1 text-xs text-foreground-muted">
                <span>{sourceArticle.source}</span>
                <span>·</span>
                <span>{formatDate(sourceArticle.publishedAt)}</span>
              </div>
              <p className="mt-2 text-sm text-foreground-muted">{sourceArticle.summary}</p>
              <a href={sourceArticle.sourceUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-2 text-xs text-primary hover:underline">
                Read full article <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {/* Direct source URL (from opportunity, not article) */}
          {opp.sourceUrl && !sourceArticle && (
            <div className="rounded-lg border border-border p-4 bg-background-subtle">
              <div className="flex items-center gap-2">
                <ExternalLink className="h-3.5 w-3.5 text-foreground-muted" />
                <span className="text-xs text-foreground-muted">Source:</span>
                <a href={opp.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">
                  {opp.sourceName ?? opp.sourceUrl}
                </a>
              </div>
            </div>
          )}

          {/* Disclaimer */}
          <p className="text-xs text-foreground-muted italic border-t border-border pt-4">
            This is an AI-generated analysis based on public news sources. It does not represent confirmed information,
            legal advice, or any firm&apos;s involvement. All scores are estimates — not objective certainty.
            Verify all information before acting.
          </p>

          {/* Action Buttons */}
          <StatusActions opportunityId={opp.id} currentStatus={opp.status} />
        </div>

        {/* Right sidebar */}
        <div className="space-y-6">
          {/* Score summary */}
          <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-3">
              Priority Score
            </h3>
            <div className="flex items-baseline gap-2">
              <span className={`text-4xl font-bold tabular-nums ${priorityConfig.text}`}>
                {displayScore}
              </span>
              <span className="text-sm text-foreground-muted">/ 100</span>
            </div>
            <ScoreBar score={displayScore} />
            {opp.scoreOverride != null && (
              <p className="mt-2 text-[10px] text-warning">✎ Manually overridden</p>
            )}
          </div>

          {/* Details */}
          <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-3">Details</h3>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-foreground-muted">Signal Type</dt>
                <dd className="font-medium">{opp.signalType}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-muted">Confidence</dt>
                <dd><ConfidenceBadge level={opp.confidence} /></dd>
              </div>
              {opp.transactionAmount != null && opp.transactionAmount > 0 && (
                <div>
                  <dt className="text-xs text-foreground-muted">Transaction Amount</dt>
                  <dd className="font-medium">{formatCurrency(opp.transactionAmount, opp.transactionCurrency ?? "EUR")}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-foreground-muted">BDGS Practice</dt>
                <dd className="font-medium">{opp.bdgsPractice ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-muted">Client Status</dt>
                <dd>
                  <ClientStatusSelector opportunityId={opp.id} current={opp.clientStatus ?? "unknown"} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-muted">Suggested Partner</dt>
                <dd className="font-medium">{opp.suggestedPartner ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-muted">Detected</dt>
                <dd className="font-medium">{formatDate(opp.detectedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground-muted">Status</dt>
                <dd><StatusBadge status={opp.status} /></dd>
              </div>
              {opp.scoringVersion && (
                <div>
                  <dt className="text-xs text-foreground-muted">Scoring Version</dt>
                  <dd className="text-xs">{opp.scoringVersion}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Existing Advisers */}
          {(opp.existingAdvisers ?? []).length > 0 && (
            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-2">
                Known Advisers
              </h3>
              <ul className="space-y-1">
                {(opp.existingAdvisers ?? []).map((a) => (
                  <li key={a} className="text-xs flex items-center gap-1.5">
                    <Building className="h-3 w-3 text-foreground-muted" />
                    {a}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[10px] text-foreground-muted italic">
                Extracted from public sources only
              </p>
            </div>
          )}

          {/* Competitors */}
          {(opp.competitors ?? []).length > 0 && (
            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-2">
                Potential Competitors
              </h3>
              <ul className="space-y-1">
                {(opp.competitors ?? []).map((c) => (
                  <li key={c} className="text-xs flex items-center gap-1.5">
                    <Shield className="h-3 w-3 text-foreground-muted" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Confidence Details */}
          {opp.confidenceDetails && typeof opp.confidenceDetails === "object" && (
            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground-muted mb-2">
                Confidence Details
              </h3>
              <dl className="space-y-2 text-xs">
                {Object.entries(opp.confidenceDetails).map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-foreground-muted capitalize">{key.replace(/_/g, " ")}</dt>
                    <dd className="font-medium">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
