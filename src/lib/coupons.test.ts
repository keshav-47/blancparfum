import { describe, expect, it } from "vitest";
import {
  couponConditions,
  couponOffer,
  couponState,
  couponUsage,
  emptyCouponFields,
  fieldsOf,
  fromLocalInput,
  readCouponFields,
  toLocalInput,
  type CouponFormFields,
} from "@/lib/coupons";
import type { Coupon } from "@/types";

const code = (changes: Partial<Coupon> = {}): Coupon => ({
  id: "0d4f6c1d-7a11-4c0e-9a57-5b0c6f4e2f5a",
  code: "WELCOME10",
  description: null,
  type: "percent",
  value: 10,
  maxDiscount: null,
  minOrderAmount: null,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  perCustomerLimit: null,
  firstOrderOnly: false,
  active: true,
  timesUsed: 0,
  discountGiven: 0,
  createdAt: "2026-11-01T00:00:00Z",
  ...changes,
});

const filledIn = (changes: Partial<CouponFormFields> = {}): CouponFormFields => ({
  ...emptyCouponFields,
  code: "welcome10",
  value: "10",
  ...changes,
});

const problemWith = (fields: CouponFormFields) => {
  const read = readCouponFields(fields);
  return "problem" in read ? read.problem : null;
};

describe("what a code takes off, in words", () => {
  it("names a percentage, with its ceiling when it has one", () => {
    expect(couponOffer(code())).toBe("10% off");
    expect(couponOffer(code({ value: 12.5 }))).toBe("12.5% off");
    expect(couponOffer(code({ maxDiscount: 500 }))).toBe("10% off, up to ₹500");
  });

  it("names a fixed amount in rupees", () => {
    expect(couponOffer(code({ type: "amount", value: 300 }))).toBe("₹300 off");
  });
});

describe("the limits set on a code", () => {
  it("are none for a code without any", () => {
    expect(couponConditions(code())).toEqual([]);
  });

  it("are each said in a few words", () => {
    expect(couponConditions(code({ minOrderAmount: 2000, firstOrderOnly: true, perCustomerLimit: 1 })))
      .toEqual(["Orders of ₹2,000 or more", "First order only", "Once per customer"]);
    expect(couponConditions(code({ perCustomerLimit: 3 }))).toEqual(["3 times per customer"]);
  });

  it("give the start and the end in the admin's own time", () => {
    const starts = new Date(2026, 11, 1, 0, 0).toISOString();
    const ends = new Date(2026, 11, 31, 23, 59).toISOString();
    expect(couponConditions(code({ startsAt: starts, endsAt: ends })))
      .toEqual(["From 1 Dec 2026, 00:00", "Until 31 Dec 2026, 23:59"]);
  });
});

describe("whether a customer could use a code right now", () => {
  const now = new Date(2026, 11, 15, 12, 0);
  const before = new Date(2026, 11, 1).toISOString();
  const after = new Date(2026, 11, 31).toISOString();

  it("is live when it is switched on and inside its limits", () => {
    expect(couponState(code(), now)).toBe("live");
    expect(couponState(code({ startsAt: before, endsAt: after, usageLimit: 5, timesUsed: 4 }), now)).toBe("live");
  });

  it("says why not otherwise", () => {
    expect(couponState(code({ startsAt: after }), now)).toBe("scheduled");
    expect(couponState(code({ endsAt: before }), now)).toBe("expired");
    expect(couponState(code({ usageLimit: 5, timesUsed: 5 }), now)).toBe("used_up");
  });

  it("is simply off when it is switched off, whatever else is true", () => {
    expect(couponState(code({ active: false, endsAt: before }), now)).toBe("off");
  });
});

describe("how often a code has been used", () => {
  it("counts against the limit when there is one", () => {
    expect(couponUsage(code({ usageLimit: 100 }))).toBe("Used 0 of 100 times");
    expect(couponUsage(code({ usageLimit: 100, timesUsed: 3, discountGiven: 900 }))).toBe("Used 3 of 100 times · ₹900 given in discounts");
  });

  it("reads naturally without one", () => {
    expect(couponUsage(code())).toBe("Not used yet");
    expect(couponUsage(code({ timesUsed: 1, discountGiven: 259.8 }))).toBe("Used once · ₹259.80 given in discounts");
    expect(couponUsage(code({ timesUsed: 2, discountGiven: 600 }))).toBe("Used 2 times · ₹600 given in discounts");
  });
});

