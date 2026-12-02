import { describe, expect, test } from "vitest";
import { buildMailto } from "./mailto";

const to = "admin@studio-22.ie";

describe("buildMailto", () => {
  test("encodes spaces as %20, never +", () => {
    const url = buildMailto(to, "I'm Interested In Studio 22");
    expect(url).toBe(
      "mailto:admin@studio-22.ie?subject=I%27m%20Interested%20In%20Studio%2022",
    );
    expect(url).not.toContain("+");
  });
});
