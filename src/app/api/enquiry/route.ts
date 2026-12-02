import { loadPackages } from "@/lib/content/load";
import { type EnquiryConfig, getEnquiryConfig, NotConfiguredError } from "@/lib/enquiry/config";
import { buildEnquiryDeps } from "@/lib/enquiry/deps";
import { clientIp, json } from "@/lib/enquiry/http";
import { enquiryInputSchema } from "@/lib/enquiry/schema";
import { submitEnquiry } from "@/lib/enquiry/service";
import { hashIp, isBot } from "@/lib/enquiry/spam";

// The Neon driver and node:crypto need the Node runtime, not edge.
export const runtime = "nodejs";

/** PLAN §5: 501 not configured · 400 invalid · 429 rate limited · 200 ok (bots too). */
export async function POST(request: Request): Promise<Response> {
  let config: EnquiryConfig;
  try {
    config = getEnquiryConfig();
  } catch (e) {
    if (e instanceof NotConfiguredError) return json({ ok: false, error: "not-configured" }, 501);
    throw e;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid-json" }, 400);
  }

  // Honeypot and too-fast submissions look like success to the bot.
  if (isBot(body)) return json({ ok: true }, 200);

  const parsed = enquiryInputSchema(loadPackages()).safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return json({ ok: false, error: "invalid", issues }, 400);
  }

  const deps = buildEnquiryDeps(config);
  const ip = clientIp(request);
  try {
    const result = await submitEnquiry(parsed.data, ip ? hashIp(ip, config.signingSecret, deps.now()) : null, deps);
    if (result.status === "rate-limited") return json({ ok: false, error: "rate-limited" }, 429);
    return json({ ok: true }, 200);
  } catch (e) {
    console.error("enquiry submit failed", e);
    return json({ ok: false, error: "server-error" }, 500);
  }
}
