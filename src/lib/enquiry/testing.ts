/*
 * Test fixtures for the enquiry system: real content files, in-memory store,
 * fake mailer, fixed clock. Imported by tests only; no network anywhere.
 */
import { loadEnquiryContent, loadPackages, loadSite } from "@/lib/content/load";
import type { EnquiryConfig } from "./config";
import { FakeMailer, type OutgoingEmail } from "./mailer";
import type { EnquiryDeps } from "./service";
import { MemoryLeadStore } from "./store";

export const TEST_CONFIG: EnquiryConfig = {
  databaseUrl: "postgres://user:pass@localhost/test",
  resendApiKey: "re_test_placeholder",
  from: "Studio 22 <admin@example.com>",
  replyTo: "admin@example.com",
  ownerAlertTo: "owner@example.com",
  reportCc: "report@example.com",
  signingSecret: "test-secret-test-secret-test-secret-0123",
  cronSecret: "cron-test-secret",
};

export const TEST_ENV: Record<string, string> = {
  DATABASE_URL: TEST_CONFIG.databaseUrl,
  RESEND_API_KEY: TEST_CONFIG.resendApiKey,
  ENQUIRY_FROM: TEST_CONFIG.from,
  ENQUIRY_REPLY_TO: TEST_CONFIG.replyTo,
  ENQUIRY_OWNER_ALERT_TO: TEST_CONFIG.ownerAlertTo,
  ENQUIRY_REPORT_CC: TEST_CONFIG.reportCc,
  ENQUIRY_SIGNING_SECRET: TEST_CONFIG.signingSecret,
  CRON_SECRET: TEST_CONFIG.cronSecret,
};

export const TEST_SITE_URL = "https://studio22.test";

export type TestDeps = EnquiryDeps & { store: MemoryLeadStore; mailer: FakeMailer; clock: { now: Date } };

export function makeTestDeps(
  opts: { now?: Date; failWhen?: (email: OutgoingEmail) => boolean } = {},
): TestDeps {
  const clock = { now: opts.now ?? new Date("2026-12-02T10:00:00Z") };
  return {
    store: new MemoryLeadStore(),
    mailer: new FakeMailer(opts.failWhen),
    config: TEST_CONFIG,
    content: loadEnquiryContent(),
    site: loadSite(),
    packages: loadPackages(),
    siteUrl: TEST_SITE_URL,
    now: () => clock.now,
    clock,
  };
}
