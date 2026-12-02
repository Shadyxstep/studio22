/** Shared bits for the enquiry route handlers. */
export const json = (body: unknown, status: number) => Response.json(body, { status });

/** First hop of x-forwarded-for (set by Vercel), else x-real-ip. */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || null;
}
