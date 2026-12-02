import { describe, expect, test } from "vitest";
import type { Interest } from "@/lib/content/schema";
import { submitEnquiry, templateContext } from "./service";
import type { EnquiryInput } from "./schema";
import type { Lead } from "./store";
import { makeTestDeps, TEST_CONFIG, TEST_SITE_URL } from "./testing";
import { renderFollowup, renderInstantReply, renderOwnerAlert } from "./templates";
import { verifyToken } from "./tokens";

const now = new Date("2026-12-02T10:00:00Z");
const templateContextFor = (at: Date) => templateContext(makeTestDeps({ now: at }), at);

function lead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "lead-1",
    createdAt: now,
    source: "visit",
    interest: "gym-trial",
    packageId: null,
    name: "Áine O'Brien",
    email: "aine@example.com",
    phone: null,
    message: null,
    status: "open",
    autoReplyAt: null,
    followup1At: null,
    followup2At: null,
    closedAt: null,
    ipHash: null,
    ...overrides,
  };
}

/** Every action link in a text email, decoded back to its token payload. */
function actionsIn(text: string) {
  const urls = text.match(new RegExp(`${TEST_SITE_URL}/api/enquiry/action\\?t=\\S+`, "g")) ?? [];
  return urls.map((u) => verifyToken(decodeURIComponent(u.split("?t=")[1]), TEST_CONFIG.signingSecret, now));
}

