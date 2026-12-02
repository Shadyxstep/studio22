import { isSalesInterest } from "./interest";
import type { Lead } from "./store";
import { dublinMinutes, dublinParts } from "./time";

/*
 * When follow-ups, the digest and the weekly report are due (PLAN §3, §7).
 * Pure: the cron route passes `now`, these decide. Every clock here is
 * Europe/Dublin wall time, so summer/winter changes need no special cases.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
export const FOLLOWUP1_AFTER_MS = 2 * DAY_MS;
export const FOLLOWUP2_AFTER_MS = 5 * DAY_MS;
/** Never send the two follow-ups closer together than this (e.g. after an outage). */
export const MIN_FOLLOWUP_GAP_MS = DAY_MS;
/** Follow-ups go out 09:00–19:00 Dublin, any day of the week. */
export const BUSINESS_START_MIN = 9 * 60;
export const BUSINESS_END_MIN = 19 * 60;
/** Digest daily and report on Mondays, from 08:30 Dublin. */
export const REPORT_AT_MIN = 8 * 60 + 30;
export const RETENTION_MS = 365 * DAY_MS;

export type DueAction = "followup1" | "followup2";

export function inBusinessHours(now: Date): boolean {
  const m = dublinMinutes(now);
  return m >= BUSINESS_START_MIN && m < BUSINESS_END_MIN;
}

/**
 * The follow-up due for this lead right now, if any. Nothing for leads that
 * are closed (booked, not interested, paused, unsubscribed), nothing outside
 * business hours, and nothing when no options were ever sent: either the
 * instant reply failed or the enquiry was "Something else". In both cases
 * the owner replies personally, so "did you see our options?" would make no
 * sense.
 */
export function dueActions(lead: Lead, now: Date): DueAction[] {
  if (lead.status !== "open" || lead.autoReplyAt === null || !isSalesInterest(lead.interest)) return [];
  if (!inBusinessHours(now)) return [];
  const age = now.getTime() - lead.createdAt.getTime();
  if (lead.followup1At === null) return age >= FOLLOWUP1_AFTER_MS ? ["followup1"] : [];
  if (
    lead.followup2At === null &&
    age >= FOLLOWUP2_AFTER_MS &&
    now.getTime() - lead.followup1At.getTime() >= MIN_FOLLOWUP_GAP_MS
  ) {
    return ["followup2"];
  }
  return [];
}

/** Once-only job key for today's digest, or null before 08:30 Dublin. */
export function digestKey(now: Date): string | null {
  return dublinMinutes(now) >= REPORT_AT_MIN ? `digest:${dublinParts(now).date}` : null;
}

/** Once-only job key for this week's report, or null unless Monday from 08:30 Dublin. */
export function weeklyKey(now: Date): string | null {
  const p = dublinParts(now);
  return p.weekday === 1 && p.hour * 60 + p.minute >= REPORT_AT_MIN ? `weekly:${p.date}` : null;
}
