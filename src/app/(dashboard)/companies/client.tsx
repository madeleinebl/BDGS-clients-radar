"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Upload, Download, Star, ChevronDown, ChevronUp, GraduationCap, Heart, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { FilterBar } from "@/components/shared/filter-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Company, CompanyContact } from "@/lib/supabase/queries";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

function ContactPill({
  contact,
}: {
  contact: CompanyContact;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="group">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5 text-left w-full"
      >
        <span className="text-xs font-medium text-foreground truncate">
          {contact.fullName}
        </span>
        <span className="text-[10px] text-foreground-muted shrink-0">
          {contact.role}
        </span>
        {(contact.education || contact.hobbies) && (
          expanded
            ? <ChevronUp className="h-3 w-3 text-foreground-muted shrink-0" />
            : <ChevronDown className="h-3 w-3 text-foreground-muted shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </button>
      {expanded && (
        <div className="mt-1 ml-0.5 space-y-0.5">
          {contact.education && (
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-muted">
              <GraduationCap className="h-3 w-3 shrink-0" />
              <span className="truncate">{contact.education}</span>
            </div>
          )}
          {contact.hobbies && (
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-muted">
              <Heart className="h-3 w-3 shrink-0" />
              <span className="truncate">{contact.hobbies}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function CompaniesClient({
  companies,
  contacts,
}: {
  companies: Company[];
  contacts: CompanyContact[];
}) {
  // Build a map: companyId → contacts[]
  const contactsByCompany = useMemo(() => {
    const map = new Map<string, CompanyContact[]>();
    for (const c of contacts) {
      const list = map.get(c.companyId) ?? [];
      list.push(c);
      map.set(c.companyId, list);
    }
    return map;
  }, [contacts]);

  const sectors = [...new Set(companies.map((c) => c.sector))].map((s) => ({
    value: s,
    label: s,
  }));
  const countries = [...new Set(companies.map((c) => c.country))].map((c) => ({
    value: c,
    label: c,
  }));
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [sortBy, setSortBy] = useState("name");

  const filtered = companies
    .filter((c) => {
      const q = search.toLowerCase();
      if (q) {
        // Search in company name AND contact names
        const nameMatch = c.name.toLowerCase().includes(q);
        const contactMatch = (contactsByCompany.get(c.id) ?? []).some(
          (ct) => ct.fullName.toLowerCase().includes(q)
        );
        if (!nameMatch && !contactMatch) return false;
      }
      if (sectorFilter && c.sector !== sectorFilter) return false;
      if (countryFilter && c.country !== countryFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "deals") return b.dealCount - a.dealCount;
      if (sortBy === "activity") return new Date(b.latestNewsDate).getTime() - new Date(a.latestNewsDate).getTime();
      return a.name.localeCompare(b.name);
    });

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <PageHeader
        title="Companies"
        description={`${companies.length} monitored companies · ${contacts.length} key contacts`}
        actions={
          <div className="flex gap-2">
            <button className="flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background-subtle transition-colors">
              <Upload className="h-3.5 w-3.5" /> Import CSV
            </button>
            <button className="flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background-subtle transition-colors">
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <button className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary/90 transition-colors">
              <Plus className="h-3.5 w-3.5" /> Add Company
            </button>
          </div>
        }
      />

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search companies or contacts..."
        filters={[
          {
            key: "sector",
            label: "All Sectors",
            options: sectors,
            value: sectorFilter,
            onChange: setSectorFilter,
          },
          {
            key: "country",
            label: "All Countries",
            options: countries,
            value: countryFilter,
            onChange: setCountryFilter,
          },
          {
            key: "sort",
            label: "Sort",
            options: [
              { value: "name", label: "Alphabetical" },
              { value: "deals", label: "By Deal Count" },
              { value: "activity", label: "By Latest Activity" },
            ],
            value: sortBy,
            onChange: setSortBy,
          },
        ]}
      />

      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-background-subtle text-xs font-semibold uppercase tracking-wider text-foreground-muted">
              <th className="px-4 py-3 text-left">Company</th>
              <th className="px-4 py-3 text-left">Sector</th>
              <th className="px-4 py-3 text-left min-w-[220px]">
                <div className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Key People
                </div>
              </th>
              <th className="px-4 py-3 text-center">Deals</th>
              <th className="px-4 py-3 text-left">Latest News</th>
              <th className="px-4 py-3 text-center">Priority</th>
              <th className="px-4 py-3 text-center w-10" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((company) => {
              const companyContacts = contactsByCompany.get(company.id) ?? [];
              return (
                <tr
                  key={company.id}
                  className="border-b border-border last:border-0 hover:bg-background-subtle transition-colors align-top"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/companies/${company.id}`}
                      className="font-medium text-foreground hover:text-primary"
                    >
                      {company.name}
                    </Link>
                    {company.ticker && (
                      <span className="ml-2 text-xs text-foreground-muted">
                        {company.ticker}
                      </span>
                    )}
                    <div className="text-[11px] text-foreground-muted mt-0.5">
                      {company.country}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-foreground-muted">
                    {company.sector}
                  </td>
                  <td className="px-4 py-3">
                    {companyContacts.length > 0 ? (
                      <div className="space-y-1.5">
                        {companyContacts.slice(0, 3).map((ct) => (
                          <ContactPill key={ct.id} contact={ct} />
                        ))}
                        {companyContacts.length > 3 && (
                          <span className="text-[10px] text-foreground-muted">
                            +{companyContacts.length - 3} autres
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-foreground-muted/50">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums font-medium">
                    {company.dealCount}
                  </td>
                  <td className="px-4 py-3 text-foreground-muted text-xs">
                    {formatDate(company.latestNewsDate)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <StatusBadge status={company.priority} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button className="p-1 hover:text-accent text-foreground-muted transition-colors">
                      <Star
                        className={cn(
                          "h-4 w-4",
                          company.watchlisted && "fill-accent text-accent"
                        )}
                      />
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-foreground-muted">
                  Aucune société trouvée
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
