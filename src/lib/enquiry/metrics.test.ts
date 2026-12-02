import { describe, expect, test } from "vitest";
import { formatDuration, median, weeklyStats } from "./metrics";
import type { Lead } from "./store";

const from = new Date("2026-11-30T00:00:00Z"); // Mon
const to = new Date("2026-12-07T00:00:00Z"); // next Mon

let n = 0;
function lead(createdAt: string, replySeconds: number | null, o: Partial<Lead> = {}): Lead {
  const created = new Date(createdAt);
  return {
    id: `l${n++}`,
    createdAt: created,
    source: "visit",
    interest: "gym-trial",
    packageId: null,
    name: "x",
    email: "x@example.com",
    phone: null,
    message: null,
    status: "open",
    autoReplyAt: replySeconds === null ? null : new Date(created.getTime() + replySeconds * 1000),
    followup1At: null,
    followup2At: null,
    closedAt: null,
    ipHash: null,
    ...o,
  };
}

const fixtures: Lead[] = [
  lead("2026-11-29T23:59:59Z", 1), // the Sunday before: outside
  lead("2026-11-30T00:00:00Z", 3, { interest: "golf", source: "contact" }), // first instant inside
  lead("2026-12-01T10:00:00Z", 5, { status: "booked", closedAt: new Date("2026-12-03T12:00:00Z") }),
  lead("2026-12-02T10:00:00Z", 12, { interest: "reformer-intro", source: "signup-flow" }),
  lead("2026-12-03T10:00:00Z", null, { interest: "golf" }), // reply failed: no time to count
  lead("2026-12-06T23:59:59Z", 40, { interest: "membership" }), // last instant inside
  lead("2026-12-07T00:00:00Z", 2), // the next Monday: outside
  // enquired the week before, booked this week: counts as a booking, not an enquiry
  lead("2026-11-20T10:00:00Z", 6, { status: "booked", closedAt: new Date("2026-12-04T09:00:00Z") }),
  // booked last week: not counted
  lead("2026-11-18T10:00:00Z", 6, { status: "booked", closedAt: new Date("2026-11-25T09:00:00Z") }),
];

describe("weeklyStats", () => {
  const stats = weeklyStats(fixtures, from, to);

  test("counts enquiries created in [from, to)", () => {
    expect(stats.total).toBe(5);
  });

  test("median reply time ignores leads whose reply failed", () => {
    // 3, 5, 12, 40 → (5 + 12) / 2
    expect(stats.medianReplySeconds).toBe(8.5);
  });

  test("bookings are those marked during the week, whenever the enquiry came in", () => {
    expect(stats.booked).toBe(2);
  });

  test("breakdowns cover every interest and source, zeros included", () => {
    expect(stats.byInterest).toEqual({ "gym-trial": 1, "reformer-intro": 1, golf: 2, membership: 1, other: 0 });
    expect(stats.bySource).toEqual({ "signup-flow": 1, visit: 3, contact: 1, "get-started": 0 });
  });

  test("an empty week", () => {
    expect(weeklyStats([], from, to)).toMatchObject({ total: 0, medianReplySeconds: null, booked: 0 });
  });
});

describe("median", () => {
  test.each([
    [[], null],
    [[7], 7],
    [[9, 1, 5], 5],
    [[4, 1, 3, 2], 2.5],
  ])("%j → %s", (values, expected) => {
    expect(median(values)).toBe(expected);
  });
});

describe("formatDuration", () => {
  test.each([
    [0.4, "0s"],
    [42, "42s"],
    [59.6, "1m 0s"],
    [185, "3m 5s"],
    [7800, "2h 10m"],
  ])("%s → %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});
