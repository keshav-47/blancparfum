import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TrackOrder from "@/pages/TrackOrder";
import type { FollowedOrder } from "@/types";

const api = vi.hoisted(() => ({ fetchFollowedOrder: vi.fn() }));
vi.mock("@/api/whatsappApi", () => api);

// The page is what is under test; the site's header, footer and document head are not
vi.mock("@/components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/SEO", () => ({ default: () => null }));

const ORDER = "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11";

const shipped: FollowedOrder = {
  reference: "5B0C6F4E",
  placedAt: new Date(2026, 10, 28, 12, 0).toISOString(),
  status: "shipped",
  fulfillmentType: "delivery",
  refunded: false,
  items: [{ name: "Oud Noir", size: 50, quantity: 2 }],
  shipment: {
    source: "manual",
    status: "out_for_delivery",
    courierName: "Delhivery",
    trackingNumber: "1490817734225",
    trackingUrl: "https://track.example.test/1490817734225",
    statusDetail: "Out for delivery",
    expectedDelivery: null,
    lastUpdateAt: new Date(2026, 11, 1, 9, 0).toISOString(),
    events: [
      { status: "out_for_delivery", description: "Out for delivery", location: "Jaipur", occurredAt: new Date(2026, 11, 1, 9, 0).toISOString() },
      { status: "picked_up", description: "Handed to Delhivery", location: null, occurredAt: new Date(2026, 10, 29, 11, 0).toISOString() },
    ],
  },
};

const open = () =>
  render(
    <MemoryRouter initialEntries={[`/track/${ORDER}`]}>
      <Routes><Route path="/track/:orderId" element={<TrackOrder />} /></Routes>
    </MemoryRouter>,
  );

// In braces on purpose: a function returned from beforeEach is run again as the test's clean-up
beforeEach(() => {
  api.fetchFollowedOrder.mockReset();
});

describe("the page a WhatsApp message's button opens", () => {
  it("shows where the parcel is, its history and what is in the order", async () => {
    api.fetchFollowedOrder.mockResolvedValue(shipped);
    open();

    expect(await screen.findByRole("heading", { name: "Order #5B0C6F4E" })).toBeInTheDocument();
    expect(api.fetchFollowedOrder).toHaveBeenCalledWith(ORDER);
    expect(screen.getByText("Placed on 28 November 2026")).toBeInTheDocument();
    expect(screen.getByText("Delhivery · 1490817734225")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /track on courier site/i })).toHaveAttribute("href", "https://track.example.test/1490817734225");
    expect(screen.getByText("Handed to Delhivery")).toBeInTheDocument();
    expect(screen.getByText("Oud Noir")).toBeInTheDocument();
    expect(screen.getByText("× 2")).toBeInTheDocument();

    const steps = screen.getByRole("list", { name: "Delivery progress" });
    expect(steps.querySelector('[aria-current="step"]')).toHaveTextContent("Out for delivery");
  });

  it("says the order is being prepared while it has no courier yet", async () => {
    api.fetchFollowedOrder.mockResolvedValue({ ...shipped, status: "processing", shipment: null });
    open();

    expect(await screen.findByText("We are preparing this order. Tracking details will appear here once it ships.")).toBeInTheDocument();
  });

  it("says a cancelled order was refunded when it was", async () => {
    api.fetchFollowedOrder.mockResolvedValue({ ...shipped, status: "cancelled", refunded: true, shipment: null });
    open();

    expect(await screen.findByText(/This order was cancelled and refunded/)).toBeInTheDocument();
    expect(screen.getByText("Cancelled · Refunded")).toBeInTheDocument();
  });

  it("says so when the link leads to no order", async () => {
    api.fetchFollowedOrder.mockRejectedValue({ response: { status: 404 } });
    open();

    expect(await screen.findByRole("heading", { name: "Order not found" })).toBeInTheDocument();
  });

  it("offers to try again when the server could not be reached, which is not the same as no such order", async () => {
    api.fetchFollowedOrder.mockRejectedValue(new Error("Network Error"));
    open();

    expect(await screen.findByRole("heading", { name: "We could not load this order" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
