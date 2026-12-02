import { ENQUIRY_SOURCES, type EnquirySource, INTERESTS, type Interest } from "@/lib/content/schema";
import type { Lead } from "./store";

/*
 * Case-study numbers for the weekly report (PLAN §1, §7). Pure: pass the
 * leads and the window, get counts back.
 */
export type WeeklyStats = {
  total: number;
  /** Median seconds from submission to instant reply; null when no replies went out. */
  medianReplySeconds: number | null;
  /** Leads marked booked during the window, whenever they enquired. */
  booked: number;
  byInterest: Record<Interest, number>;
  bySource: Record<EnquirySource, number>;
};

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const inWindow = (d: Date | null, from: Date, to: Date) => d !== null && d >= from && d < to;

/** `leads` may include older ones (for bookings); counts use [from, to). */
export function weeklyStats(leads: Lead[], from: Date, to: Date): WeeklyStats {
  const created = leads.filter((l) => inWindow(l.createdAt, from, to));
  const byInterest = Object.fromEntries(INTERESTS.map((i) => [i, 0])) as Record<Interest, number>;
  const bySource = Object.fromEntries(ENQUIRY_SOURCES.map((s) => [s, 0])) as Record<EnquirySource, number>;
  for (const l of created) {
    byInterest[l.interest] += 1;
    bySource[l.source] += 1;
  }
  const replySeconds = created.flatMap((l) =>
    l.autoReplyAt ? [(l.autoReplyAt.getTime() - l.createdAt.getTime()) / 1000] : [],
  );
  return {
    total: created.length,
    medianReplySeconds: median(replySeconds),
    booked: leads.filter((l) => l.status === "booked" && inWindow(l.closedAt, from, to)).length,
    byInterest,
    bySource,
  };
}

/** 42 → "42s", 185 → "3m 5s", 7800 → "2h 10m". */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}
