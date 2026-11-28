import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CouponBox from "@/components/cart/CouponBox";
import type { CouponPreview } from "@/types";

const api = vi.hoisted(() => ({ previewCoupon: vi.fn() }));
vi.mock("@/api/couponApi", () => api);

const tenPercentOff: CouponPreview = {
  code: "WELCOME10",
  description: "10% off your first order",
  subtotal: 2598,
  discount: 259.8,
  total: 2338.2,
};

const onApplied = vi.fn();
const onRemoved = vi.fn();

const typeAndApply = (typed: string) => {
  fireEvent.change(screen.getByLabelText("Discount code"), { target: { value: typed } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
};

beforeEach(() => {
  api.previewCoupon.mockReset();
  onApplied.mockReset();
  onRemoved.mockReset();
});

describe("the discount code box in the cart", () => {
  it("asks the server what the typed code takes off, and hands that on", async () => {
    api.previewCoupon.mockResolvedValue(tenPercentOff);
    render(<CouponBox applied={null} onApplied={onApplied} onRemoved={onRemoved} />);

    typeAndApply(" welcome10 ");

    await waitFor(() => expect(onApplied).toHaveBeenCalledWith(tenPercentOff));
    expect(api.previewCoupon).toHaveBeenCalledWith("WELCOME10");
  });

  it("shows the server's reason when the code is refused, and keeps what was typed", async () => {
    api.previewCoupon.mockRejectedValue({ response: { data: { message: "This code has expired" } } });
    render(<CouponBox applied={null} onApplied={onApplied} onRemoved={onRemoved} />);

    typeAndApply("SUMMER");

    expect(await screen.findByRole("alert")).toHaveTextContent("This code has expired");
    expect(screen.getByLabelText("Discount code")).toHaveValue("SUMMER");
    expect(onApplied).not.toHaveBeenCalled();
  });

  it("says it could not check when the server was not reached", async () => {
    api.previewCoupon.mockRejectedValue(new Error("Network Error"));
    render(<CouponBox applied={null} onApplied={onApplied} onRemoved={onRemoved} />);

    typeAndApply("SUMMER");

    expect(await screen.findByRole("alert")).toHaveTextContent("We could not check this code. Please try again.");
  });

  it("has nothing to apply while the box is empty", () => {
    render(<CouponBox applied={null} onApplied={onApplied} onRemoved={onRemoved} />);

    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it("shows the code in use and lets the customer take it off again", () => {
    render(<CouponBox applied={tenPercentOff} onApplied={onApplied} onRemoved={onRemoved} />);

    expect(screen.getByText("WELCOME10 applied")).toBeInTheDocument();
    expect(screen.getByText("10% off your first order")).toBeInTheDocument();
    expect(screen.queryByLabelText("Discount code")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove the code WELCOME10" }));

    expect(onRemoved).toHaveBeenCalledTimes(1);
  });
});
