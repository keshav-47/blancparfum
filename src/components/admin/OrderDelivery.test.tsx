import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrderDelivery from "@/components/admin/OrderDelivery";
import type { Order, Shipment } from "@/types";

const api = vi.hoisted(() => ({
  fetchShipment: vi.fn(),
  saveTrackingDetails: vi.fn(),
  addDeliveryUpdate: vi.fn(),
  removeTrackingDetails: vi.fn(),
  fetchCourierStatus: vi.fn(),
  fetchCourierBooking: vi.fn(),
}));
vi.mock("@/api/shipmentApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/shipmentApi")>()),
  ...api,
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const paidOrder: Order = {
  id: "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11",
  date: "2026-12-01",
  status: "processing",
  fulfillmentType: "delivery",
  items: [{ productId: "p-oud-noir", name: "Oud Noir", size: 50, quantity: 1, price: 3999 }],
  total: 3999,
  customerName: "Priya Sharma",
  deliveryAddress: { street: "12 Lake Road", city: "Jaipur", state: "Rajasthan", zip: "302001", country: "India" },
};

const withCourier: Shipment = {
  source: "manual",
  status: "picked_up",
  courierName: "Delhivery",
  trackingNumber: "1490817734225",
  trackingUrl: null,
  statusDetail: "Handed to Delhivery",
  expectedDelivery: null,
  lastUpdateAt: new Date(2026, 11, 1, 11, 0).toISOString(),
  events: [{ status: "picked_up", description: "Handed to Delhivery", location: null, occurredAt: new Date(2026, 11, 1, 11, 0).toISOString() }],
};

const onChanged = vi.fn();
const lastToast = () => toast.mock.calls.at(-1)?.[0];

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  // A store that has not connected Shiprocket: couriers are arranged by hand, as these tests describe.
  // Booking through Shiprocket has its own tests in CourierBooking.test.tsx.
  api.fetchCourierStatus.mockResolvedValue({
    configured: false, connected: false, problem: "Shiprocket is not set up on the server yet.",
    pickupName: null, pickupCity: null, pickupPincode: null, pickupPhoneVerified: null, walletBalance: null,
    weightKg: 0.5, lengthCm: 15, breadthCm: 12, heightCm: 8, updatesArrive: false,
    booksByItself: false, booksByItselfUpTo: null, notBookedBecause: null,
  });
  api.fetchCourierBooking.mockResolvedValue(null);
  toast.mockReset();
  onChanged.mockReset();
});

describe("the delivery card of an order in the admin", () => {
  it("shows where the parcel goes and offers the tracking form for a paid order without one", async () => {
    api.fetchShipment.mockResolvedValue(null);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(screen.getByText("12 Lake Road, Jaipur, Rajasthan 302001")).toBeInTheDocument();
    expect(await screen.findByLabelText("Courier")).toBeInTheDocument();
    expect(screen.getByLabelText(/courier already has the parcel/i)).toBeChecked();
  });

  it("saves the tracking details and tells the page the order may have changed", async () => {
    api.fetchShipment.mockResolvedValue(null);
    api.saveTrackingDetails.mockResolvedValue(withCourier);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.change(await screen.findByLabelText("Courier"), { target: { value: " Delhivery " } });
    fireEvent.change(screen.getByLabelText("Tracking number"), { target: { value: "1490817734225" } });
    fireEvent.click(screen.getByRole("button", { name: /save tracking details/i }));

    expect(await screen.findByText("Handed to Delhivery")).toBeInTheDocument();
    expect(api.saveTrackingDetails).toHaveBeenCalledWith(paidOrder.id, {
      courierName: "Delhivery",
      trackingNumber: "1490817734225",
      trackingUrl: undefined,
      handedToCourier: true,
    });
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("refuses a tracking link that is not a web address before sending anything", async () => {
    api.fetchShipment.mockResolvedValue(null);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.change(await screen.findByLabelText("Courier"), { target: { value: "Delhivery" } });
    fireEvent.change(screen.getByLabelText("Tracking number"), { target: { value: "1490817734225" } });
    fireEvent.change(screen.getByLabelText(/tracking link/i), { target: { value: "javascript:alert(1)" } });
    fireEvent.click(screen.getByRole("button", { name: /save tracking details/i }));

    expect(lastToast().title).toMatch(/must start with http/);
    expect(api.saveTrackingDetails).not.toHaveBeenCalled();
  });

  it("shows the reason the server gives when it refuses", async () => {
    api.fetchShipment.mockResolvedValue(null);
    api.saveTrackingDetails.mockRejectedValue({ response: { data: { message: "Only a paid order can be shipped" } } });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.change(await screen.findByLabelText("Courier"), { target: { value: "Delhivery" } });
    fireEvent.change(screen.getByLabelText("Tracking number"), { target: { value: "1490817734225" } });
    fireEvent.click(screen.getByRole("button", { name: /save tracking details/i }));

    await waitFor(() => expect(lastToast()?.title).toBe("Only a paid order can be shipped"));
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("adds a progress update with the note and place the admin typed", async () => {
    api.fetchShipment.mockResolvedValue(withCourier);
    api.addDeliveryUpdate.mockResolvedValue({
      ...withCourier,
      status: "in_transit",
      events: [{ status: "in_transit", description: "Reached Jaipur hub", location: "Jaipur", occurredAt: new Date(2026, 11, 2, 16, 10).toISOString() }, ...withCourier.events],
    });
    render(<OrderDelivery order={{ ...paidOrder, status: "shipped" }} onChanged={onChanged} />);

    fireEvent.change(await screen.findByLabelText("Note"), { target: { value: "Reached Jaipur hub" } });
    fireEvent.change(screen.getByLabelText("Place"), { target: { value: "Jaipur" } });
    fireEvent.click(screen.getByRole("button", { name: /add update/i }));

    expect(await screen.findByText("Reached Jaipur hub")).toBeInTheDocument();
    expect(api.addDeliveryUpdate).toHaveBeenCalledWith(paidOrder.id, { status: "in_transit", note: "Reached Jaipur hub", location: "Jaipur" });
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("offers no further updates once the parcel is delivered", async () => {
    api.fetchShipment.mockResolvedValue({ ...withCourier, status: "delivered" });
    render(<OrderDelivery order={{ ...paidOrder, status: "delivered" }} onChanged={onChanged} />);

    expect(await screen.findByText("Handed to Delhivery")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add update/i })).not.toBeInTheDocument();
  });

  it("does not start a correction with the handed-over box ticked, so a typo fix cannot ship the order", async () => {
    api.fetchShipment.mockResolvedValue({ ...withCourier, status: "awaiting_pickup" });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.click(await screen.findByRole("button", { name: /edit tracking details/i }));

    expect(screen.getByLabelText("Tracking number")).toHaveValue("1490817734225");
    expect(screen.getByLabelText(/courier already has the parcel/i)).not.toBeChecked();
  });

  it("has nothing to ship, and nothing to look up, for an order collected at the store", () => {
    render(<OrderDelivery order={{ ...paidOrder, fulfillmentType: "in_store", deliveryAddress: null }} onChanged={onChanged} />);

    expect(screen.getByText(/collected at the store/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Courier")).not.toBeInTheDocument();
    expect(api.fetchShipment).not.toHaveBeenCalled();
  });

  it("explains why an unpaid order cannot get tracking details", async () => {
    api.fetchShipment.mockResolvedValue(null);
    render(<OrderDelivery order={{ ...paidOrder, status: "pending" }} onChanged={onChanged} />);

    expect(await screen.findByText(/once an order is paid/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Courier")).not.toBeInTheDocument();
  });
});
