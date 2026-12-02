/*
 * Enquiry system configuration (PLAN §8). There is no on/off flag: the system
 * is configured when every variable below is present, and the routes answer
 * 501 not-configured until then (PLAN §2.4).
 */
export class NotConfiguredError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Enquiry system is not configured: missing ${missing.join(", ")} (PLAN §8).`);
    this.name = "NotConfiguredError";
  }
}

export type EnquiryConfig = {
  databaseUrl: string;
  resendApiKey: string;
  /** e.g. `Studio 22 <admin@studio-22.ie>` */
  from: string;
  replyTo: string;
  ownerAlertTo: string;
  /** Leo, copied on the weekly report. */
  reportCc: string;
  signingSecret: string;
  cronSecret: string;
};

const VARS = {
  databaseUrl: "DATABASE_URL",
  resendApiKey: "RESEND_API_KEY",
  from: "ENQUIRY_FROM",
  replyTo: "ENQUIRY_REPLY_TO",
  ownerAlertTo: "ENQUIRY_OWNER_ALERT_TO",
  reportCc: "ENQUIRY_REPORT_CC",
  signingSecret: "ENQUIRY_SIGNING_SECRET",
  cronSecret: "CRON_SECRET",
} as const satisfies Record<keyof EnquiryConfig, string>;

/** 32 random bytes as hex or base64 is at least 43 characters. */
export const MIN_SECRET_LENGTH = 32;

type Env = Record<string, string | undefined>;

/** The full config, or NotConfiguredError naming every missing variable. */
export function getEnquiryConfig(env: Env = process.env): EnquiryConfig {
  const missing: string[] = [];
  const config = {} as EnquiryConfig;
  for (const [key, name] of Object.entries(VARS) as [keyof EnquiryConfig, string][]) {
    const value = env[name]?.trim();
    if (!value) missing.push(name);
    else config[key] = value;
  }
  if (config.signingSecret && config.signingSecret.length < MIN_SECRET_LENGTH) {
    missing.push(`${VARS.signingSecret} (at least ${MIN_SECRET_LENGTH} characters)`);
  }
  if (missing.length > 0) throw new NotConfiguredError(missing);
  return config;
}

export function enquiriesConfigured(env: Env = process.env): boolean {
  try {
    getEnquiryConfig(env);
    return true;
  } catch {
    return false;
  }
}
