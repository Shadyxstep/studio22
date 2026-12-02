import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makeTestDeps, TEST_CONFIG, TEST_ENV, type TestDeps } from "@/lib/enquiry/testing";
import { FakeMailer } from "@/lib/enquiry/mailer";
import type { NewLead } from "@/lib/enquiry/store";

let deps: TestDeps;
vi.mock("@/lib/enquiry/deps", () => ({ buildEnquiryDeps: () => deps }));

const { GET } = await import("./route");

const cron = (auth?: string) =>
  GET(new Request("http://localhost/api/cron/enquiries", { headers: auth ? { authorization: auth } : {} }));
const authed = () => cron(`Bearer ${TEST_CONFIG.cronSecret}`);

function newLead(createdAt: string, o: Partial<NewLead> = {}): NewLead {
  return {
    createdAt: new Date(createdAt),
    source: "visit",
    interest: "gym-trial",
    packageId: null,
    name: "Áine O'Brien",
    email: "aine@example.com",
    phone: "+353 87 123 4567",
    message: null,
    ipHash: null,
    ...o,
  };
}

async function seed(createdAt: string, o: Partial<NewLead> = {}) {
  const l = await deps.store.insert(newLead(createdAt, o));
  await deps.store.markAutoReplied(l.id, new Date(new Date(createdAt).getTime() + 4_000));
  return l;
}

beforeEach(() => {
  for (const [k, v] of Object.entries(TEST_ENV)) vi.stubEnv(k, v);
  // Mon 7 Dec 2026, 10:00 GMT: in business hours, after the 08:30 digest/report time
  deps = makeTestDeps({ now: new Date("2026-12-07T10:00:00Z") });
});
afterEach(() => vi.unstubAllEnvs());

describe("auth", () => {
  test.each([
    ["missing", undefined],
    ["wrong", "Bearer nope"],
    ["unprefixed", TEST_CONFIG.cronSecret],
  ])("%s secret → 401, nothing runs", async (_label, auth) => {
    await seed("2026-12-04T10:00:00Z");
    const res = await cron(auth);
    expect(res.status).toBe(401);
    expect(deps.mailer.sent).toHaveLength(0);
  });

  test("not configured → 501", async () => {
    vi.unstubAllEnvs();
    expect((await authed()).status).toBe(501);
  });
});

describe("a cron tick", () => {
  test("sends due follow-ups, the digest and the Monday report; a second run sends nothing", async () => {
    const due1 = await seed("2026-12-05T09:00:00Z"); // 2 days old → follow-up 1
    const due2 = await seed("2026-12-01T09:00:00Z", { email: "brian@example.com", name: "Brian" });
    await deps.store.claimFollowup(due2.id, 1, new Date("2026-12-03T09:00:00Z")); // → follow-up 2
    await seed("2026-12-06T12:00:00Z", { email: "cara@example.com", name: "Cara" }); // new yesterday, too young
    const booked = await seed("2026-12-02T09:00:00Z", { email: "dan@example.com", name: "Dan" });
    await deps.store.setStatus(booked.id, "booked", new Date("2026-12-04T12:00:00Z"));

    const res = await authed();
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data).toEqual({ followups: { sent: 2, failed: 0 }, digest: "sent", weekly: "sent", purged: 0 });

    const to = deps.mailer.sent.map((e) => e.to.join(","));
    expect(to).toEqual([
      "aine@example.com",
      "brian@example.com",
      TEST_CONFIG.ownerAlertTo,
      `${TEST_CONFIG.ownerAlertTo},${TEST_CONFIG.reportCc}`,
    ]);
    expect(deps.mailer.sent[0].subject).toBe(`Re: ${deps.content.emails.replies["gym-trial"].subject}`);
    expect(deps.mailer.sent[0].text).toContain(deps.content.emails.followup1.body);
    expect(deps.mailer.sent[1].text).toContain(deps.content.emails.followup2.body);
    expect((await deps.store.get(due1.id))?.followup1At).toEqual(deps.clock.now);

    const digest = deps.mailer.sent[2];
    expect(digest.subject).toBe("Studio 22 enquiries for Mon 7 Dec 2026");
    expect(digest.text).toContain(`${deps.content.emails.digest.newHeading} (1)\n· Cara`);
    expect(digest.text).toContain(`${deps.content.emails.digest.callHeading} (1)\n· Brian`);

    const weekly = deps.mailer.sent[3];
    expect(weekly.subject).toBe("Studio 22 enquiries: week ending Sun 6 Dec 2026");
    expect(weekly.text).toContain(`${deps.content.emails.weekly.totalLabel}: 4`);
    expect(weekly.text).toContain(`${deps.content.emails.weekly.medianLabel}: 4s`);
    expect(weekly.text).toContain(`${deps.content.emails.weekly.bookedLabel}: 1`);

    // Same tick again, and again 15 minutes later: nothing is sent twice.
    await authed();
    deps.clock.now = new Date("2026-12-07T10:15:00Z");
    const again = await (await authed()).json();
    expect(again.data).toEqual({ followups: { sent: 0, failed: 0 }, digest: "not-due", weekly: "not-due", purged: 0 });
    expect(deps.mailer.sent).toHaveLength(4);
  });

  test("a failed follow-up send is logged and never retried (no duplicates)", async () => {
    const l = await seed("2026-12-05T09:00:00Z");
    deps.mailer = new FakeMailer((e) => e.to[0] === "aine@example.com");
    const { data } = await (await authed()).json();
    expect(data.followups).toEqual({ sent: 0, failed: 1 });
    expect(deps.store.events.at(-1)).toMatchObject({ enquiryId: l.id, type: "followup1-failed" });
    deps.clock.now = new Date("2026-12-07T10:15:00Z");
    expect((await (await authed()).json()).data.followups).toEqual({ sent: 0, failed: 0 });
  });

  test("no digest email when nothing is new and nothing is open", async () => {
    const { data } = await (await authed()).json();
    expect(data.digest).toBe("empty");
    expect(deps.mailer.sent.map((e) => e.to.join(","))).toEqual([`${TEST_CONFIG.ownerAlertTo},${TEST_CONFIG.reportCc}`]);
  });

  test("leads older than 12 months are purged", async () => {
    await seed("2025-12-01T10:00:00Z");
    const keep = await seed("2026-12-06T10:00:00Z");
    const { data } = await (await authed()).json();
    expect(data.purged).toBe(1);
    expect(deps.store.leads.map((l) => l.id)).toEqual([keep.id]);
  });
});
