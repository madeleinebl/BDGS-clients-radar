import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Format a deal amount for display.
 * All amounts in the system are stored in MILLIONS (e.g. 500 = €500M).
 */
export function formatCurrency(amountInMillions: number, currency: string = "EUR"): string {
  const symbol = currency === "EUR" ? "€" : currency === "USD" ? "$" : currency === "GBP" ? "£" : `${currency} `;
  if (amountInMillions >= 1_000) {
    const bn = amountInMillions / 1_000;
    return `${symbol}${bn % 1 === 0 ? bn.toFixed(0) : bn.toFixed(1)}Md`;
  }
  if (amountInMillions >= 1) {
    return `${symbol}${amountInMillions % 1 === 0 ? amountInMillions.toFixed(0) : amountInMillions.toFixed(1)}M`;
  }
  if (amountInMillions > 0) {
    return `${symbol}${(amountInMillions * 1_000).toFixed(0)}K`;
  }
  return `${symbol}0`;
}

export function getRelevanceColor(score: number): string {
  if (score >= 75) return "text-success bg-success/10 border-success/20";
  if (score >= 50) return "text-warning bg-warning/10 border-warning/20";
  return "text-foreground-muted bg-background-muted border-border";
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    closed: "text-success bg-success/10",
    active: "text-success bg-success/10",
    announced: "text-info bg-info/10",
    in_progress: "text-warning bg-warning/10",
    rumoured: "text-foreground-muted bg-background-muted",
    cancelled: "text-danger bg-danger/10",
    new: "text-info bg-info/10",
    under_review: "text-warning bg-warning/10",
    qualified: "text-success bg-success/10",
    dismissed: "text-foreground-muted bg-background-muted",
    high: "text-danger bg-danger/10",
    medium: "text-warning bg-warning/10",
    low: "text-foreground-muted bg-background-muted",
  };
  return colors[status] || "text-foreground-muted bg-background-muted";
}

export function getPriorityLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: "HIGH", color: "text-danger bg-danger/10" };
  if (score >= 60) return { label: "MEDIUM", color: "text-warning bg-warning/10" };
  if (score >= 40) return { label: "LOW", color: "text-info bg-info/10" };
  return { label: "INFO", color: "text-foreground-muted bg-background-muted" };
}
