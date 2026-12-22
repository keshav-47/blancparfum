import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProductReviews from "@/components/reviews/ProductReviews";
import type { MyReview, ProductReviews as Reviews } from "@/types";

const api = vi.hoisted(() => ({ fetchMyReviews: vi.fn(), submitReview: vi.fn() }));
vi.mock("@/api/reviewApi", () => api);

const visitor = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/store/hooks", () => ({
  useAppSelector: (select: (state: { auth: { isAuthenticated: boolean } }) => unknown) =>
    select({ auth: { isAuthenticated: visitor.signedIn } }),
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const PERFUME = "9a57c0e1-2f5a-4c0e-9a57-0d2f6c1d7a11";

const twoReviews: Reviews = {
  average: 4.5,
  count: 2,
  reviews: [
    { reviewerName: "Asha R.", rating: 5, body: "Warm, soft and it lasts all day.", writtenAt: new Date(2026, 11, 3, 10, 0).toISOString() },
    { reviewerName: "Vikram C.", rating: 4, body: null, writtenAt: new Date(2026, 11, 1, 10, 0).toISOString() },
  ],
};

const mayReview: MyReview = { productId: PERFUME, productName: "Oud Noir", rating: null, body: null, status: null };

beforeEach(() => {
  api.fetchMyReviews.mockReset();
  api.submitReview.mockReset();
  toast.mockReset();
  visitor.signedIn = false;
});

describe("the reviews on a perfume's page", () => {
  it("show a visitor the approved reviews and their average, and ask the server nothing about them", () => {
    render(<ProductReviews productId={PERFUME} reviews={twoReviews} />);

    expect(screen.getByText("4.5")).toBeInTheDocument();
    expect(screen.getByText(/2 reviews/)).toBeInTheDocument();
    expect(screen.getByText("Warm, soft and it lasts all day.")).toBeInTheDocument();
    expect(screen.getByText("Asha R.")).toBeInTheDocument();
    expect(screen.getByText("Vikram C.")).toBeInTheDocument();
    expect(screen.getAllByText(/Verified buyer/)).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /write a review/i })).not.toBeInTheDocument();
    expect(api.fetchMyReviews).not.toHaveBeenCalled();
  });

  it("take no room while there are none, or while they could not be loaded", () => {
    const { container, rerender } = render(<ProductReviews productId={PERFUME} reviews={{ average: 0, count: 0, reviews: [] }} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<ProductReviews productId={PERFUME} reviews={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("let the first customer who received the perfume write one, when there are none", async () => {
    visitor.signedIn = true;
    api.fetchMyReviews.mockResolvedValue([mayReview]);
    render(<ProductReviews productId={PERFUME} reviews={{ average: 0, count: 0, reviews: [] }} />);

    expect(await screen.findByRole("button", { name: "Write a review" })).toBeInTheDocument();
  });

  it("let a customer who has received the perfume write theirs, and thank them", async () => {
    visitor.signedIn = true;
    api.fetchMyReviews.mockResolvedValue([mayReview]);
    api.submitReview.mockResolvedValue({ ...mayReview, rating: 5, body: "Lovely", status: "pending" });
    render(<ProductReviews productId={PERFUME} reviews={twoReviews} />);

    fireEvent.click(await screen.findByRole("button", { name: "Write a review" }));
    fireEvent.click(screen.getByRole("radio", { name: "5 stars" }));
    fireEvent.change(screen.getByLabelText(/your review/i), { target: { value: "Lovely" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByText("Waiting for our approval")).toBeInTheDocument();
    expect(screen.getByText("Lovely")).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Thank you for your review" }));
  });

  it("show a customer the review they already wrote and where it stands", async () => {
    visitor.signedIn = true;
    api.fetchMyReviews.mockResolvedValue([{ ...mayReview, rating: 4, body: "Good, a little sweet", status: "published" }]);
    render(<ProductReviews productId={PERFUME} reviews={twoReviews} />);

    expect(await screen.findByText("Published")).toBeInTheDocument();
    expect(screen.getByText("Good, a little sweet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit your review" })).toBeInTheDocument();
  });

  it("offer nothing to a signed-in customer who has not received this perfume", async () => {
    visitor.signedIn = true;
    api.fetchMyReviews.mockResolvedValue([{ ...mayReview, productId: "another-perfume" }]);
    render(<ProductReviews productId={PERFUME} reviews={twoReviews} />);

    await waitFor(() => expect(api.fetchMyReviews).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button", { name: /review/i })).not.toBeInTheDocument();
  });

  it("stay on the page when the customer's own reviews cannot be loaded", async () => {
    visitor.signedIn = true;
    api.fetchMyReviews.mockRejectedValue(new Error("Network Error"));
    render(<ProductReviews productId={PERFUME} reviews={twoReviews} />);

    await waitFor(() => expect(api.fetchMyReviews).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Asha R.")).toBeInTheDocument();
  });
});
