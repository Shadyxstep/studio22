import { weeklyStats } from "./metrics";
import { digestData, renderDigest, renderWeekly } from "./report";
import { digestKey, dueActions, RETENTION_MS, weeklyKey } from "./schedule";
import { type EnquiryDeps, templateContext } from "./service";
import { renderFollowup } from "./templates";
import { addDays, dublinDate, dublinMidnight } from "./time";

/*
 * One cron tick (PLAN §3): follow-ups, digest, weekly report, purge.
 * Idempotent: follow-ups are claimed per lead and step, digest and report
 * per day/week key, all atomically in the store, so a re-run (or two
 * overlapping runs) sends nothing twice. A claimed send that then fails is
 * logged and not retried, so a flaky provider can never cause duplicates.
 */
export type CronSummary = {
  followups: { sent: number; failed: number };
  digest: "sent" | "empty" | "failed" | "not-due";
  weekly: "sent" | "failed" | "not-due";
  purged: number;
};

/** Covers yesterday's follow-ups even for leads that enquired weeks ago. */
const LOOKBACK_DAYS = 60;

export async function runCron(deps: EnquiryDeps): Promise<CronSummary> {
  const now = deps.now();
  const ctx = templateContext(deps, now);
  const { store, mailer, config } = deps;
  const summary: CronSummary = {
    followups: { sent: 0, failed: 0 },
    digest: "not-due",
    weekly: "not-due",
    purged: 0,
  };

  for (const lead of await store.listOpen()) {
    for (const action of dueActions(lead, now)) {
      const step = action === "followup1" ? 1 : 2;
      if (!(await store.claimFollowup(lead.id, step, now))) continue;
      const email = renderFollowup(lead, step, ctx);
      try {
        await mailer.send({ to: [lead.email], ...email, replyTo: config.replyTo });
        await store.addEvent(lead.id, `${action}-sent`);
        summary.followups.sent += 1;
      } catch (e) {
        await store.addEvent(lead.id, `${action}-failed`, { error: e instanceof Error ? e.message : String(e) });
        summary.followups.failed += 1;
      }
    }
  }

  const today = dublinDate(now);
  const digestJob = digestKey(now);
  const weeklyJob = weeklyKey(now);
  const needsData = (digestJob || weeklyJob) !== null;
  const recent = needsData ? await store.listCreatedSince(dublinMidnight(addDays(today, -LOOKBACK_DAYS))) : [];

  if (digestJob && (await store.claimJob(digestJob, now))) {
    const digest = renderDigest(digestData(recent, await store.listOpen(), today), today, ctx);
    if (!digest) summary.digest = "empty";
    else {
      try {
        await mailer.send({ to: [config.ownerAlertTo], ...digest });
        summary.digest = "sent";
      } catch (e) {
        console.error("enquiry digest failed", e);
        summary.digest = "failed";
      }
    }
  }

  if (weeklyJob && (await store.claimJob(weeklyJob, now))) {
    const stats = weeklyStats(recent, dublinMidnight(addDays(today, -7)), dublinMidnight(today));
    try {
      await mailer.send({ to: [config.ownerAlertTo, config.reportCc], ...renderWeekly(stats, addDays(today, -1), ctx) });
      summary.weekly = "sent";
    } catch (e) {
      console.error("enquiry weekly report failed", e);
      summary.weekly = "failed";
    }
  }

  summary.purged = await store.purgeCreatedBefore(new Date(now.getTime() - RETENTION_MS));
  return summary;
}
