import type { EnquiryContent, Package, Site } from "@/lib/content/schema";
import type { EnquiryConfig } from "./config";
import type { Mailer } from "./mailer";
import type { EnquiryInput } from "./schema";
import { isRateLimited, RATE_LIMIT_WINDOW_MS } from "./spam";
import type { LeadStore } from "./store";
import { renderInstantReply, renderOwnerAlert, type TemplateContext } from "./templates";

/** Everything the enquiry flows need; routes build the real one, tests pass fakes. */
export type EnquiryDeps = {
  store: LeadStore;
  mailer: Mailer;
  config: EnquiryConfig;
  content: EnquiryContent;
  site: Site;
  packages: Package[];
  siteUrl: string;
  now: () => Date;
};

export function templateContext(deps: EnquiryDeps, now: Date): TemplateContext {
  return {
    content: deps.content,
    site: deps.site,
    packages: deps.packages,
    siteUrl: deps.siteUrl,
    signingSecret: deps.config.signingSecret,
    now,
  };
}

const errorDetail = (e: unknown) => ({ error: e instanceof Error ? e.message : String(e) });

export type SubmitResult = { status: "ok"; leadId: string } | { status: "rate-limited" };

/**
 * PLAN §3 submit path: rate limit → store → instant reply → owner alert.
 * A failed reply never loses the lead: it is stored first, the failure is
 * logged as an event, and the owner is still alerted (and told to reply).
 */
export async function submitEnquiry(
  input: EnquiryInput,
  ipHash: string | null,
  deps: EnquiryDeps,
): Promise<SubmitResult> {
  const now = deps.now();
  if (ipHash) {
    const since = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
    if (isRateLimited(await deps.store.countByIpHashSince(ipHash, since))) {
      return { status: "rate-limited" };
    }
  }

  const lead = await deps.store.insert({
    createdAt: now,
    source: input.source,
    interest: input.interest,
    packageId: input.packageId ?? null,
    name: input.name,
    email: input.email,
    phone: input.phone ?? null,
    message: input.message ?? null,
    ipHash,
  });
  await deps.store.addEvent(lead.id, "submitted");

  const ctx = templateContext(deps, now);
  const reply = renderInstantReply(lead, ctx);
  let replySent = false;
  try {
    await deps.mailer.send({
      to: [lead.email],
      subject: reply.subject,
      text: reply.text,
      html: reply.html,
      replyTo: deps.config.replyTo,
      headers: reply.headers,
    });
    replySent = true;
    const sentAt = deps.now();
    await deps.store.markAutoReplied(lead.id, sentAt);
    await deps.store.addEvent(lead.id, "auto-reply-sent");
  } catch (e) {
    await deps.store.addEvent(lead.id, "auto-reply-failed", errorDetail(e));
  }

  const alert = renderOwnerAlert(lead, reply, replySent, ctx);
  try {
    await deps.mailer.send({
      to: [deps.config.ownerAlertTo],
      subject: alert.subject,
      text: alert.text,
      html: alert.html,
      // Hitting reply on the alert writes straight back to the enquirer.
      replyTo: lead.email,
    });
    await deps.store.addEvent(lead.id, "owner-alerted");
  } catch (e) {
    await deps.store.addEvent(lead.id, "owner-alert-failed", errorDetail(e));
  }

  return { status: "ok", leadId: lead.id };
}
