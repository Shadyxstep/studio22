import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { EnquiryAction } from "@/lib/content/schema";
import { makeTestDeps, TEST_CONFIG, TEST_ENV, type TestDeps } from "@/lib/enquiry/testing";
import { signToken, TOKEN_TTL_MS } from "@/lib/enquiry/tokens";

let deps: TestDeps;
vi.mock("@/lib/enquiry/deps", () => ({ buildEnquiryDeps: () => deps }));

const { GET, POST } = await import("./route");

const now = new Date("2026-12-02T10:00:00Z");
let leadId: string;

const url = (token: string) => `http://localhost/api/enquiry/action?t=${encodeURIComponent(token)}`;
const tokenFor = (action: EnquiryAction, id = leadId, at = now) => signToken(id, action, TEST_CONFIG.signingSecret, at);
const get = (token: string) => GET(new Request(url(token)));
const post = (token: string) => POST(new Request(url(token), { method: "POST" }));

beforeEach(async () => {
  for (const [k, v] of Object.entries(TEST_ENV)) vi.stubEnv(k, v);
  deps = makeTestDeps({ now });
  const lead = await deps.store.insert({
    createdAt: now,
    source: "visit",
    interest: "gym-trial",
    packageId: null,
    name: "Áine O'Brien",
    email: "aine@example.com",
    phone: null,
    message: null,
    ipHash: null,
  });
  leadId = lead.id;
});
afterEach(() => vi.unstubAllEnvs());

describe("GET only shows a confirm page (mail scanners prefetch links)", () => {
  test("confirm page posts back to the same signed URL and changes nothing", async () => {
    const token = tokenFor("booked");
    const res = await get(token);
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("Mark Áine as booked?");
    expect(body).toContain(`<form method="post" action="/api/enquiry/action?t=${encodeURIComponent(token)}"`);
    expect(deps.store.leads[0].status).toBe("open");
    expect(deps.store.events).toHaveLength(0);
  });
});

describe("POST applies the action", () => {
  test.each<[EnquiryAction, string]>([
    ["booked", "booked"],
    ["not-interested", "not-interested"],
    ["pause", "paused"],
    ["unsubscribe", "unsubscribed"],
  ])("%s sets status %s, stamps closed_at and logs one event", async (action, status) => {
    const res = await post(tokenFor(action));
    expect(res.status).toBe(200);
    expect(deps.store.leads[0]).toMatchObject({ status, closedAt: now });
    expect(deps.store.events).toEqual([
      { enquiryId: leadId, type: `status:${status}`, detail: { from: "open", via: action } },
    ]);
    expect(await res.text()).toContain(deps.content.actions[action].done.replace("{name}", "Áine"));
  });

  test("repeat clicks are idempotent", async () => {
    await post(tokenFor("booked"));
    deps.clock.now = new Date(now.getTime() + 60_000);
    const res = await post(tokenFor("booked"));
    expect(res.status).toBe(200);
    expect(deps.store.leads[0].closedAt).toEqual(now);
    expect(deps.store.events).toHaveLength(1);
  });

  test("a visitor unsubscribe keeps the owner's booked outcome", async () => {
    await post(tokenFor("booked"));
    await post(tokenFor("unsubscribe"));
    expect(deps.store.leads[0].status).toBe("booked");
  });

  test("RFC 8058 one-click unsubscribe POST works on the same URL", async () => {
    const res = await POST(
      new Request(url(tokenFor("unsubscribe")), {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: "List-Unsubscribe=One-Click",
      }),
    );
    expect(res.status).toBe(200);
    expect(deps.store.leads[0].status).toBe("unsubscribed");
  });
});

describe("bad links show the error page and change nothing", () => {
  test.each([
    ["missing token", ""],
    ["garbage token", "abc.def"],
    ["tampered token", () => `${tokenFor("booked").slice(0, -3)}AAA`],
    ["expired token", () => tokenFor("booked", leadId, new Date(now.getTime() - TOKEN_TTL_MS - 1))],
    ["purged lead", () => tokenFor("booked", "00000000-0000-0000-0000-000000000000")],
  ])("%s", async (_label, make) => {
    const token = typeof make === "function" ? make() : make;
    for (const res of [await get(token), await post(token)]) {
      expect(res.status).toBe(400);
      expect(await res.text()).toContain(deps.content.actions.invalid.heading);
    }
    expect(deps.store.leads[0].status).toBe("open");
  });
});

describe("not configured", () => {
  test("501 envelope", async () => {
    vi.unstubAllEnvs();
    expect((await get(tokenFor("booked"))).status).toBe(501);
    expect((await post(tokenFor("booked"))).status).toBe(501);
  });
});
