import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makeTestDeps, TEST_ENV, type TestDeps } from "@/lib/enquiry/testing";

/* Swap production wiring (Neon + Resend) for the in-memory fakes: no network. */
let deps: TestDeps;
vi.mock("@/lib/enquiry/deps", () => ({ buildEnquiryDeps: () => deps }));

const { POST } = await import("./route");

const valid = {
  name: "Áine O'Brien",
  email: "aine@example.com",
  interest: "gym-trial",
  source: "visit",
  company: "",
  t: 12_000,
};

function post(body: unknown, ip = "203.0.113.7"): Request {
  return new Request("http://localhost/api/enquiry", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `${ip}, 10.0.0.1` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/enquiry without configuration (empty .env)", () => {
  test("501 not-configured", async () => {
    const res = await POST(post(valid));
    expect(res.status).toBe(501);
    expect(await res.json()).toEqual({ ok: false, error: "not-configured" });
  });
});

describe("POST /api/enquiry configured", () => {
  beforeEach(() => {
    for (const [k, v] of Object.entries(TEST_ENV)) vi.stubEnv(k, v);
    deps = makeTestDeps();
  });
  afterEach(() => vi.unstubAllEnvs());

  test("200 and the lead is stored and answered", async () => {
    const res = await POST(post(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(deps.store.leads).toHaveLength(1);
    expect(deps.store.leads[0].ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(deps.mailer.sent).toHaveLength(2);
  });

  test("400 on malformed JSON", async () => {
    const res = await POST(post("{nope"));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, error: "invalid-json" });
  });

  test("400 with field issues on invalid input", async () => {
    const res = await POST(post({ ...valid, email: "nope", name: "" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("invalid");
    expect(body.issues.map((i: { path: string }) => i.path).sort()).toEqual(["email", "name"]);
    expect(deps.store.leads).toHaveLength(0);
  });

  test.each([
    ["honeypot filled", { ...valid, company: "Acme" }],
    ["sent too fast", { ...valid, t: 900 }],
  ])("%s → silent 200, nothing stored or sent", async (_label, body) => {
    const res = await POST(post(body));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(deps.store.leads).toHaveLength(0);
    expect(deps.mailer.sent).toHaveLength(0);
  });

  test("429 on the 6th submission from one IP within the hour", async () => {
    for (let i = 0; i < 5; i++) expect((await POST(post(valid))).status).toBe(200);
    const res = await POST(post(valid));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, error: "rate-limited" });
    expect((await POST(post(valid, "198.51.100.2"))).status).toBe(200);
  });
});
