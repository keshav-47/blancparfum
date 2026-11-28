import apiClient from "@/api/apiClient";
import type { Coupon, CouponPreview } from "@/types";

/** What the admin fills in for a code. Every limit may be left out. Times are ISO-8601 instants. */
export interface CouponForm {
  code: string;
  description?: string | null;
  type: "percent" | "amount";
  value: number;
  maxDiscount?: number | null;
  minOrderAmount?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  perCustomerLimit?: number | null;
  firstOrderOnly: boolean;
  active: boolean;
}

/**
 * What a code would take off the signed-in customer's cart. Nothing is saved: the
 * server checks the code again when the order is placed, and that is the check that counts.
 * Rejects with the server's reason ("This code has expired") when the code does not apply.
 */
export const previewCoupon = async (code: string): Promise<CouponPreview> => {
  const res = await apiClient.post<CouponPreview>("/coupons/preview", { code });
  return res.data;
};

// ──── Admin ────

export const fetchCoupons = async (): Promise<Coupon[]> => {
  const res = await apiClient.get<Coupon[]>("/admin/coupons");
  return res.data;
};

export const createCoupon = async (form: CouponForm): Promise<Coupon> => {
  const res = await apiClient.post<Coupon>("/admin/coupons", form);
  return res.data;
};

export const updateCoupon = async (id: string, form: CouponForm): Promise<Coupon> => {
  const res = await apiClient.put<Coupon>(`/admin/coupons/${id}`, form);
  return res.data;
};

export const setCouponActive = async (id: string, active: boolean): Promise<Coupon> => {
  const res = await apiClient.put<Coupon>(`/admin/coupons/${id}/active`, { active });
  return res.data;
};
