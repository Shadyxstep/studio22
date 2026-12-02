import type { EnquiryAction, EnquiryContent, Package, Site } from "@/lib/content/schema";
import { formatPrice } from "@/lib/format";
import { isSalesInterest } from "./interest";
import type { Lead } from "./store";
import { signToken } from "./tokens";

/*
 * Email templates (PLAN §5, §7). Pure: every word comes from
 * content/enquiry.json, prices via formatPrice, links from site.json and the
 * package catalog. Each email is built once as blocks, then rendered to
 * both plain text and HTML so the two never drift apart.
 */
export type TemplateContext = {
  content: EnquiryContent;
  site: Site;
  packages: Package[];
  /** Absolute site origin for action links, e.g. https://studio-22.ie */
  siteUrl: string;
  signingSecret: string;
  now: Date;
};

export type Rendered = {
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
};

export type Block =
  | { kind: "p"; text: string }
  | { kind: "link"; text: string; href: string; label?: string }
  | { kind: "small"; text: string; href?: string };

export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => vars[key] ?? m);
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const multiline = (s: string) => escapeHtml(s).replace(/\n/g, "<br>");

function renderText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      if (b.kind === "p") return b.text;
      if (b.kind === "link") return `${b.text}\n${b.href}`;
      return b.href ? `${b.text}\n${b.href}` : b.text;
    })
    .join("\n\n");
}

function renderHtml(blocks: Block[]): string {
  const body = blocks
    .map((b) => {
      if (b.kind === "p") return `<p>${multiline(b.text)}</p>`;
      if (b.kind === "link") {
        const label = escapeHtml(b.label ?? b.href);
        return `<p>${multiline(b.text)}<br><a href="${escapeHtml(b.href)}">${label}</a></p>`;
      }
      const link = b.href ? ` <a href="${escapeHtml(b.href)}">${escapeHtml(b.href)}</a>` : "";
      return `<p style="font-size:12px;color:#6b675f">${multiline(b.text)}${link}</p>`;
    })
    .join("\n");
  return `<!doctype html><html><body style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a1816;max-width:560px">\n${body}\n</body></html>`;
}

export function render(subject: string, blocks: Block[], headers?: Record<string, string>): Rendered {
  return { subject, text: renderText(blocks), html: renderHtml(blocks), ...(headers ? { headers } : {}) };
}

export function actionUrl(ctx: TemplateContext, leadId: string, action: EnquiryAction): string {
  const token = signToken(leadId, action, ctx.signingSecret, ctx.now);
  return `${ctx.siteUrl}/api/enquiry/action?t=${encodeURIComponent(token)}`;
}

/** Packages recommended for this lead's interest, in content order. */
export function replyPackages(lead: Pick<Lead, "interest">, ctx: TemplateContext): Package[] {
  const ids = ctx.content.emails.replies[lead.interest].packageIds;
  return ids.flatMap((id) => ctx.packages.filter((p) => p.id === id));
}

export const packageLine = (pkg: Package) => `${pkg.name} (${formatPrice(pkg)})`;

/** Footer every visitor email carries (PLAN §7): unsubscribe link + address. */
function visitorFooter(lead: Lead, ctx: TemplateContext): { blocks: Block[]; headers: Record<string, string> } {
  const url = actionUrl(ctx, lead.id, "unsubscribe");
  return {
    blocks: [
      { kind: "small", text: ctx.content.emails.common.unsubscribeLine, href: url },
      { kind: "small", text: `${ctx.site.name}, ${ctx.site.contact.address}` },
    ],
    // RFC 8058 one-click unsubscribe: mail apps POST to the same URL.
    headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/** The instant reply, plus `quote`: its text without the footer, for the owner alert. */
export type InstantReply = Rendered & { quote: string };

export function renderInstantReply(lead: Lead, ctx: TemplateContext): InstantReply {
  const { common, replies } = ctx.content.emails;
  const reply = replies[lead.interest];
  const footer = visitorFooter(lead, ctx);
  // Not a sales lead ("Something else"): acknowledge only, the owner replies personally.
  const offer: Block[] = isSalesInterest(lead.interest)
    ? [
        ...replyPackages(lead, ctx).map(
          (pkg): Block => ({
            kind: "link",
            text: packageLine(pkg),
            href: pkg.purchaseUrl ?? `${ctx.siteUrl}/packages`,
            label: common.buyLabel,
          }),
        ),
        { kind: "link", text: common.callLine, href: ctx.site.links.booking },
        { kind: "link", text: common.whatsappLine, href: ctx.site.links.whatsapp },
        { kind: "p", text: common.replyLine },
      ]
    : [];
  const blocks: Block[] = [
    { kind: "p", text: fill(common.greeting, { firstName: firstName(lead.name) }) },
    { kind: "p", text: reply.intro },
    ...offer,
    { kind: "p", text: common.signoff },
  ];
  return {
    ...render(reply.subject, [...blocks, ...footer.blocks], footer.headers),
    quote: renderText(blocks),
  };
}

export function renderFollowup(lead: Lead, step: 1 | 2, ctx: TemplateContext): Rendered {
  const { common, replies, followup1, followup2 } = ctx.content.emails;
  const footer = visitorFooter(lead, ctx);
  const blocks: Block[] = [
    { kind: "p", text: fill(common.greeting, { firstName: firstName(lead.name) }) },
    { kind: "p", text: step === 1 ? followup1.body : followup2.body },
    ...(step === 2 ? [{ kind: "link", text: common.callLine, href: ctx.site.links.booking } as Block] : []),
    { kind: "p", text: common.signoff },
    ...footer.blocks,
  ];
  // Same subject as the instant reply so mail apps keep one thread.
  return render(`Re: ${replies[lead.interest].subject}`, blocks, footer.headers);
}

export function renderOwnerAlert(
  lead: Lead,
  reply: InstantReply,
  replySent: boolean,
  ctx: TemplateContext,
): Rendered {
  const { alert, weekly } = ctx.content.emails;
  const f = alert.fields;
  const pkg = lead.packageId ? ctx.packages.find((p) => p.id === lead.packageId) : undefined;
  const interest = ctx.content.form.interests[lead.interest];
  const details = [
    `${f.name}: ${lead.name}`,
    `${f.email}: ${lead.email}`,
    ...(lead.phone ? [`${f.phone}: ${lead.phone}`] : []),
    `${f.interest}: ${interest}`,
    ...(pkg ? [`${f.package}: ${packageLine(pkg)}`] : []),
    `${f.source}: ${weekly.sources[lead.source]}`,
    ...(lead.message ? [`${f.message}: ${lead.message}`] : []),
  ];
  const blocks: Block[] = [
    { kind: "p", text: alert.intro },
    { kind: "p", text: details.join("\n") },
    { kind: "p", text: alert.actionsIntro },
    ...(["booked", "not-interested", "pause"] as const).map(
      (action): Block => ({
        kind: "link",
        text: alert.actions[action],
        href: actionUrl(ctx, lead.id, action),
        label: alert.actions[action],
      }),
    ),
    replySent
      ? { kind: "p", text: `${alert.replySent}\n\n${reply.subject}\n\n${reply.quote}` }
      : { kind: "p", text: alert.replyFailed },
  ];
  return render(fill(alert.subject, { name: lead.name, interest }), blocks);
}
