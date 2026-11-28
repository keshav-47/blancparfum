import { describe, expect, it } from "vitest";
import { rupees, sameAmount } from "@/lib/money";

describe("an amount in rupees", () => {
  it("is written without paise when it is whole", () => {
    expect(rupees(2598)).toBe("₹2,598");
    expect(rupees(100000)).toBe("₹1,00,000");
    expect(rupees(0)).toBe("₹0");
  });

  it("shows the paise when there are any, always two digits of them", () => {
    expect(rupees(259.8)).toBe("₹259.80");
    expect(rupees(2338.2)).toBe("₹2,338.20");
    expect(rupees(0.5)).toBe("₹0.50");
  });

  it("is not thrown by the last bits of a sum of prices", () => {
    expect(rupees(0.1 * 3 * 10)).toBe("₹3");
  });
});

describe("comparing two amounts", () => {
  it("calls them the same when they agree to the paisa", () => {
    expect(sameAmount(0.1 + 0.2, 0.3)).toBe(true);
    expect(sameAmount(2598, 2598)).toBe(true);
  });

  it("tells one paisa apart", () => {
    expect(sameAmount(2598, 2598.01)).toBe(false);
  });
});
