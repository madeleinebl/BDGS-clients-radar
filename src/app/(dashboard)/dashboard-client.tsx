"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Handshake,
  Newspaper,
  Lightbulb,
  TrendingUp,
  ArrowRight,
  BarChart3,
  Activity,
  Target,
} from "lucide-react";
import type { DashboardStats } from "@/lib/supabase/queries";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatCurrency } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  KPI Card — large number + label, full-width friendly               */
/* ------------------------------------------------------------------ */

function KpiCard({
  label,
  value,
  icon: Icon,
  accent,
  href,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  href?: string;
}) {
  const inner = (
    <div className="group flex items-center gap-3 rounded-xl border border-border bg-background px-5 py-4 transition-all hover:shadow-sm hover:border-primary/30">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: accent, opacity: 0.12 }}
      >
        <div style={{ color: accent }}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="min-w-0">
        <div
          className="text-2xl font-bold tabular-nums leading-tight"
          style={{ color: accent }}
        >
          {value}
        </div>
        <div className="text-xs text-foreground-muted mt-0.5">{label}</div>
      </div>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

/* ------------------------------------------------------------------ */
/*  Horizontal bar row (for breakdowns)                                */
/* ------------------------------------------------------------------ */

function HBar({
  items,
  color,
  total,
}: {
  items: { label: string; value: number }[];
  color: string;
  total: number;
}) {
  return (
    <div className="space-y-2.5">
      {items.map((d) => {
        const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
        return (
          <div key={d.label} className="flex items-center gap-3">
            <span className="w-32 text-xs text-foreground-muted truncate">
              {d.label}
            </span>
            <div className="flex-1 h-2 rounded-full bg-background-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(pct, 2)}%`,
                  backgroundColor: color,
                  opacity: 0.8,
                }}
              />
            </div>
            <span className="text-xs font-semibold tabular-nums text-foreground w-8 text-right">
              {d.value}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mini bar chart (pure CSS)                                          */
/* ------------------------------------------------------------------ */

function BarChartMini({
  data,
  color,
}: {
  data: { label: string; value: number }[];
  color: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-2" style={{ height: 100 }}>
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-[10px] font-semibold tabular-nums text-foreground-muted">
            {d.value > 0 ? d.value : ""}
          </span>
          <div
            className="w-full min-w-[20px] rounded-t-md transition-all"
            style={{
              height: `${Math.max((d.value / max) * 72, 2)}px`,
              backgroundColor: color,
              opacity: 0.8,
            }}
            title={`${d.label}: ${d.value}`}
          />
          <span className="text-[10px] text-foreground-muted truncate max-w-full">
            {d.label}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Company Card                                                       */
/* ------------------------------------------------------------------ */

function CompanyCard({
  name,
  sector,
  dealCount,
  priority,
  id,
}: {
  name: string;
  sector: string;
  dealCount: number;
  priority: string;
  id: string;
}) {
  const priorityColors: Record<string, string> = {
    high: "var(--danger)",
    medium: "var(--warning)",
    low: "var(--foreground-muted)",
  };
  return (
    <Link
      href={`/companies/${id}`}
      className="flex items-center gap-3 rounded-lg border border-border bg-background p-3 hover:border-primary/40 hover:shadow-sm transition-all"
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-full text-white text-xs font-bold shrink-0"
        style={{ backgroundColor: "var(--primary)" }}
      >
        {name.charAt(0)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-foreground truncate">
          {name}
        </div>
        <div className="text-[11px] text-foreground-muted truncate">
          {sector}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] text-foreground-muted tabular-nums">
          {dealCount}
        </span>
        <span
          className="h-2 w-2 rounded-full"
          style={{
            backgroundColor:
              priorityColors[priority] ?? "var(--foreground-muted)",
          }}
          title={`Priorité: ${priority}`}
        />
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Section wrapper                                                    */
/* ------------------------------------------------------------------ */

function Section({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-border bg-background p-5 ${className}`}
    >
      {children}
    </section>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  href,
  linkLabel,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-foreground-muted" />
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>
      {href && (
        <Link
          href={href}
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          {linkLabel ?? "Voir tout"} <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Dashboard Component                                           */
/* ------------------------------------------------------------------ */

type WatchTab = "most_deals" | "high_priority" | "recent_news";

export function DashboardClient({ stats }: { stats: DashboardStats }) {
  const [watchTab, setWatchTab] = useState<WatchTab>("most_deals");

  const companyNameMap = useMemo(
    () => new Map(stats.companies.map((c) => [c.id, c.name])),
    [stats.companies],
  );
  const getCompanyName = (id: string) => companyNameMap.get(id) ?? "—";

  // ── Deal type breakdown ──
  const dealsByType = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of stats.allDeals) {
      counts.set(d.dealType, (counts.get(d.dealType) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value }));
  }, [stats.allDeals]);

  // ── Deals by month (last 6 months) ──
  const dealsByMonth = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("fr-FR", { month: "short" });
      months.push({ key, label });
    }
    const counts = new Map<string, number>();
    for (const deal of stats.allDeals) {
      const m = deal.announcementDate?.slice(0, 7);
      if (m) counts.set(m, (counts.get(m) ?? 0) + 1);
    }
    return months.map((m) => ({ label: m.label, value: counts.get(m.key) ?? 0 }));
  }, [stats.allDeals]);

  // ── Sector breakdown ──
  const sectorBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of stats.companies) {
      if (c.monitoringStatus === "active") {
        counts.set(c.sector, (counts.get(c.sector) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));
  }, [stats.companies]);

  // ── Deal status breakdown ──
  const dealStatusData = useMemo(() => {
    const counts = {
      announced: 0,
      in_progress: 0,
      closed: 0,
      rumoured: 0,
      cancelled: 0,
    };
    for (const d of stats.allDeals) {
      if (d.status in counts) counts[d.status as keyof typeof counts]++;
    }
    return counts;
  }, [stats.allDeals]);

  // ── Companies to Watch ──
  const companiesForTab = useMemo(() => {
    const active = stats.companies.filter(
      (c) => c.monitoringStatus === "active",
    );
    switch (watchTab) {
      case "most_deals":
        return [...active]
          .sort((a, b) => b.dealCount - a.dealCount)
          .slice(0, 5);
      case "high_priority":
        return active
          .filter((c) => c.priority === "high")
          .sort((a, b) => b.dealCount - a.dealCount)
          .slice(0, 5);
      case "recent_news":
        return [...active]
          .sort(
            (a, b) =>
              (b.latestNewsDate ?? "").localeCompare(a.latestNewsDate ?? ""),
          )
          .slice(0, 5);
    }
  }, [stats.companies, watchTab]);

  // ── Format large deal value ──
  function fmtLargeValue(val: number): string {
    if (val >= 1_000) return `€${(val / 1_000).toFixed(1)}Md`;
    return `€${val.toFixed(0)}M`;
  }

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* ── Header ── */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Client Radar</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          {stats.totalCompanies} sociétés monitorées · {stats.totalDeals} deals
          · {stats.totalOpportunities} opportunités
        </p>
      </div>

      {/* ── KPI row: 2 cols on mobile, 4 cols on desktop ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Sociétés actives"
          value={stats.activeCompanies}
          icon={Building2}
          accent="var(--primary)"
          href="/companies"
        />
        <KpiCard
          label="Deals en cours"
          value={stats.activeDeals}
          icon={Handshake}
          accent="var(--info)"
          href="/deals"
        />
        <KpiCard
          label="Opportunités"
          value={stats.totalOpportunities}
          icon={Lightbulb}
          accent="var(--warning)"
          href="/opportunities"
        />
        <KpiCard
          label="Volume total"
          value={
            stats.totalDealValue > 0
              ? fmtLargeValue(stats.totalDealValue)
              : "—"
          }
          icon={TrendingUp}
          accent="var(--accent)"
        />
      </div>

      {/* ── Secondary stats (smaller, inline) ── */}
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-foreground-muted px-1">
        <span>
          <strong className="text-foreground tabular-nums">
            {stats.totalDeals}
          </strong>{" "}
          deals totaux
        </span>
        <span>
          <strong className="text-foreground tabular-nums">
            {stats.closedDeals}
          </strong>{" "}
          clôturés
        </span>
        <span>
          <strong className="text-foreground tabular-nums">
            {stats.totalArticles}
          </strong>{" "}
          articles
        </span>
        {stats.largestDeal && (
          <span>
            Plus gros deal :{" "}
            <strong className="text-foreground">
              {formatCurrency(
                stats.largestDeal.amount,
                stats.largestDeal.currency,
              )}
            </strong>
          </span>
        )}
      </div>

      {/* ── Main 2-column grid ── */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* LEFT — 3/5 width */}
        <div className="space-y-6 lg:col-span-3">
          {/* Activity chart */}
          <Section>
            <SectionHeader icon={Activity} title="Activité — 6 derniers mois" />
            <BarChartMini data={dealsByMonth} color="var(--primary)" />
          </Section>

          {/* Two breakdown panels */}
          <div className="grid gap-6 sm:grid-cols-2">
            <Section>
              <SectionHeader icon={BarChart3} title="Deals par type" />
              <HBar
                items={dealsByType.slice(0, 7)}
                color="var(--primary)"
                total={stats.totalDeals}
              />
              {dealsByType.length === 0 && (
                <p className="text-xs text-foreground-muted">Aucun deal</p>
              )}
            </Section>

            <Section>
              <SectionHeader icon={TrendingUp} title="Statuts des deals" />
              <div className="space-y-3">
                {(
                  [
                    {
                      key: "announced",
                      label: "Annoncés",
                      color: "var(--info)",
                    },
                    {
                      key: "in_progress",
                      label: "En cours",
                      color: "var(--warning)",
                    },
                    {
                      key: "closed",
                      label: "Clôturés",
                      color: "var(--success)",
                    },
                    {
                      key: "rumoured",
                      label: "Rumeurs",
                      color: "var(--foreground-muted)",
                    },
                    {
                      key: "cancelled",
                      label: "Annulés",
                      color: "var(--danger)",
                    },
                  ] as const
                ).map((s) => {
                  const val = dealStatusData[s.key];
                  const pct =
                    stats.totalDeals > 0
                      ? Math.round((val / stats.totalDeals) * 100)
                      : 0;
                  return (
                    <div key={s.key} className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="flex-1 text-xs text-foreground-muted">
                        {s.label}
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-foreground">
                        {val}
                      </span>
                      <span className="text-[10px] tabular-nums text-foreground-muted w-8 text-right">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </Section>
          </div>

          {/* Recent deals table */}
          <Section className="!p-0 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Handshake className="h-4 w-4 text-foreground-muted" />
                <h2 className="text-sm font-semibold text-foreground">
                  Dernières transactions
                </h2>
              </div>
              <Link
                href="/deals"
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Voir tout <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-background-subtle text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
                    <th className="px-5 py-2.5 text-left">Deal</th>
                    <th className="px-4 py-2.5 text-left">Type</th>
                    <th className="px-4 py-2.5 text-right">Montant</th>
                    <th className="px-4 py-2.5 text-left">Statut</th>
                    <th className="px-5 py-2.5 text-left">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentDeals.map((deal) => (
                    <tr
                      key={deal.id}
                      className="border-b border-border last:border-0 hover:bg-background-subtle transition-colors"
                    >
                      <td className="px-5 py-3">
                        <Link
                          href={`/deals/${deal.id}`}
                          className="font-medium text-foreground hover:text-primary line-clamp-1"
                        >
                          {deal.name}
                        </Link>
                        <div className="text-[11px] text-foreground-muted">
                          {getCompanyName(deal.companyId)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-background-muted px-2 py-0.5 text-[11px] text-foreground-muted">
                          {deal.dealType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-foreground">
                        {deal.amount
                          ? formatCurrency(deal.amount, deal.currency)
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={deal.status} />
                      </td>
                      <td className="px-5 py-3 text-xs text-foreground-muted tabular-nums whitespace-nowrap">
                        {deal.announcementDate
                          ? new Date(
                              deal.announcementDate,
                            ).toLocaleDateString("fr-FR", {
                              day: "numeric",
                              month: "short",
                            })
                          : "—"}
                      </td>
                    </tr>
                  ))}
                  {stats.recentDeals.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-sm text-foreground-muted"
                      >
                        Aucune transaction récente
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        {/* RIGHT — 2/5 width */}
        <div className="space-y-6 lg:col-span-2">
          {/* Companies to Watch */}
          <Section>
            <SectionHeader
              icon={Building2}
              title="Sociétés à suivre"
              href="/companies"
              linkLabel="Toutes"
            />
            {/* Tabs */}
            <div className="flex border-b border-border mb-4 -mx-1">
              {(
                [
                  { key: "most_deals", label: "Top deals" },
                  { key: "high_priority", label: "Priorité" },
                  { key: "recent_news", label: "News" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setWatchTab(tab.key)}
                  className={`px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
                    watchTab === tab.key
                      ? "border-primary text-primary"
                      : "border-transparent text-foreground-muted hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {companiesForTab.map((c) => (
                <CompanyCard
                  key={c.id}
                  id={c.id}
                  name={c.name}
                  sector={c.sector}
                  dealCount={c.dealCount}
                  priority={c.priority}
                />
              ))}
              {companiesForTab.length === 0 && (
                <p className="text-xs text-foreground-muted py-4 text-center">
                  Aucune société dans cette catégorie
                </p>
              )}
            </div>
          </Section>

          {/* Top Sectors */}
          <Section>
            <SectionHeader icon={Target} title="Top secteurs" />
            <div className="space-y-2.5">
              {sectorBreakdown.map((s, i) => {
                const max = sectorBreakdown[0]?.value ?? 1;
                const pct = Math.round((s.value / max) * 100);
                return (
                  <div key={s.label} className="flex items-center gap-2">
                    <span className="text-xs text-foreground-muted w-5 text-right tabular-nums">
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-foreground truncate">
                        {s.label}
                      </div>
                      <div className="mt-0.5 h-1.5 rounded-full bg-background-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: "var(--accent)",
                          }}
                        />
                      </div>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-foreground w-6 text-right">
                      {s.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </Section>

          {/* Recent articles */}
          <Section>
            <SectionHeader
              icon={Newspaper}
              title="Dernières actualités"
              href="/news"
            />
            <div className="space-y-3">
              {stats.recentArticles.slice(0, 5).map((article) => (
                <div key={article.id} className="group">
                  <a
                    href={article.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-foreground group-hover:text-primary line-clamp-2 transition-colors"
                  >
                    {article.headline}
                  </a>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px] text-foreground-muted">
                    <span>{article.source}</span>
                    <span>·</span>
                    <span>
                      {new Date(article.publishedAt).toLocaleDateString(
                        "fr-FR",
                        { day: "numeric", month: "short" },
                      )}
                    </span>
                    <span className="rounded-md bg-background-muted px-1.5 py-0.5">
                      {article.category}
                    </span>
                  </div>
                </div>
              ))}
              {stats.recentArticles.length === 0 && (
                <p className="text-xs text-foreground-muted">
                  Aucun article récent
                </p>
              )}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
