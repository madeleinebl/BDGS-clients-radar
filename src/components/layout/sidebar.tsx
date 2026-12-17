"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

import {
  LayoutDashboard,
  Newspaper,
  Building2,
  Handshake,
  Lightbulb,
  Star,
  FileText,
  BookOpen,
  Settings,
  ChevronLeft,
  ChevronRight,
  Activity,
} from "lucide-react";

const navGroups = [
  {
    label: "INTELLIGENCE",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/news", label: "Market News", icon: Newspaper },
      { href: "/companies", label: "Companies", icon: Building2 },
    ],
  },
  {
    label: "TRANSACTIONS",
    items: [
      { href: "/deals", label: "Deals & Financing", icon: Handshake },
      { href: "/opportunities", label: "Opportunities", icon: Lightbulb },
    ],
  },
  {
    label: "MONITORING",
    items: [
      { href: "/watchlist", label: "Watchlist", icon: Star },
      { href: "/briefings", label: "Briefings", icon: FileText },
    ],
  },
  {
    label: "RESOURCES",
    items: [
      { href: "/lma", label: "LMA Library", icon: BookOpen },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "relative z-30 flex h-screen shrink-0 flex-col border-r border-[#263750] bg-[#14243d] text-white transition-all duration-200",
        collapsed ? "w-[68px]" : "w-[248px]"
      )}
    >
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#b89a62]/50 bg-[#b89a62]/10">
            <span className="text-sm font-bold tracking-tight text-[#d3bd91]">
              B
            </span>
          </div>

          {!collapsed && (
            <div className="leading-tight">
              <div className="text-[13px] font-semibold tracking-wide text-white">
                BDGS
              </div>
              <div className="mt-0.5 text-[10px] tracking-[0.16em] text-slate-400">
                CLIENT RADAR
              </div>
            </div>
          )}
        </Link>
      </div>

      {/* Workspace */}
      {!collapsed && (
        <div className="mx-3 mt-5 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-[#b89a62]" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Finance practice
            </span>
          </div>
          <div className="mt-1 text-xs font-medium text-white">
            Business Intelligence
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-6">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="mb-2 px-3 text-[9px] font-semibold tracking-[0.16em] text-slate-500">
                {group.label}
              </div>
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex h-10 items-center gap-3 rounded-md px-3 text-[12px] transition-all",
                      isActive
                        ? "bg-white/10 font-semibold text-white"
                        : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                    )}
                  >
                    {isActive && (
                      <span className="absolute bottom-2 left-0 top-2 w-[2px] rounded-r bg-[#c4a873]" />
                    )}

                    <Icon
                      className={cn(
                        "h-[17px] w-[17px] shrink-0",
                        isActive
                          ? "text-[#d3bd91]"
                          : "text-slate-500 group-hover:text-slate-300"
                      )}
                      strokeWidth={1.7}
                    />

                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 p-3">
        {!collapsed && (
          <div className="mb-3 px-2">
            <div className="text-[10px] text-slate-500">
              BDGS ASSOCIÉS
            </div>
            <div className="mt-1 text-[10px] text-slate-600">
              Internal intelligence platform
            </div>
          </div>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex h-9 w-full items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-white"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <div className="flex items-center gap-2 text-[11px]">
              <ChevronLeft className="h-4 w-4" />
              <span>Collapse menu</span>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
}
