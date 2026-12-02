import { loadEnquiryContent, loadPackages, loadSite } from "@/lib/content/load";
import { SITE_URL } from "@/lib/seo";
import type { EnquiryConfig } from "./config";
import { ResendMailer } from "./mailer";
import type { EnquiryDeps } from "./service";
import { PostgresLeadStore } from "./store";

/** Production wiring: Neon + Resend. Route tests mock this module. */
export function buildEnquiryDeps(config: EnquiryConfig): EnquiryDeps {
  return {
    store: new PostgresLeadStore(config.databaseUrl),
    mailer: new ResendMailer(config.resendApiKey, config.from),
    config,
    content: loadEnquiryContent(),
    site: loadSite(),
    packages: loadPackages(),
    siteUrl: SITE_URL,
    now: () => new Date(),
  };
}
