import { describe, it, expect } from "vitest";
import { safeReturnTo } from "./returnTo";

describe("where a customer goes after signing in", () => {
  it("keeps a path inside the site, with its query", () => {
    expect(safeReturnTo("/cart")).toBe("/cart");
    expect(safeReturnTo("/?concierge=open")).toBe("/?concierge=open");
    expect(safeReturnTo("/profile#orders")).toBe("/profile#orders");
  });

  it("goes home when nothing was asked for", () => {
    expect(safeReturnTo(null)).toBe("/");
    expect(safeReturnTo(undefined)).toBe("/");
    expect(safeReturnTo("")).toBe("/");
  });

  it("never leaves the site", () => {
    for (const elsewhere of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\\/evil.example",
      "\\\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "javascript:alert(1)",
      "evil.example",
    ]) {
      expect(safeReturnTo(elsewhere), elsewhere).toBe("/");
    }
  });
});
