import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewForm from "@/components/reviews/ReviewForm";
import type { MyReview } from "@/types";

const api = vi.hoisted(() => ({ submitReview: vi.fn() }));
vi.mock("@/api/reviewApi", () => api);

const PERFUME = "9a57c0e1-2f5a-4c0e-9a57-0d2f6c1d7a11";

const waiting: MyReview = {
  productId: PERFUME,
  productName: "Oud Noir",
  rating: 5,
  body: "Warm, soft and it lasts all day.",
  status: "pending",
};

const onSaved = vi.fn();

beforeEach(() => {
  api.submitReview.mockReset();
  onSaved.mockReset();
});

describe("writing a review", () => {
  it("asks for a rating before anything is sent", () => {
    render(<ReviewForm productId={PERFUME} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Choose a rating from 1 to 5 stars");
    expect(api.submitReview).not.toHaveBeenCalled();
  });

  it("sends the stars and the words, and hands on what the server saved", async () => {
    api.submitReview.mockResolvedValue(waiting);
    render(<ReviewForm productId={PERFUME} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("radio", { name: "5 stars" }));
    fireEvent.change(screen.getByLabelText(/your review/i), { target: { value: "Warm, soft and it lasts all day." } });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(waiting));
    expect(api.submitReview).toHaveBeenCalledWith(PERFUME, { rating: 5, body: "Warm, soft and it lasts all day." });
  });

  it("can be a rating alone", async () => {
    api.submitReview.mockResolvedValue({ ...waiting, rating: 4, body: null });
    render(<ReviewForm productId={PERFUME} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() => expect(api.submitReview).toHaveBeenCalledWith(PERFUME, { rating: 4, body: "" }));
  });

  it("shows why the server refused, and keeps what was written", async () => {
    api.submitReview.mockRejectedValue({
      response: { data: { message: "You can review a perfume once your order of it has been delivered" } },
    });
    render(<ReviewForm productId={PERFUME} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("radio", { name: "1 star" }));
    fireEvent.change(screen.getByLabelText(/your review/i), { target: { value: "Never arrived" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("once your order of it has been delivered");
    expect(screen.getByLabelText(/your review/i)).toHaveValue("Never arrived");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("starts from what the customer wrote before, and says a published review goes back for approval", () => {
    render(<ReviewForm productId={PERFUME} written={{ ...waiting, status: "published" }} onSaved={onSaved} />);

    expect(screen.getByRole("radio", { name: "5 stars" })).toBeChecked();
    expect(screen.getByLabelText(/your review/i)).toHaveValue("Warm, soft and it lasts all day.");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
    expect(screen.getByText(/sends it back to us for approval/)).toBeInTheDocument();
  });
});
