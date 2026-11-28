import { format } from "date-fns";
import type { CouponForm } from "@/api/couponApi";
import { rupees } from "@/lib/money";
import type { Coupon } from "@/types";

/** What the admin's form holds while it is being filled in: text boxes hold text. Times are in the admin's own time zone. */
export interface CouponFormFields {
  code: string;
  description: string;
  type: "percent" | "amount";
  value: string;
  maxDiscount: string;
  minOrderAmount: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  perCustomerLimit: string;
  firstOrderOnly: boolean;
  active: boolean;
}

export const emptyCouponFields: CouponFormFields = {
  code: "",
  description: "",
  type: "percent",
  value: "",
  maxDiscount: "",
  minOrderAmount: "",
  startsAt: "",
  endsAt: "",
  usageLimit: "",
  perCustomerLimit: "",
  firstOrderOnly: false,
  active: true,
};

/** An instant as a datetime-local input wants it, in the browser's time zone. */
export const toLocalInput = (instant: string | null): string =>
  instant ? format(new Date(instant), "yyyy-MM-dd'T'HH:mm") : "";

/** What a datetime-local input holds, as an instant; null when it is empty or not a time. */
export const fromLocalInput = (value: string): string | null => {
  if (!value) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
};

export const fieldsOf = (coupon: Coupon): CouponFormFields => ({
  code: coupon.code,
  description: coupon.description ?? "",
  type: coupon.type,
  value: String(coupon.value),
  maxDiscount: coupon.maxDiscount != null ? String(coupon.maxDiscount) : "",
  minOrderAmount: coupon.minOrderAmount != null ? String(coupon.minOrderAmount) : "",
  startsAt: toLocalInput(coupon.startsAt),
  endsAt: toLocalInput(coupon.endsAt),
  usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : "",
  perCustomerLimit: coupon.perCustomerLimit != null ? String(coupon.perCustomerLimit) : "",
  firstOrderOnly: coupon.firstOrderOnly,
  active: coupon.active,
});

/** An empty box is "no limit"; anything else has to be a number. */
const optionalNumber = (text: string): number | null | "invalid" => {
  if (!text.trim()) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : "invalid";
};

/**
 * Turns the form into what the server takes, or says what is wrong with it in words
 * the admin can act on. The server checks the same things again.
 */
export const readCouponFields = (fields: CouponFormFields): { form: CouponForm } | { problem: string } => {
  const code = fields.code.trim().toUpperCase();
  if (code.length < 3) return { problem: "A code needs at least 3 characters" };
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) return { problem: "A code may only contain letters, digits, - and _" };

  const value = Number(fields.value);
  if (!fields.value.trim() || !Number.isFinite(value) || value <= 0) {
    return { problem: fields.type === "percent" ? "Enter the percentage to take off" : "Enter the amount to take off" };
  }
  if (fields.type === "percent" && value > 100) return { problem: "A percentage cannot be more than 100" };

  const maxDiscount = fields.type === "percent" ? optionalNumber(fields.maxDiscount) : null;
  if (maxDiscount === "invalid" || (maxDiscount !== null && maxDiscount <= 0)) {
    return { problem: "The highest discount must be more than zero, or left empty" };
  }
  const minOrderAmount = optionalNumber(fields.minOrderAmount);
  if (minOrderAmount === "invalid" || (minOrderAmount !== null && minOrderAmount < 0)) {
    return { problem: "The smallest order must be an amount, or left empty" };
  }
  const usageLimit = optionalNumber(fields.usageLimit);
  if (usageLimit === "invalid" || (usageLimit !== null && (usageLimit < 1 || !Number.isInteger(usageLimit)))) {
    return { problem: "Uses in all must be a whole number of 1 or more, or left empty" };
  }
  const perCustomerLimit = optionalNumber(fields.perCustomerLimit);
  if (perCustomerLimit === "invalid" || (perCustomerLimit !== null && (perCustomerLimit < 1 || !Number.isInteger(perCustomerLimit)))) {
    return { problem: "Uses per customer must be a whole number of 1 or more, or left empty" };
  }

  const startsAt = fromLocalInput(fields.startsAt);
  const endsAt = fromLocalInput(fields.endsAt);
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) return { problem: "The end must be after the start" };

  return {
    form: {
      code,
      description: fields.description.trim() || null,
      type: fields.type,
      value,
      maxDiscount,
      minOrderAmount: minOrderAmount === 0 ? null : minOrderAmount,
      startsAt,
      endsAt,
      usageLimit,
      perCustomerLimit,
      firstOrderOnly: fields.firstOrderOnly,
      active: fields.active,
    },
  };
};

/** "10% off, up to ₹500" or "₹300 off". */
export const couponOffer = (coupon: Pick<Coupon, "type" | "value" | "maxDiscount">): string => {
  if (coupon.type === "amount") return `${rupees(coupon.value)} off`;
  const percent = `${Number(coupon.value.toFixed(2))}% off`;
  return coupon.maxDiscount != null ? `${percent}, up to ${rupees(coupon.maxDiscount)}` : percent;
};

/** The limits set on a code, each as a short phrase. Empty when it has none. */
export const couponConditions = (coupon: Coupon): string[] => {
  const conditions: string[] = [];
  if (coupon.minOrderAmount != null) conditions.push(`Orders of ${rupees(coupon.minOrderAmount)} or more`);
  if (coupon.firstOrderOnly) conditions.push("First order only");
  if (coupon.perCustomerLimit != null) {
    conditions.push(coupon.perCustomerLimit === 1 ? "Once per customer" : `${coupon.perCustomerLimit} times per customer`);
  }
  if (coupon.startsAt) conditions.push(`From ${format(new Date(coupon.startsAt), "d MMM yyyy, HH:mm")}`);
  if (coupon.endsAt) conditions.push(`Until ${format(new Date(coupon.endsAt), "d MMM yyyy, HH:mm")}`);
  return conditions;
};

/** "Used 3 of 100 times · ₹900 given in discounts". Only paid orders count. */
export const couponUsage = (coupon: Pick<Coupon, "timesUsed" | "usageLimit" | "discountGiven">): string => {
  const used = coupon.usageLimit != null
    ? `Used ${coupon.timesUsed} of ${coupon.usageLimit} times`
    : coupon.timesUsed === 0
      ? "Not used yet"
      : coupon.timesUsed === 1
        ? "Used once"
        : `Used ${coupon.timesUsed} times`;
  return coupon.timesUsed > 0 ? `${used} · ${rupees(coupon.discountGiven)} given in discounts` : used;
};

export type CouponState = "live" | "off" | "scheduled" | "expired" | "used_up";

/** Whether a customer could use the code right now, and if not, why not. */
export const couponState = (coupon: Coupon, now: Date = new Date()): CouponState => {
  if (!coupon.active) return "off";
  if (coupon.endsAt && now > new Date(coupon.endsAt)) return "expired";
  if (coupon.usageLimit != null && coupon.timesUsed >= coupon.usageLimit) return "used_up";
  if (coupon.startsAt && now < new Date(coupon.startsAt)) return "scheduled";
  return "live";
};

export const couponStateLabel: Record<CouponState, string> = {
  live: "Live",
  off: "Switched off",
  scheduled: "Not started",
  expired: "Expired",
  used_up: "Used up",
};
