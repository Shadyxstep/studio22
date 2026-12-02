import type { EnquiryAction, EnquiryContent } from "@/lib/content/schema";
import type { EnquiryDeps } from "./service";
import type { Lead, LeadStatus } from "./store";
import { fill, firstName } from "./templates";
import { verifyToken } from "./tokens";

/*
 * Signed action links (PLAN §5). GET only looks (peekAction → confirm page);
 * POST applies (applyAction → result page). Mail scanners open every link in
 * an email, so a GET that changed state would mark leads booked or
 * unsubscribed with nobody clicking.
 */
const TARGET: Record<EnquiryAction, LeadStatus> = {
  booked: "booked",
  "not-interested": "not-interested",
  pause: "paused",
  unsubscribe: "unsubscribed",
};

export type ActionLookup = { ok: true; action: EnquiryAction; lead: Lead } | { ok: false };

async function lookup(token: string | null, deps: EnquiryDeps): Promise<ActionLookup> {
  if (!token) return { ok: false };
  const payload = verifyToken(token, deps.config.signingSecret, deps.now());
  if (!payload) return { ok: false };
  const lead = await deps.store.get(payload.id);
  return lead ? { ok: true, action: payload.action, lead } : { ok: false };
}

export const peekAction = lookup;

/**
 * Applies the action. Idempotent: repeating it changes nothing and logs
 * nothing. An unsubscribe on a lead the owner already closed (booked or not
 * interested) keeps that outcome; no more emails go to closed leads anyway.
 */
export async function applyAction(token: string | null, deps: EnquiryDeps): Promise<ActionLookup> {
  const found = await lookup(token, deps);
  if (!found.ok) return found;
  const { action, lead } = found;
  const target = TARGET[action];
  const keepClosed = action === "unsubscribe" && (lead.status === "booked" || lead.status === "not-interested");
  if (lead.status !== target && !keepClosed) {
    await deps.store.setStatus(lead.id, target, deps.now());
    await deps.store.addEvent(lead.id, `status:${target}`, { from: lead.status, via: action });
  }
  return found;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Minimal standalone page in the site's ink/bone/sage tokens. */
function page(title: string, heading: string, body: string, form?: { action: string; button: string }): string {
  const formHtml = form
    ? `<form method="post" action="${escapeHtml(form.action)}"><button type="submit">${escapeHtml(form.button)}</button></form>`
    : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1a1816;color:#eceae6;font:16px/1.5 Helvetica,Arial,sans-serif;padding:24px;box-sizing:border-box}
main{max-width:440px}h1{font-weight:400;font-size:28px;line-height:1.2;margin:0 0 12px}p{color:#8e8a82;margin:0 0 24px}
button{font:inherit;cursor:pointer;border:1px solid #b2ac88;background:#b2ac88;color:#1a1816;border-radius:999px;padding:12px 28px}
button:focus-visible{outline:2px solid #eceae6;outline-offset:2px}
</style></head>
<body><main><h1>${escapeHtml(heading)}</h1>${body ? `<p>${escapeHtml(body)}</p>` : ""}${formHtml}</main></body></html>`;
}

const html = (markup: string, status = 200) =>
  new Response(markup, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

export function invalidPage(content: EnquiryContent, siteName: string): Response {
  const { heading, body } = content.actions.invalid;
  return html(page(siteName, heading, body), 400);
}

export function confirmPage(found: Extract<ActionLookup, { ok: true }>, selfUrl: string, content: EnquiryContent, siteName: string): Response {
  const copy = content.actions[found.action];
  const heading = fill(copy.confirm, { name: firstName(found.lead.name) });
  return html(page(siteName, heading, "", { action: selfUrl, button: copy.button }));
}

export function donePage(found: Extract<ActionLookup, { ok: true }>, content: EnquiryContent, siteName: string): Response {
  const copy = content.actions[found.action];
  return html(page(siteName, fill(copy.done, { name: firstName(found.lead.name) }), ""));
}
