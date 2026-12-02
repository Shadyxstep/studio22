import { applyAction, confirmPage, donePage, invalidPage, peekAction } from "@/lib/enquiry/action";
import { type EnquiryConfig, getEnquiryConfig, NotConfiguredError } from "@/lib/enquiry/config";
import { buildEnquiryDeps } from "@/lib/enquiry/deps";
import { json } from "@/lib/enquiry/http";

export const runtime = "nodejs";

function configOr501(): EnquiryConfig | Response {
  try {
    return getEnquiryConfig();
  } catch (e) {
    if (e instanceof NotConfiguredError) return json({ ok: false, error: "not-configured" }, 501);
    throw e;
  }
}

/** Looks only: shows a confirm page whose button POSTs back to this URL. */
export async function GET(request: Request): Promise<Response> {
  const config = configOr501();
  if (config instanceof Response) return config;
  const deps = buildEnquiryDeps(config);
  const url = new URL(request.url);
  const found = await peekAction(url.searchParams.get("t"), deps);
  if (!found.ok) return invalidPage(deps.content, deps.site.name);
  return confirmPage(found, `${url.pathname}${url.search}`, deps.content, deps.site.name);
}

/** Applies the action. Also the RFC 8058 one-click unsubscribe endpoint. */
export async function POST(request: Request): Promise<Response> {
  const config = configOr501();
  if (config instanceof Response) return config;
  const deps = buildEnquiryDeps(config);
  const found = await applyAction(new URL(request.url).searchParams.get("t"), deps);
  if (!found.ok) return invalidPage(deps.content, deps.site.name);
  return donePage(found, deps.content, deps.site.name);
}
