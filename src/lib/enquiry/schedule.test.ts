import { describe, expect, test } from "vitest";
import { type DueAction, digestKey, dueActions, weeklyKey } from "./schedule";
import type { Lead, LeadStatus } from "./store";

const at = (iso: string) => new Date(iso);

function lead(createdAt: string, o: Partial<Lead> = {}): Lead {
  const created = at(createdAt);
  return {
    id: "l",
    createdAt: created,
    source: "visit",
    interest: "gym-trial",
    packageId: null,
    name: "Áine",
    email: "aine@example.com",
    phone: null,
    message: null,
    status: "open",
    autoReplyAt: new Date(created.getTime() + 5_000),
    followup1At: null,
    followup2At: null,
    closedAt: null,
    ipHash: null,
    ...o,
  };
}

describe("dueActions", () => {
  // Tue 1 Dec 2026, 10:00 GMT
  const created = "2026-12-01T10:00:00Z";

  test.each<[string, Lead, string, DueAction[]]>([
    ["day 1: nothing yet", lead(created), "2026-12-02T10:00:00Z", []],
    ["just under 48h: nothing", lead(created), "2026-12-03T09:59:00Z", []],
    ["48h, in hours: follow-up 1", lead(created), "2026-12-03T10:00:00Z", ["followup1"]],
    ["follow-up 1 sent, day 4: nothing", lead(created, { followup1At: at("2026-12-03T10:00:00Z") }), "2026-12-05T10:00:00Z", []],
    ["day 5: follow-up 2", lead(created, { followup1At: at("2026-12-03T10:00:00Z") }), "2026-12-06T10:00:00Z", ["followup2"]],
    [
      "both sent: nothing ever again",
      lead(created, { followup1At: at("2026-12-03T10:00:00Z"), followup2At: at("2026-12-06T10:00:00Z") }),
      "2026-12-20T10:00:00Z",
      [],
    ],
    ["before 09:00: wait", lead(created), "2026-12-03T22:00:00Z", []],
    ["08:59 → no, 09:00 → yes", lead(created), "2026-12-04T08:59:00Z", []],
    ["09:00 next morning", lead(created), "2026-12-04T09:00:00Z", ["followup1"]],
    ["18:59 is in hours", lead(created), "2026-12-03T18:59:00Z", ["followup1"]],
    ["19:00 is out", lead(created), "2026-12-03T19:00:00Z", []],
    ["weekends are allowed (Sat 5 Dec)", lead("2026-12-03T10:00:00Z"), "2026-12-05T11:00:00Z", ["followup1"]],
    [
      "after an outage, follow-up 2 waits a day after follow-up 1",
      lead(created, { followup1At: at("2026-12-07T10:00:00Z") }),
      "2026-12-07T15:00:00Z",
      [],
    ],
    ["no instant reply went out: owner handles it", lead(created, { autoReplyAt: null }), "2026-12-03T10:00:00Z", []],
    ["'Something else' day 2: never followed up", lead(created, { interest: "other" }), "2026-12-03T10:00:00Z", []],
    ["'Something else' day 5: never followed up", lead(created, { interest: "other" }), "2026-12-06T10:00:00Z", []],
  ])("%s", (_label, l, now, expected) => {
    expect(dueActions(l, at(now))).toEqual(expected);
  });

  test.each<LeadStatus>(["booked", "not-interested", "paused", "unsubscribed"])("closed lead (%s) is skipped", (status) => {
    expect(dueActions(lead(created, { status }), at("2026-12-03T10:00:00Z"))).toEqual([]);
  });

  describe("clock changes", () => {
    // Clocks go forward Sun 29 Mar 2026 at 01:00 UTC (GMT → IST).
    test("late March: 08:00Z on the change day is 09:00 IST, so it's in hours", () => {
      const l = lead("2026-03-27T07:00:00Z");
      expect(dueActions(l, at("2026-03-29T07:59:00Z"))).toEqual([]); // 08:59 IST
      expect(dueActions(l, at("2026-03-29T08:00:00Z"))).toEqual(["followup1"]); // 09:00 IST
    });
    test("late March: 18:00Z after the change is 19:00 IST, out of hours", () => {
      const l = lead("2026-03-27T07:00:00Z");
      expect(dueActions(l, at("2026-03-29T17:59:00Z"))).toEqual(["followup1"]);
      expect(dueActions(l, at("2026-03-29T18:00:00Z"))).toEqual([]);
    });
    // Clocks go back Sun 25 Oct 2026 at 01:00 UTC (IST → GMT).
    test("late October: 08:30Z on the change day is 08:30 GMT, not yet in hours", () => {
      const l = lead("2026-10-23T08:30:00Z"); // 09:30 IST
      expect(dueActions(l, at("2026-10-25T08:30:00Z"))).toEqual([]);
      expect(dueActions(l, at("2026-10-25T09:00:00Z"))).toEqual(["followup1"]);
    });
  });
});

describe("digest and weekly report timing (08:30 Dublin)", () => {
  test("digest key appears at 08:30 Dublin in winter and summer", () => {
    expect(digestKey(at("2026-12-02T08:29:00Z"))).toBeNull();
    expect(digestKey(at("2026-12-02T08:30:00Z"))).toBe("digest:2026-12-02");
    expect(digestKey(at("2026-07-01T07:29:00Z"))).toBeNull();
    expect(digestKey(at("2026-07-01T07:30:00Z"))).toBe("digest:2026-07-01");
  });

  test("the key stays the same all day, so the store's once-only claim holds", () => {
    expect(digestKey(at("2026-12-02T23:45:00Z"))).toBe("digest:2026-12-02");
  });

  test("weekly key only on Mondays from 08:30", () => {
    expect(weeklyKey(at("2026-12-07T08:29:00Z"))).toBeNull(); // Mon 08:29
    expect(weeklyKey(at("2026-12-07T08:30:00Z"))).toBe("weekly:2026-12-07");
    expect(weeklyKey(at("2026-12-08T08:30:00Z"))).toBeNull(); // Tue
  });
});
