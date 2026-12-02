import { ENQUIRY_SOURCES, INTERESTS } from "@/lib/content/schema";
import { formatDuration, type WeeklyStats } from "./metrics";
import type { Lead } from "./store";
import { type Block, fill, render, type Rendered, type TemplateContext } from "./templates";
import { addDays, dublinMidnight } from "./time";

/*
 * Owner digest (daily 08:30) and weekly report (Mondays 08:30, owner + Leo).
 * PLAN §7. Pure renderers; the cron decides when and fetches the leads.
 */

/** "2026-12-01" → "Tue 1 Dec 2026" */
export function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export type DigestData = {
  newLeads: Lead[];
  open: Lead[];
  followedUp: Lead[];
  /** Still open after both follow-ups: worth a phone call. */
  needsCall: Lead[];
};

const inRange = (d: Date | null, from: Date, to: Date) => d !== null && d >= from && d < to;

/** `today` is the Dublin date the digest is for; it reports on yesterday. */
export function digestData(recent: Lead[], open: Lead[], today: string): DigestData {
  const from = dublinMidnight(addDays(today, -1));
  const to = dublinMidnight(today);
  return {
    newLeads: recent.filter((l) => inRange(l.createdAt, from, to)),
    open,
    followedUp: recent.filter((l) => inRange(l.followup1At, from, to) || inRange(l.followup2At, from, to)),
    needsCall: open.filter((l) => l.followup2At !== null),
  };
}

function leadLine(l: Lead, ctx: TemplateContext): string {
  const parts = [l.name, ctx.content.form.interests[l.interest], l.email, ...(l.phone ? [l.phone] : [])];
  return `· ${parts.join(" · ")}`;
}

/** Null when there is nothing new and nothing open: no empty emails. */
export function renderDigest(data: DigestData, today: string, ctx: TemplateContext): Rendered | null {
  if (data.newLeads.length === 0 && data.open.length === 0) return null;
  const c = ctx.content.emails.digest;
  const section = (heading: string, leads: Lead[]): Block => ({
    kind: "p",
    text: `${heading} (${leads.length})\n${leads.length ? leads.map((l) => leadLine(l, ctx)).join("\n") : c.none}`,
  });
  return render(fill(c.subject, { date: formatDay(today) }), [
    section(c.newHeading, data.newLeads),
    section(c.callHeading, data.needsCall),
    section(c.followedUpHeading, data.followedUp),
    section(c.openHeading, data.open),
  ]);
}

/** `weekEnding` is the last Dublin date inside the reported week. */
export function renderWeekly(stats: WeeklyStats, weekEnding: string, ctx: TemplateContext): Rendered {
  const c = ctx.content.emails.weekly;
  const interests = ctx.content.form.interests;
  return render(fill(c.subject, { date: formatDay(weekEnding) }), [
    {
      kind: "p",
      text: [
        `${c.totalLabel}: ${stats.total}`,
        `${c.medianLabel}: ${stats.medianReplySeconds === null ? c.noData : formatDuration(stats.medianReplySeconds)}`,
        `${c.bookedLabel}: ${stats.booked}`,
      ].join("\n"),
    },
    { kind: "p", text: [c.byInterestHeading, ...INTERESTS.map((i) => `· ${interests[i]}: ${stats.byInterest[i]}`)].join("\n") },
    {
      kind: "p",
      text: [c.bySourceHeading, ...ENQUIRY_SOURCES.map((s) => `· ${c.sources[s]}: ${stats.bySource[s]}`)].join("\n"),
    },
  ]);
}