describe("instant reply", () => {
  const ctx = templateContextFor(now);

  test.each<[Interest, string[]]>([
    ["gym-trial", ["Strength Membership Trial (One Time Payment: €120)", "Unlimited Gym Class Package (€55/week)"]],
    ["reformer-intro", ["Reformer Intro 5-session pack (One Time Payment: €120)", "Pilates Membership (€50/week)"]],
    ["golf", ["Trackman Unlimited Membership (€60/week)", "Trackman & Strength Package (€85/week)"]],
    ["membership", ["Complete Studio Package (€75/week)"]],
  ])("%s lists the right packages, priced to the cent, with their buy links", (interest, lines) => {
    const reply = renderInstantReply(lead({ interest }), ctx);
    for (const line of lines) expect(reply.text).toContain(line);
    for (const id of ctx.content.emails.replies[interest].packageIds) {
      expect(reply.text).toContain(ctx.packages.find((p) => p.id === id)!.purchaseUrl!);
    }
    expect(reply.subject).toBe(ctx.content.emails.replies[interest].subject);
  });

  test("'Something else' is a plain acknowledgement: no packages, prices or booking links", () => {
    const reply = renderInstantReply(lead({ interest: "other" }), ctx);
    const { common, replies } = ctx.content.emails;
    expect(reply.subject).toBe(replies.other.subject);
    expect(reply.quote).toBe(["Hi Áine,", replies.other.intro, common.signoff].join("\n\n"));
    expect(reply.text).not.toContain("€");
    for (const pkg of ctx.packages) expect(reply.text).not.toContain(pkg.purchaseUrl!);
    expect(reply.text).not.toContain(ctx.site.links.booking);
    expect(reply.text).not.toContain(ctx.site.links.whatsapp);
    // Still a visitor email: unsubscribe link and studio address.
    expect(actionsIn(reply.text)).toEqual([expect.objectContaining({ action: "unsubscribe" })]);
    expect(reply.text.trimEnd().endsWith(ctx.site.contact.address)).toBe(true);
  });

  test("greets by first name and carries the booking, WhatsApp and reply-by-email lines", () => {
    const reply = renderInstantReply(lead(), ctx);
    expect(reply.text.startsWith("Hi Áine,")).toBe(true);
    expect(reply.text).toContain(ctx.site.links.booking);
    expect(reply.text).toContain(ctx.site.links.whatsapp);
    expect(reply.text).toContain(ctx.content.emails.common.replyLine);
  });

  test("ends with a signed unsubscribe link, the studio address and one-click headers", () => {
    const reply = renderInstantReply(lead(), ctx);
    expect(actionsIn(reply.text)).toEqual([expect.objectContaining({ id: "lead-1", action: "unsubscribe" })]);
    expect(reply.text.trimEnd().endsWith(ctx.site.contact.address)).toBe(true);
    expect(reply.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(reply.headers?.["List-Unsubscribe"]).toMatch(/^<https:\/\/studio22\.test\/api\/enquiry\/action\?t=/);
  });

  test("html escapes what the visitor typed", () => {
    const reply = renderInstantReply(lead({ name: "<script>x</script> Bob" }), ctx);
    expect(reply.html).not.toContain("<script>");
    expect(reply.html).toContain("&lt;script&gt;");
  });

  test("follow-ups keep the thread subject; only the second offers the call", () => {
    const one = renderFollowup(lead(), 1, ctx);
    const two = renderFollowup(lead(), 2, ctx);
    expect(one.subject).toBe(`Re: ${ctx.content.emails.replies["gym-trial"].subject}`);
    expect(one.text).toContain(ctx.content.emails.followup1.body);
    expect(one.text).not.toContain(ctx.site.links.booking);
    expect(two.text).toContain(ctx.content.emails.followup2.body);
    expect(two.text).toContain(ctx.site.links.booking);
    expect(actionsIn(two.text).map((p) => p?.action)).toEqual(["unsubscribe"]);
  });
});

describe("owner alert", () => {
  const ctx = templateContextFor(now);
  const l = lead({ phone: "+353 87 123 4567", packageId: "strength-trial", message: "Early classes?" });
  const reply = renderInstantReply(l, ctx);

  test("says who, what and how to reach them, with Booked / Not interested / Pause links", () => {
    const alert = renderOwnerAlert(l, reply, true, ctx);
    expect(alert.subject).toBe("New enquiry: Áine O'Brien (Trying the gym)");
    for (const s of ["aine@example.com", "+353 87 123 4567", "Early classes?", "Strength Membership Trial (One Time Payment: €120)", "Homepage"]) {
      expect(alert.text).toContain(s);
    }
    expect(actionsIn(alert.text).map((p) => p?.action)).toEqual(["booked", "not-interested", "pause"]);
  });

  test("quotes the reply that went out, without the visitor's unsubscribe link", () => {
    const alert = renderOwnerAlert(l, reply, true, ctx);
    expect(alert.text).toContain(ctx.content.emails.alert.replySent);
    expect(alert.text).toContain(ctx.content.emails.replies["gym-trial"].intro);
    expect(alert.text).not.toContain(ctx.content.emails.common.unsubscribeLine);
  });

  test("tells the owner to reply personally when the auto-reply failed", () => {
    const alert = renderOwnerAlert(l, reply, false, ctx);
    expect(alert.text).toContain(ctx.content.emails.alert.replyFailed);
    expect(alert.text).not.toContain(ctx.content.emails.alert.replySent);
  });
});

describe("submitEnquiry", () => {
  const input: EnquiryInput = {
    name: "Áine O'Brien",
    email: "aine@example.com",
    interest: "reformer-intro",
    source: "contact",
    t: 12_000,
  } as EnquiryInput;

  test("stores the lead, replies to the visitor and alerts the owner", async () => {
    const deps = makeTestDeps({ now });
    const result = await submitEnquiry(input, "hash-a", deps);
    expect(result.status).toBe("ok");
    const [stored] = deps.store.leads;
    expect(stored).toMatchObject({ email: "aine@example.com", status: "open", autoReplyAt: now, ipHash: "hash-a" });
    const [reply, alert] = deps.mailer.sent;
    expect(reply).toMatchObject({ to: ["aine@example.com"], replyTo: TEST_CONFIG.replyTo });
    expect(alert).toMatchObject({ to: [TEST_CONFIG.ownerAlertTo], replyTo: "aine@example.com" });
    expect(deps.store.events.map((e) => e.type)).toEqual(["submitted", "auto-reply-sent", "owner-alerted"]);
  });

  test("a failed reply still stores the lead and still alerts the owner", async () => {
    const deps = makeTestDeps({ now, failWhen: (e) => e.to[0] === "aine@example.com" });
    expect((await submitEnquiry(input, null, deps)).status).toBe("ok");
    expect(deps.store.leads).toHaveLength(1);
    expect(deps.store.leads[0].autoReplyAt).toBeNull();
    expect(deps.mailer.sent).toHaveLength(1);
    expect(deps.mailer.sent[0].text).toContain(deps.content.emails.alert.replyFailed);
    expect(deps.store.events.map((e) => e.type)).toEqual(["submitted", "auto-reply-failed", "owner-alerted"]);
  });

  test("a failed owner alert is logged, the visitor still gets their reply", async () => {
    const deps = makeTestDeps({ now, failWhen: (e) => e.to[0] === TEST_CONFIG.ownerAlertTo });
    expect((await submitEnquiry(input, null, deps)).status).toBe("ok");
    expect(deps.mailer.sent.map((e) => e.to[0])).toEqual(["aine@example.com"]);
    expect(deps.store.events.at(-1)?.type).toBe("owner-alert-failed");
  });

  test("the 6th submission from one IP within an hour is refused before anything is stored or sent", async () => {
    const deps = makeTestDeps({ now });
    for (let i = 0; i < 5; i++) await submitEnquiry(input, "hash-a", deps);
    deps.mailer.sent = [];
    expect(await submitEnquiry(input, "hash-a", deps)).toEqual({ status: "rate-limited" });
    expect(deps.store.leads).toHaveLength(5);
    expect(deps.mailer.sent).toHaveLength(0);
    expect((await submitEnquiry(input, "hash-b", deps)).status).toBe("ok");
    deps.clock.now = new Date(now.getTime() + 60 * 60 * 1000 + 1);
    expect((await submitEnquiry(input, "hash-a", deps)).status).toBe("ok");
  });
});
