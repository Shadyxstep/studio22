import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ENQUIRY_ACTIONS, type EnquiryAction } from "@/lib/content/schema";

/*
 * Signed action links (PLAN §5): `<payload>.<signature>`, both base64url.
 * The payload is {id, action, exp}; the signature is HMAC-SHA256 over the
 * encoded payload with ENQUIRY_SIGNING_SECRET. Links expire after 30 days.
 */
export const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const Payload = z.object({
  id: z.string().min(1),
  action: z.enum(ENQUIRY_ACTIONS),
  /** Expiry, ms since epoch. */
  exp: z.number().int(),
});
export type TokenPayload = z.infer<typeof Payload>;

function sign(data: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(data).digest();
}

export function signToken(
  id: string,
  action: EnquiryAction,
  secret: string,
  now: Date,
): string {
  const payload: TokenPayload = { id, action, exp: now.getTime() + TOKEN_TTL_MS };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data, secret).toString("base64url")}`;
}

/** The payload when the signature is genuine and unexpired, else null. */
export function verifyToken(token: string, secret: string, now: Date): TokenPayload | null {
  const [data, sig, extra] = token.split(".");
  if (!data || !sig || extra !== undefined) return null;
  const expected = sign(data, secret);
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(data, "base64url").toString("utf-8"));
  } catch {
    return null;
  }
  const parsed = Payload.safeParse(json);
  if (!parsed.success || parsed.data.exp <= now.getTime()) return null;
  return parsed.data;
}
