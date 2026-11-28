import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrderCancellation from "@/components/admin/OrderCancellation";
import type { Order } from "@/types";

// The requests themselves are the server's business; here it is what the admin is shown and what is asked for.
const requests = vi.hoisted(() => ({
  cancelOrder: vi.fn((asked: unknown) => ({ request: "cancel", asked })),
  refundOrder: vi.fn((asked: unknown) => ({ request: "refund", asked })),
  fetchAdminOrders: vi.fn(() => ({ request: "reload" })),
}));
vi.mock("@/store/slices/adminSlice", () => requests);

const dispatch = vi.hoisted(() => vi.fn());
vi.mock("@/store/hooks", () => ({ useAppDispatch: () => dispatch }));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const paidOrder: Order = {
  id: "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11",
  date: "2026-12-01",
  status: "processing",
  fulfillmentType: "delivery",
  items: [{ productId: "p-oud-noir", name: "Oud Noir", size: 50, quantity: 1, price: 3999 }],
  subtotal: 3999,
  discount: 0,
  total: 3999,
  paid: true,
  customerName: "Priya Sharma",
};

const lastToast = () => toast.mock.calls.at(-1)?.[0];
const theServerAnswers = () => dispatch.mockImplementation(() => ({ unwrap: () => Promise.resolve(paidOrder) }));
const theServerRefusesWith = (reason: string) =>
  dispatch.mockImplementation((action: { request: string }) => ({
    unwrap: () => (action.request === "reload" ? Promise.resolve([]) : Promise.reject(reason)),
  }));

beforeEach(() => {
  Object.values(requests).forEach((request) => request.mockClear());
  dispatch.mockReset();
  toast.mockReset();
  theServerAnswers();
});

describe("cancelling and refunding an order in the admin", () => {
  it("cancels a paid order with the refund and the restock ticked, and says how much goes back", async () => {
    render(<OrderCancellation order={paidOrder} />);

    fireEvent.click(screen.getByRole("button", { name: /cancel order/i }));

    expect(screen.getByLabelText(/Refund ₹3,999 to the customer/)).toBeChecked();
    expect(screen.getByLabelText(/Put the items back in stock/)).toBeChecked();
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: "The bottle was damaged in our studio" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel and refund ₹3,999" }));

    await waitFor(() => expect(lastToast()).toEqual({ title: "Order cancelled and ₹3,999 refunded" }));
    expect(requests.cancelOrder).toHaveBeenCalledWith({
      id: paidOrder.id,
      refund: true,
      restock: true,
      reason: "The bottle was damaged in our studio",
    });
    expect(requests.refundOrder).not.toHaveBeenCalled();
  });

  it("keeps the payment when the refund is unticked, and the button says so", async () => {
    render(<OrderCancellation order={paidOrder} />);
    fireEvent.click(screen.getByRole("button", { name: /cancel order/i }));

    fireEvent.click(screen.getByLabelText(/Refund ₹3,999 to the customer/));
    fireEvent.click(screen.getByLabelText(/Put the items back in stock/));
    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));

    await waitFor(() => expect(lastToast()).toEqual({ title: "Order cancelled" }));
    expect(requests.cancelOrder).toHaveBeenCalledWith({ id: paidOrder.id, refund: false, restock: false, reason: "" });
  });

  it("offers no refund for a checkout that was never paid for", async () => {
    render(<OrderCancellation order={{ ...paidOrder, status: "pending", paid: false }} />);

    fireEvent.click(screen.getByRole("button", { name: /cancel order/i }));

    expect(screen.queryByLabelText(/Refund/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/back in stock/)).not.toBeInTheDocument();
    expect(screen.getByText(/moves no money, and the customer is not emailed/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));

    await waitFor(() => expect(requests.cancelOrder).toHaveBeenCalledWith({ id: paidOrder.id, refund: false, restock: false, reason: "" }));
  });

  it("refunds a delivered order, leaving the stock alone unless the perfume is coming back", async () => {
    render(<OrderCancellation order={{ ...paidOrder, status: "delivered" }} />);

    expect(screen.queryByRole("button", { name: /cancel order/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Refund ₹3,999/ }));

    expect(screen.getByText(/A refund cannot be undone/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Put the items back in stock/)).not.toBeChecked();
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: "Arrived damaged" } });
    fireEvent.click(screen.getByRole("button", { name: "Refund ₹3,999" }));

    await waitFor(() => expect(lastToast()).toEqual({ title: "₹3,999 refunded" }));
    expect(requests.refundOrder).toHaveBeenCalledWith({ id: paidOrder.id, restock: false, reason: "Arrived damaged" });
    expect(requests.cancelOrder).not.toHaveBeenCalled();
  });

  it("can refund later an order that was cancelled without one", () => {
    render(<OrderCancellation order={{ ...paidOrder, status: "cancelled" }} />);

    expect(screen.getByText(/cancelled without a refund/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Refund ₹3,999/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel order/i })).not.toBeInTheDocument();
  });

  it("shows a refund that was made, with its reason, and offers nothing more", () => {
    render(
      <OrderCancellation
        order={{
          ...paidOrder,
          status: "cancelled",
          paid: false,
          refundedAmount: 3999,
          refundedAt: new Date(2026, 11, 2, 14, 5).toISOString(),
          cancelReason: "The bottle was damaged in our studio",
        }}
      />,
    );

    expect(screen.getByText("₹3,999 refunded")).toBeInTheDocument();
    expect(screen.getByText(/on 02 Dec 2026, 14:05/)).toBeInTheDocument();
    expect(screen.getByText(/The bottle was damaged in our studio/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows Razorpay's reason when a refund is refused, says nothing was changed, and reloads the order as it now is", async () => {
    // What Razorpay really answered in test mode for a payment made through a bank that was having trouble
    theServerRefusesWith("Razorpay did not accept the refund: invalid request sent");
    render(<OrderCancellation order={paidOrder} />);

    fireEvent.click(screen.getByRole("button", { name: /cancel order/i }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel and refund ₹3,999" }));

    await waitFor(() => expect(lastToast()).toMatchObject({
      title: "Razorpay did not accept the refund: invalid request sent",
      variant: "destructive",
    }));
    expect(lastToast().description).toMatch(/Nothing was changed/);
    expect(lastToast().description).toMatch(/refund the payment in the Razorpay dashboard and then press Refund here/);
    expect(requests.fetchAdminOrders).toHaveBeenCalledTimes(1);
  });

  it("adds no advice about Razorpay to a refusal that has nothing to do with it", async () => {
    theServerRefusesWith("This order is already cancelled");
    render(<OrderCancellation order={paidOrder} />);

    fireEvent.click(screen.getByRole("button", { name: /cancel order/i }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel and refund ₹3,999" }));

    await waitFor(() => expect(lastToast()).toEqual({ title: "This order is already cancelled", variant: "destructive" }));
  });
});
