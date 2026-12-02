import { timingSafeEqual } from "node:crypto";
import { type EnquiryConfig, getEnquiryConfig, NotConfiguredError } from "@/lib/enquiry/config";
import { runCron } from "@/lib/enquiry/cron";
import { buildEnquiryDeps } from "@/lib/enquiry/deps";
import { json } from "@/lib/enquiry/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorised(request: Request, secret: string): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Vercel Cron, every 15 minutes (vercel.json). Requires `Authorization: Bearer ${CRON_SECRET}`. */
export async function GET(request: Request): Promise<Response> {
  let config: EnquiryConfig;
  try {
    config = getEnquiryConfig();
  } catch (e) {
    if (e instanceof NotConfiguredError) return json({ ok: false, error: "not-configured" }, 501);
    throw e;
  }
  if (!authorised(request, config.cronSecret)) return json({ ok: false, error: "unauthorised" }, 401);
  const summary = await runCron(buildEnquiryDeps(config));
  return json({ ok: true, data: summary }, 200);
}
