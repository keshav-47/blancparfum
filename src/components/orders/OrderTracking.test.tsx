import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrderTracking from "@/components/orders/OrderTracking";
import type { Order, ShipmentSummary } from "@/types";

const api = vi.hoisted(() => ({ fetchOrderTracking: vi.fn() }));
vi.mock("@/api/shipmentApi", () => api);

const inTransit: ShipmentSummary = {
  status: "in_transit",
  courierName: "Delhivery",
  trackingNumber: "1490817734225",
  trackingUrl: "https://www.delhivery.com/track/package/1490817734225",
  statusDetail: "Reached Jaipur hub",
  expectedDelivery: null,
  lastUpdateAt: new Date(2026, 11, 2, 16, 10).toISOString(),
};

const order = (overrides: Partial<Order> = {}): Order => ({
  id: "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11",
  date: "2026-12-01",
  status: "shipped",
  fulfillmentType: "delivery",
  items: [{ productId: "p-oud-noir", name: "Oud Noir", size: 50, quantity: 1, price: 3999 }],
  total: 3999,
  shipment: inTransit,
  ...overrides,
});

beforeEach(() => {
  api.fetchOrderTracking.mockReset();
});

describe("what a customer sees about the delivery of an order", () => {
  it("shows the step reached, who carries the parcel and where to follow it", () => {
    render(<OrderTracking order={order()} />);

    expect(screen.getByText("In transit")).toBeInTheDocument();
    expect(screen.getByText("Shipped").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("Delhivery · 1490817734225")).toBeInTheDocument();
    expect(screen.getByText("Latest: Reached Jaipur hub · 2 Dec, 4:10 pm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /track on courier site/i }))
      .toHaveAttribute("href", "https://www.delhivery.com/track/package/1490817734225");
  });

  it("never turns a tracking link that is not a web address into a link", () => {
    render(<OrderTracking order={order({ shipment: { ...inTransit, trackingUrl: "javascript:alert(1)" } })} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Delhivery · 1490817734225")).toBeInTheDocument();
  });

  it("explains a parcel that is coming back instead of showing steps it will not reach", () => {
    render(<OrderTracking order={order({ shipment: { ...inTransit, status: "returning" } })} />);

    expect(screen.getByText(/coming back to us/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Delivery progress")).not.toBeInTheDocument();
  });

  it("says the order is being prepared while a paid order has no tracking details yet", () => {
    render(<OrderTracking order={order({ status: "processing", shipment: null })} />);

    expect(screen.getByText(/We are preparing your order/)).toBeInTheDocument();
  });

  it("shows nothing for an order collected at the store", () => {
    const { container } = render(<OrderTracking order={order({ fulfillmentType: "in_store", shipment: null })} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("loads the full history only when the customer asks for it", async () => {
    api.fetchOrderTracking.mockResolvedValue({
      ...inTransit,
      source: "manual",
      events: [
        { status: "in_transit", description: "Reached Jaipur hub", location: "Jaipur", occurredAt: new Date(2026, 11, 2, 16, 10).toISOString() },
        { status: "picked_up", description: "Handed to Delhivery", location: null, occurredAt: new Date(2026, 11, 1, 11, 0).toISOString() },
      ],
    });
    render(<OrderTracking order={order()} />);
    expect(api.fetchOrderTracking).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /show delivery history/i }));

    expect(await screen.findByText("Handed to Delhivery")).toBeInTheDocument();
    expect(screen.getByText("Jaipur · 2 Dec, 4:10 pm")).toBeInTheDocument();
    expect(api.fetchOrderTracking).toHaveBeenCalledWith("5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11");
  });

  it("says so when the history cannot be loaded", async () => {
    api.fetchOrderTracking.mockRejectedValue(new Error("Network Error"));
    render(<OrderTracking order={order()} />);

    fireEvent.click(screen.getByRole("button", { name: /show delivery history/i }));

    expect(await screen.findByText(/Could not load the history/)).toBeInTheDocument();
  });
});
