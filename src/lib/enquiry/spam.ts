import { createHash } from "node:crypto";
import { dublinDate } from "./time";

/*
 * Spam rules (PLAN §5). Honeypot and fill-time hits are dropped silently
 * (the bot sees success); the rate limit answers 429.
 */
export const MIN_FILL_MS = 3000;
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

/**
 * True for submissions a person could not have made: the hidden `company`
 * field is filled, or the form was sent less than 3s after it rendered.
 * `t` is the time the form was open, measured on the visitor's device,
 * so a wrong clock on their side can't make a real person look like a bot.
 */
export function isBot(raw: unknown): boolean {
  if (typeof raw !== "object" || raw === null) return false;
  const { company, t } = raw as { company?: unknown; t?: unknown };
  if (typeof company === "string" && company.trim() !== "") return true;
  return typeof t === "number" && t < MIN_FILL_MS;
}

/** True when this sender already hit the hourly limit. */
export function isRateLimited(recentCount: number): boolean {
  return recentCount >= RATE_LIMIT_MAX;
}

/**
 * sha256(ip + daily salt); the salt changes every Dublin day and depends on
 * the signing secret, so stored hashes can't be reversed into IPs.
 */
export function hashIp(ip: string, secret: string, now: Date): string {
  return createHash("sha256").update(`${ip}|${dublinDate(now)}|${secret}`).digest("hex");
}
