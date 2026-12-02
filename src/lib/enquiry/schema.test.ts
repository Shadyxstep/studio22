import { describe, expect, test } from "vitest";
import { loadPackages } from "@/lib/content/load";
import { enquiryInputSchema } from "./schema";

const schema = enquiryInputSchema(loadPackages());

const valid = {
  name: "Áine O'Brien",
  email: "aine@example.com",
  phone: "+353 87 123 4567",
  interest: "gym-trial",
  source: "visit",
  packageId: "strength-trial",
  message: "Do you have early classes?",
  company: "",
  t: 1_764_000_000_000,
};

function issuesFor(input: unknown): string[] {
  const r = schema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

describe("EnquiryInput", () => {
  test("accepts a complete valid enquiry", () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  test("optional fields may be missing or blank, and blanks become undefined", () => {
    const r = schema.parse({ ...valid, phone: "  ", message: "", packageId: undefined, company: undefined });
    expect(r.phone).toBeUndefined();
    expect(r.message).toBeUndefined();
    expect(r.packageId).toBeUndefined();
  });

  test.each([
    ["empty name", { name: "   " }, "name: name is required"],
    ["bad email", { email: "aine@" }, "email: email is not a valid address"],
    ["unknown packageId", { packageId: "platinum" }, "packageId: packageId is not in the package catalog"],
    ["filled honeypot", { company: "Acme Ltd" }, "company: company must be empty"],
    ["message over 1000 chars", { message: "x".repeat(1001) }, "message: message must be 1000 characters or fewer"],
    ["unknown interest", { interest: "yoga" }, "interest: interest is not recognised"],
    ["missing render time", { t: undefined }, "t:"],
  ])("rejects %s with a useful message", (_label, patch, expected) => {
    const issues = issuesFor({ ...valid, ...patch });
    expect(issues.some((i) => i.startsWith(expected))).toBe(true);
  });

  test("a 1000-character message is allowed", () => {
    expect(schema.safeParse({ ...valid, message: "x".repeat(1000) }).success).toBe(true);
  });
});
