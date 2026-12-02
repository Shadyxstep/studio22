import { describe, expect, expectTypeOf, test } from "vitest";
import { FakeMailer, type Mailer, MailerError, RESEND_ENDPOINT, ResendMailer } from "./mailer";
import { type LeadStore, MemoryLeadStore, type NewLead, PostgresLeadStore } from "./store";

const t0 = new Date("2026-12-01T10:00:00Z");

function newLead(overrides: Partial<NewLead> = {}): NewLead {
  return {
    createdAt: t0,
    source: "visit",
    interest: "gym-trial",
    packageId: null,
    name: "Áine O'Brien",
    email: "aine@example.com",
    phone: null,
    message: null,
    ipHash: "hash-a",
    ...overrides,
  };
}

describe("MemoryLeadStore", () => {
  test("insert opens a lead with empty timestamps", async () => {
    const store = new MemoryLeadStore();
    const lead = await store.insert(newLead());
    expect(lead).toMatchObject({ status: "open", autoReplyAt: null, followup1At: null, closedAt: null });
    expect(await store.get(lead.id)).toEqual(lead);
    expect(await store.get("missing")).toBeNull();
  });

  test("claimFollowup succeeds once per step and never on a closed lead", async () => {
    const store = new MemoryLeadStore();
    const lead = await store.insert(newLead());
    expect(await store.claimFollowup(lead.id, 1, t0)).toBe(true);
    expect(await store.claimFollowup(lead.id, 1, t0)).toBe(false);
    await store.setStatus(lead.id, "booked", t0);
    expect(await store.claimFollowup(lead.id, 2, t0)).toBe(false);
  });

  test("setStatus stamps closed_at, reopening clears it", async () => {
    const store = new MemoryLeadStore();
    const lead = await store.insert(newLead());
    await store.setStatus(lead.id, "paused", t0);
    expect((await store.get(lead.id))?.closedAt).toEqual(t0);
    await store.setStatus(lead.id, "open", t0);
    expect((await store.get(lead.id))?.closedAt).toBeNull();
  });

  test("rate-limit count is per IP hash and time window", async () => {
    const store = new MemoryLeadStore();
    await store.insert(newLead({ createdAt: new Date("2026-12-01T08:00:00Z") }));
    await store.insert(newLead());
    await store.insert(newLead({ ipHash: "hash-b" }));
    expect(await store.countByIpHashSince("hash-a", new Date("2026-12-01T09:00:00Z"))).toBe(1);
  });

  test("claimJob is once-only per key", async () => {
    const store = new MemoryLeadStore();
    expect(await store.claimJob("digest:2026-12-02", t0)).toBe(true);
    expect(await store.claimJob("digest:2026-12-02", t0)).toBe(false);
    expect(await store.claimJob("digest:2026-12-03", t0)).toBe(true);
  });

  test("purge removes old leads and their events only", async () => {
    const store = new MemoryLeadStore();
    const old = await store.insert(newLead({ createdAt: new Date("2025-11-01T00:00:00Z") }));
    const recent = await store.insert(newLead());
    await store.addEvent(old.id, "auto-reply-sent");
    await store.addEvent(recent.id, "auto-reply-sent");
    expect(await store.purgeCreatedBefore(new Date("2025-12-01T00:00:00Z"))).toBe(1);
    expect(store.leads.map((l) => l.id)).toEqual([recent.id]);
    expect(store.events.map((e) => e.enquiryId)).toEqual([recent.id]);
  });
});

describe("production implementations (type-level only: no network in tests)", () => {
  test("PostgresLeadStore and ResendMailer satisfy their interfaces", () => {
    expectTypeOf<PostgresLeadStore>().toExtend<LeadStore>();
    expectTypeOf<ResendMailer>().toExtend<Mailer>();
    expectTypeOf<MemoryLeadStore>().toExtend<LeadStore>();
    expectTypeOf<FakeMailer>().toExtend<Mailer>();
  });
});

describe("ResendMailer request shape (injected fetch, no network)", () => {
  const email = {
    to: ["aine@example.com"],
    subject: "Hi",
    text: "Hello",
    html: "<p>Hello</p>",
    replyTo: "admin@example.com",
    headers: { "List-Unsubscribe": "<https://example.com/u>" },
  };

  test("posts the email to Resend with bearer auth", async () => {
    const calls: [string, RequestInit][] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return new Response(JSON.stringify({ id: "1" }), { status: 200 });
    }) as unknown as typeof fetch;
    await new ResendMailer("re_test_placeholder", "Studio 22 <admin@example.com>", fakeFetch).send(email);
    const [url, init] = calls[0];
    expect(url).toBe(RESEND_ENDPOINT);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test_placeholder");
    expect(JSON.parse(init.body as string)).toEqual({
      from: "Studio 22 <admin@example.com>",
      to: ["aine@example.com"],
      subject: "Hi",
      text: "Hello",
      html: "<p>Hello</p>",
      reply_to: "admin@example.com",
      headers: { "List-Unsubscribe": "<https://example.com/u>" },
    });
  });

  test("a non-2xx answer throws MailerError", async () => {
    const fakeFetch = (async () => new Response("bad key", { status: 401 })) as unknown as typeof fetch;
    await expect(new ResendMailer("k", "f", fakeFetch).send(email)).rejects.toThrow(MailerError);
  });
});
