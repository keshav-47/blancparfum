import type { ReviewStatus } from "@/types";

/** What a customer is told about the review they wrote. */
export const myReviewStatusLabel: Record<ReviewStatus, string> = {
  pending: "Waiting for our approval",
  published: "Published",
  hidden: "Not shown on the store",
};

/** "2 reviews", "1 review". */
export const reviewCountLabel = (count: number): string => (count === 1 ? "1 review" : `${count} reviews`);

/** "4.5", "4": an average the way it reads best. */
export const averageLabel = (average: number): string => String(Number(average.toFixed(1)));
