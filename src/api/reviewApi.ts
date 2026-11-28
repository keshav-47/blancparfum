import apiClient from "@/api/apiClient";
import type { AdminReview, MyReview, ProductReviews, ReviewStatus } from "@/types";

/** The approved reviews of a perfume and their average. Open to everyone. */
export const fetchProductReviews = async (productId: string): Promise<ProductReviews> => {
  const res = await apiClient.get<ProductReviews>(`/products/${productId}/reviews`);
  return res.data;
};

/** The perfumes the signed-in customer may review, with what they have written about each so far. */
export const fetchMyReviews = async (): Promise<MyReview[]> => {
  const res = await apiClient.get<MyReview[]>("/reviews/mine");
  return res.data;
};

/** Writes the customer's review of a perfume, or replaces the one they wrote. It waits for the store's approval either way. */
export const submitReview = async (productId: string, review: { rating: number; body: string }): Promise<MyReview> => {
  const res = await apiClient.post<MyReview>(`/products/${productId}/reviews`, {
    rating: review.rating,
    body: review.body.trim() || null,
  });
  return res.data;
};

// ──── Admin ────

export const fetchAdminReviews = async (status?: ReviewStatus): Promise<AdminReview[]> => {
  const res = await apiClient.get<AdminReview[]>("/admin/reviews", { params: status ? { status } : undefined });
  return res.data;
};

export const setReviewStatus = async (id: string, status: "published" | "hidden"): Promise<AdminReview> => {
  const res = await apiClient.put<AdminReview>(`/admin/reviews/${id}/status`, { status });
  return res.data;
};
