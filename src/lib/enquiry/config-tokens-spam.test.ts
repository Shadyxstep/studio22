import { describe, expect, test } from "vitest";
import { enquiriesConfigured, getEnquiryConfig, NotConfiguredError } from "./config";
import { hashIp, isBot, isRateLimited, MIN_FILL_MS, RATE_LIMIT_MAX } from "./spam";
import { addDays, dublinDate, dublinMidnight, dublinParts } from "./time";
import { signToken, TOKEN_TTL_MS, verifyToken } from "./tokens";

/* Placeholder values only; nothing here is a real credential. */
const FULL_ENV = {
  DATABASE_URL: "postgres://user:pass@localhost/test",
  RESEND_API_KEY: "re_test_placeholder",
  ENQUIRY_FROM: "Studio 22 <admin@example.com>",
  ENQUIRY_REPLY_TO: "admin@example.com",
  ENQUIRY_OWNER_ALERT_TO: "owner@example.com",
  ENQUIRY_REPORT_CC: "report@example.com",
  ENQUIRY_SIGNING_SECRET: "test-secret-test-secret-test-secret-0123",
  CRON_SECRET: "cron-test-secret",
};
const SECRET = FULL_ENV.ENQUIRY_SIGNING_SECRET;

describe("config", () => {
  test("configured only when every variable is present", () => {
    expect(enquiriesConfigured(FULL_ENV)).toBe(true);
    expect(getEnquiryConfig(FULL_ENV).ownerAlertTo).toBe("owner@example.com");
    expect(enquiriesConfigured({})).toBe(false);
  });

  test.each(Object.keys(FULL_ENV))("missing %s → NotConfiguredError naming it", (name) => {
    const env = { ...FULL_ENV, [name]: "  " };
    expect(() => getEnquiryConfig(env)).toThrow(NotConfiguredError);
    expect(() => getEnquiryConfig(env)).toThrow(name);
  });

  test("an empty env names every variable", () => {
    try {
      getEnquiryConfig({});
      expect.unreachable();
    } catch (e) {
      expect((e as NotConfiguredError).missing).toHaveLength(8);
    }
  });

  test("a short signing secret is rejected", () => {
    expect(enquiriesConfigured({ ...FULL_ENV, ENQUIRY_SIGNING_SECRET: "short" })).toBe(false);
  });
});

describe("tokens", () => {
  const now = new Date("2026-12-02T10:00:00Z");

  test("round-trip", () => {
    const token = signToken("lead-1", "booked", SECRET, now);
    expect(verifyToken(token, SECRET, now)).toEqual({
      id: "lead-1",
      action: "booked",
      exp: now.getTime() + TOKEN_TTL_MS,
    });
  });

  test("tampered payload is rejected", () => {
    const token = signToken("lead-1", "pause", SECRET, now);
    const [, sig] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ id: "lead-1", action: "booked", exp: now.getTime() + TOKEN_TTL_MS }),
    ).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`, SECRET, now)).toBeNull();
  });

  test("tampered signature, wrong secret and junk are rejected", () => {
    const token = signToken("lead-1", "booked", SECRET, now);
    expect(verifyToken(`${token.slice(0, -2)}xx`, SECRET, now)).toBeNull();
    expect(verifyToken(token, `${SECRET}-other`, now)).toBeNull();
    expect(verifyToken("not-a-token", SECRET, now)).toBeNull();
    expect(verifyToken(`${token}.extra`, SECRET, now)).toBeNull();
  });

  test("expires after 30 days", () => {
    const token = signToken("lead-1", "unsubscribe", SECRET, now);
    const almost = new Date(now.getTime() + TOKEN_TTL_MS - 1);
    const after = new Date(now.getTime() + TOKEN_TTL_MS);
    expect(verifyToken(token, SECRET, almost)).not.toBeNull();
    expect(verifyToken(token, SECRET, after)).toBeNull();
  });
});

describe("spam", () => {
  test("honeypot", () => {
    expect(isBot({ company: "Acme", t: 60_000 })).toBe(true);
    expect(isBot({ company: "", t: 60_000 })).toBe(false);
    expect(isBot({ t: 60_000 })).toBe(false);
  });

  test("minimum fill time is 3 seconds", () => {
    expect(isBot({ t: MIN_FILL_MS - 1 })).toBe(true);
    expect(isBot({ t: MIN_FILL_MS })).toBe(false);
  });

  test("non-objects are left to validation", () => {
    expect(isBot(null)).toBe(false);
    expect(isBot("x")).toBe(false);
  });

  test("rate limit allows 5 per hour, blocks the 6th", () => {
    expect(isRateLimited(RATE_LIMIT_MAX - 1)).toBe(false);
    expect(isRateLimited(RATE_LIMIT_MAX)).toBe(true);
  });

  test("ip hash is stable within a Dublin day, changes the next day, never contains the IP", () => {
    const morning = new Date("2026-12-02T08:00:00Z");
    const evening = new Date("2026-12-02T22:00:00Z");
    const tomorrow = new Date("2026-12-03T08:00:00Z");
    const h = hashIp("203.0.113.7", SECRET, morning);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain("203");
    expect(hashIp("203.0.113.7", SECRET, evening)).toBe(h);
    expect(hashIp("203.0.113.7", SECRET, tomorrow)).not.toBe(h);
    expect(hashIp("203.0.113.8", SECRET, morning)).not.toBe(h);
  });
});

describe("Dublin time", () => {
  test("winter is GMT, summer is IST (UTC+1)", () => {
    expect(dublinParts(new Date("2026-01-15T09:00:00Z"))).toMatchObject({ hour: 9, weekday: 4 });
    expect(dublinParts(new Date("2026-07-15T09:00:00Z"))).toMatchObject({ hour: 10, weekday: 3 });
  });

  test("date rolls over at Dublin midnight, not UTC midnight", () => {
    expect(dublinDate(new Date("2026-07-15T23:30:00Z"))).toBe("2026-07-16");
    expect(dublinDate(new Date("2026-01-15T23:30:00Z"))).toBe("2026-01-15");
  });

  test("dublinMidnight across both clock changes", () => {
    expect(dublinMidnight("2026-03-29").toISOString()).toBe("2026-03-29T00:00:00.000Z");
    expect(dublinMidnight("2026-03-30").toISOString()).toBe("2026-03-29T23:00:00.000Z");
    expect(dublinMidnight("2026-10-25").toISOString()).toBe("2026-10-24T23:00:00.000Z");
    expect(dublinMidnight("2026-10-26").toISOString()).toBe("2026-10-26T00:00:00.000Z");
  });

  test("addDays crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