describe("the form an admin fills in for a code", () => {
  it("needs only a code and what it takes off; every limit left empty means no limit", () => {
    expect(readCouponFields(filledIn())).toEqual({
      form: {
        code: "WELCOME10",
        description: null,
        type: "percent",
        value: 10,
        maxDiscount: null,
        minOrderAmount: null,
        startsAt: null,
        endsAt: null,
        usageLimit: null,
        perCustomerLimit: null,
        firstOrderOnly: false,
        active: true,
      },
    });
  });

  it("reads every limit that was filled in", () => {
    const read = readCouponFields(filledIn({
      description: "  10% off your first order ",
      maxDiscount: "500",
      minOrderAmount: "2000",
      startsAt: "2026-12-01T00:00",
      endsAt: "2026-12-31T23:59",
      usageLimit: "100",
      perCustomerLimit: "1",
      firstOrderOnly: true,
      active: false,
    }));

    expect(read).toEqual({
      form: {
        code: "WELCOME10",
        description: "10% off your first order",
        type: "percent",
        value: 10,
        maxDiscount: 500,
        minOrderAmount: 2000,
        startsAt: new Date(2026, 11, 1, 0, 0).toISOString(),
        endsAt: new Date(2026, 11, 31, 23, 59).toISOString(),
        usageLimit: 100,
        perCustomerLimit: 1,
        firstOrderOnly: true,
        active: false,
      },
    });
  });

  it("drops the ceiling for a fixed amount, where it means nothing", () => {
    const read = readCouponFields(filledIn({ type: "amount", value: "300", maxDiscount: "500" }));
    expect("form" in read && read.form.maxDiscount).toBeNull();
  });

  it("says what is wrong in words the admin can act on", () => {
    expect(problemWith(filledIn({ code: "ab" }))).toBe("A code needs at least 3 characters");
    expect(problemWith(filledIn({ code: "SAVE 10%" }))).toBe("A code may only contain letters, digits, - and _");
    expect(problemWith(filledIn({ value: "" }))).toBe("Enter the percentage to take off");
    expect(problemWith(filledIn({ type: "amount", value: "0" }))).toBe("Enter the amount to take off");
    expect(problemWith(filledIn({ value: "120" }))).toBe("A percentage cannot be more than 100");
    expect(problemWith(filledIn({ usageLimit: "2.5" }))).toMatch(/whole number/);
    expect(problemWith(filledIn({ perCustomerLimit: "0" }))).toMatch(/whole number/);
    expect(problemWith(filledIn({ startsAt: "2026-12-31T00:00", endsAt: "2026-12-01T00:00" }))).toBe("The end must be after the start");
  });

  it("opens an existing code with everything it was saved with", () => {
    const saved = code({
      description: "Festival offer",
      maxDiscount: 500,
      minOrderAmount: 2000,
      startsAt: new Date(2026, 11, 1, 9, 30).toISOString(),
      endsAt: new Date(2026, 11, 31, 23, 59).toISOString(),
      usageLimit: 100,
      perCustomerLimit: 2,
      firstOrderOnly: true,
      active: false,
    });

    const read = readCouponFields(fieldsOf(saved));

    expect("form" in read && read.form).toEqual({
      code: "WELCOME10",
      description: "Festival offer",
      type: "percent",
      value: 10,
      maxDiscount: 500,
      minOrderAmount: 2000,
      startsAt: saved.startsAt,
      endsAt: saved.endsAt,
      usageLimit: 100,
      perCustomerLimit: 2,
      firstOrderOnly: true,
      active: false,
    });
  });
});

describe("a time in a date-and-time box", () => {
  it("survives being shown and read back", () => {
    const instant = new Date(2026, 11, 24, 18, 45).toISOString();
    expect(toLocalInput(instant)).toBe("2026-12-24T18:45");
    expect(fromLocalInput(toLocalInput(instant))).toBe(instant);
  });

  it("is nothing when the box is empty or holds no time", () => {
    expect(toLocalInput(null)).toBe("");
    expect(fromLocalInput("")).toBeNull();
    expect(fromLocalInput("not a time")).toBeNull();
  });
});
