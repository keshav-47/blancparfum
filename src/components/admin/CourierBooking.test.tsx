import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrderDelivery from "@/components/admin/OrderDelivery";
import type { CourierBooking, CourierPlatform, CourierQuote, CourierStatus, Order, Shipment } from "@/types";

const api = vi.hoisted(() => ({
  fetchShipment: vi.fn(),
  removeTrackingDetails: vi.fn(),
  fetchCourierStatus: vi.fn(),
  fetchCourierQuotes: vi.fn(),
  bookCourier: vi.fn(),
  fetchCourierBooking: vi.fn(),
  requestCourierPickup: vi.fn(),
  makeCourierLabel: vi.fn(),
  refreshCourierTracking: vi.fn(),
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

const shiprocket: CourierPlatform = {
  id: "shiprocket", name: "Shiprocket", configured: true, enabled: true, connected: true, problem: null,
  pickupName: "Primary", pickupCity: "Patiala", pickupPincode: "140401", pickupPhoneVerified: true, walletBalance: 500,
  updatesArrive: true,
};

const connected: CourierStatus = {
  configured: true, connected: true, problem: null, platforms: [shiprocket],
  weightKg: 0.5, lengthCm: 15, breadthCm: 12, heightCm: 8,
  booksByItself: false, booksByItselfUpTo: null, notBookedBecause: null,
};

const viaShiprocket = { platform: "shiprocket", platformName: "Shiprocket" };

// As the server sends them: cheapest first, and the cheapest one flies
// As on a plan where Shiprocket adds nothing to the freight
const quotes: CourierQuote[] = [
  { ...viaShiprocket, courierId: "1", name: "Blue Dart Air", rate: 48, freight: 48, insurance: 0, whatsapp: 0, days: 1, surface: false, rating: 4.7 },
  { ...viaShiprocket, courierId: "43", name: "Delhivery Surface", rate: 54, freight: 54, insurance: 0, whatsapp: 0, days: 4, surface: true, rating: 4.9 },
  { ...viaShiprocket, courierId: "225", name: "India Post", rate: 123.9, freight: 123.9, insurance: 0, whatsapp: 0, days: 8, surface: true, rating: null },
];

const usualParcel = { weightKg: 0.5, lengthCm: 15, breadthCm: 12, heightCm: 8 };

const bookedParcel: Shipment = {
  source: "shiprocket",
  status: "awaiting_pickup",
  courierName: "Delhivery Surface",
  trackingNumber: "19041424751540",
  trackingUrl: "https://shiprocket.co/tracking/19041424751540",
  statusDetail: "Packed and waiting for Delhivery Surface to collect",
  expectedDelivery: null,
  lastUpdateAt: new Date(2026, 11, 1, 11, 0).toISOString(),
  events: [{ status: "awaiting_pickup", description: "Packed and waiting for Delhivery Surface to collect", location: null, occurredAt: new Date(2026, 11, 1, 11, 0).toISOString() }],
};

const booking: CourierBooking = {
  provider: "shiprocket",
  providerName: "Shiprocket",
  reference: "5B0C6F4E",
  courierName: "Delhivery Surface",
  trackingNumber: "19041424751540",
  quotedRate: 54,
  labelUrl: "https://labels.example.test/shipping-label-8001.pdf",
  pickupRequested: true,
  pickupScheduledFor: new Date(2026, 11, 2, 14, 0).toISOString(),
  pickupNote: "Reference No: 194_TEST",
  bookedAt: new Date(2026, 11, 1, 11, 0).toISOString(),
  automatic: false,
};

const onChanged = vi.fn();
const lastToast = () => toast.mock.calls.at(-1)?.[0];
const confirming = (answer: boolean) => vi.spyOn(window, "confirm").mockReturnValue(answer);

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.fetchShipment.mockResolvedValue(null);
  api.fetchCourierStatus.mockResolvedValue(connected);
  api.fetchCourierQuotes.mockResolvedValue({ quotes, problems: [] });
  api.fetchCourierBooking.mockResolvedValue(booking);
  toast.mockReset();
  onChanged.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const seePrices = async () => {
  fireEvent.click(await screen.findByRole("button", { name: /see courier prices/i }));
  await screen.findByRole("radiogroup", { name: "Couriers" });
};

describe("booking a courier for an order through the shipping platforms", () => {
  it("offers to book one when Shiprocket is connected, with the hand-typed form a click away", async () => {
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText("Book a courier")).toBeInTheDocument();
    expect(screen.getByText(/Shiprocket: collected from Patiala 140401/)).toHaveTextContent("wallet ₹500");
    expect(screen.getByLabelText("Weight (kg)")).toHaveValue("0.5");
    expect(screen.queryByLabelText("Tracking number")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /arranged the courier yourself/i }));

    expect(screen.getByLabelText("Tracking number")).toBeInTheDocument();
  });

  it("asks about this order, so the form starts from the parcel estimated for what is in it", async () => {
    api.fetchCourierStatus.mockResolvedValue({ ...connected, weightKg: 0.7, lengthCm: 20, breadthCm: 15, heightCm: 10 });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByLabelText("Weight (kg)")).toHaveValue("0.7");
    expect(screen.getByLabelText("Length (cm)")).toHaveValue("20");
    expect(api.fetchCourierStatus).toHaveBeenCalledWith(paidOrder.id);
  });

  it("says why the store did not book a courier by itself, above the form that lets the admin do it", async () => {
    api.fetchCourierStatus.mockResolvedValue({
      ...connected, booksByItself: true, booksByItselfUpTo: 150,
      notBookedBecause: "The cheapest courier by road (India Post) asks ₹180, more than the ₹150 the store books by itself.",
    });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText(/did not book a courier for this order by itself\. The cheapest courier by road \(India Post\) asks ₹180/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /see courier prices/i })).toBeInTheDocument();
  });

  it("shows what each courier asks and proposes the cheapest one that goes by road", async () => {
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    await seePrices();

    expect(api.fetchCourierQuotes).toHaveBeenCalledWith(paidOrder.id, usualParcel);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    // The cheapest courier flies, and perfume does not
    expect(screen.getByRole("radio", { name: "Blue Dart Air via Shiprocket, ₹48" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Delhivery Surface via Shiprocket, ₹54" })).toBeChecked();
    expect(screen.getByText(/By air · via Shiprocket · about 1 day · rated 4.7/)).toBeInTheDocument();
    expect(screen.getByText("By road · via Shiprocket · about 8 days")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Book Delhivery Surface for ₹54" })).toBeInTheDocument();
  });

  it("proposes nothing where only couriers that fly are offered, and says why", async () => {
    // What Shiprocket answered for a real order: one courier for the pincode, and it flies
    api.fetchCourierQuotes.mockResolvedValue({ quotes: [
      { ...viaShiprocket, courierId: "10", name: "Delhivery Air", rate: 125.72, freight: 125.72, insurance: 0, whatsapp: 0, days: 5, surface: false, rating: 4.8 },
    ], problems: [] });
    const asked = confirming(false);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    await seePrices();

    expect(screen.getByText(/No courier that goes by road serves this pincode/)).toHaveTextContent("not allowed on aircraft");
    expect(screen.getByRole("radio", { name: "Delhivery Air via Shiprocket, ₹125.72" })).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /^Book /i })).not.toBeInTheDocument();

    // Flying it is possible, but only as someone's own decision, and it is said once more before booking
    fireEvent.click(screen.getByRole("radio", { name: "Delhivery Air via Shiprocket, ₹125.72" }));
    fireEvent.click(screen.getByRole("button", { name: "Book Delhivery Air for ₹125.72" }));

    expect(asked).toHaveBeenCalledWith(expect.stringMatching(/This courier FLIES: perfume with alcohol is not allowed on aircraft/));
    expect(api.bookCourier).not.toHaveBeenCalled();
  });

  it("prices each courier at what leaves the wallet and says what Shiprocket adds to the freight", async () => {
    // The store's account on the free plan: Shiprocket's insurance and WhatsApp updates come with every parcel
    api.fetchCourierQuotes.mockResolvedValue({ quotes: [
      { ...viaShiprocket, courierId: "33", name: "Xpressbees Surface", rate: 127.72, freight: 93.72, insurance: 29, whatsapp: 5, days: 5, surface: true, rating: 4 },
    ], problems: [] });
    const asked = confirming(false);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    await seePrices();

    expect(screen.getByRole("radio", { name: "Xpressbees Surface via Shiprocket, ₹127.72" })).toBeChecked();
    expect(screen.getByText(/is ₹93\.72 for the courier/)).toHaveTextContent(
      "₹127.72 is ₹93.72 for the courier + ₹29 Shiprocket insurance + ₹5 Shiprocket's WhatsApp updates to the buyer.");
    fireEvent.click(screen.getByRole("button", { name: "Book Xpressbees Surface for ₹127.72" }));
    expect(asked).toHaveBeenCalledWith("Book Xpressbees Surface through Shiprocket for ₹127.72? The amount is taken from the Shiprocket wallet.");
  });

  it("lists the prices of every platform that is on, and says which did not answer", async () => {
    const delhivery: CourierPlatform = {
      ...shiprocket, id: "delhivery", name: "Delhivery", pickupName: "Home", pickupCity: "Meerut", pickupPincode: "250002",
      pickupPhoneVerified: null, walletBalance: null, updatesArrive: false,
    };
    api.fetchCourierStatus.mockResolvedValue({ ...connected, platforms: [delhivery, shiprocket] });
    api.fetchCourierQuotes.mockResolvedValue({
      quotes: [
        { platform: "delhivery", platformName: "Delhivery", courierId: "surface", name: "Delhivery Surface", rate: 68.94, freight: 68.94,
          insurance: 0, whatsapp: 0, days: null, surface: true, rating: null },
        { ...viaShiprocket, courierId: "43", name: "Delhivery Surface", rate: 88, freight: 54, insurance: 29, whatsapp: 5, days: 4, surface: true, rating: 4.9 },
      ],
      problems: ["Some other platform: could not be reached"],
    });
    const asked = confirming(false);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText(/Delhivery: collected from Meerut 250002/)).toBeInTheDocument();
    await seePrices();

    // The same courier through two platforms is two choices, each with its own price
    expect(screen.getByRole("radio", { name: "Delhivery Surface via Delhivery, ₹68.94" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Delhivery Surface via Shiprocket, ₹88" })).not.toBeChecked();
    expect(screen.getByText("Some other platform: could not be reached")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Book Delhivery Surface for ₹68.94" }));
    expect(asked).toHaveBeenCalledWith("Book Delhivery Surface through Delhivery for ₹68.94? The amount is taken from the Delhivery wallet.");
  });

  it("books nothing until the admin has confirmed the courier and its price", async () => {
    const asked = confirming(false);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);
    await seePrices();

    fireEvent.click(screen.getByRole("button", { name: "Book Delhivery Surface for ₹54" }));

    expect(asked).toHaveBeenCalledWith("Book Delhivery Surface through Shiprocket for ₹54? The amount is taken from the Shiprocket wallet.");
    expect(api.bookCourier).not.toHaveBeenCalled();
  });

  it("books the chosen courier for the parcel as it was priced, and shows its tracking number and label", async () => {
    confirming(true);
    api.bookCourier.mockResolvedValue({ shipment: bookedParcel, booking, warnings: [] });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);
    await seePrices();

    fireEvent.click(screen.getByRole("radio", { name: "India Post via Shiprocket, ₹123.90" }));
    fireEvent.click(screen.getByRole("button", { name: "Book India Post for ₹123.90" }));

    expect(await screen.findByText("19041424751540")).toBeInTheDocument();
    expect(api.bookCourier).toHaveBeenCalledWith(paidOrder.id, quotes[2], usualParcel);
    expect(lastToast()).toMatchObject({ title: "Delhivery Surface booked", description: "Tracking number 19041424751540" });
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("link", { name: /print the label/i }))
      .toHaveAttribute("href", "https://labels.example.test/shipping-label-8001.pdf");
  });

  it("says what was left undone when the courier is booked but its pickup or label is not", async () => {
    confirming(true);
    api.bookCourier.mockResolvedValue({
      shipment: bookedParcel,
      booking: { ...booking, pickupRequested: false, labelUrl: null },
      warnings: ["The courier is booked, but no pickup was scheduled: Pickup address is not verified."],
    });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);
    await seePrices();

    fireEvent.click(screen.getByRole("button", { name: "Book Delhivery Surface for ₹54" }));

    await waitFor(() => expect(lastToast()?.description).toMatch(/no pickup was scheduled/));
    expect(lastToast().variant).toBe("destructive");
    expect(await screen.findByText("19041424751540")).toBeInTheDocument();
  });

  it("forgets the prices when the parcel's weight changes, because they were for another parcel", async () => {
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);
    await seePrices();

    fireEvent.change(screen.getByLabelText("Weight (kg)"), { target: { value: "1.2" } });

    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /see courier prices/i }));
    await screen.findByRole("radiogroup", { name: "Couriers" });
    expect(api.fetchCourierQuotes).toHaveBeenLastCalledWith(paidOrder.id, { ...usualParcel, weightKg: 1.2 });
  });

  it("asks for no prices for a parcel without a weight", async () => {
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.change(await screen.findByLabelText("Weight (kg)"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /see courier prices/i }));

    expect(lastToast().title).toMatch(/weight and its three sizes/);
    expect(api.fetchCourierQuotes).not.toHaveBeenCalled();
  });

  it("warns when the wallet holds less than the courier asks, and when the pickup phone is unverified", async () => {
    api.fetchCourierStatus.mockResolvedValue({ ...connected, platforms: [{ ...shiprocket, walletBalance: 20, pickupPhoneVerified: false }] });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText(/phone number is not verified in Shiprocket/)).toBeInTheDocument();
    await seePrices();

    expect(screen.getByText(/wallet holds less than this courier asks/)).toBeInTheDocument();
  });

  it("says why couriers cannot be booked when Shiprocket refuses the store, and keeps the hand-typed form", async () => {
    api.fetchCourierStatus.mockResolvedValue({
      ...connected, connected: false, problem: "Shiprocket did not accept the API user's email and password",
      platforms: [{ ...shiprocket, connected: false, problem: "Shiprocket did not accept the API user's email and password",
        pickupCity: null, pickupPincode: null, walletBalance: null }],
    });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText(/cannot be booked right now\. Shiprocket did not accept/)).toBeInTheDocument();
    expect(screen.getByLabelText("Tracking number")).toBeInTheDocument();
    expect(screen.queryByText("Book a courier")).not.toBeInTheDocument();
  });

  it("shows the server's reason when a booking is refused", async () => {
    confirming(true);
    api.bookCourier.mockRejectedValue({ response: { data: { message: "The courier could not be booked: Wallet balance is low." } } });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);
    await seePrices();

    fireEvent.click(screen.getByRole("button", { name: "Book Delhivery Surface for ₹54" }));

    await waitFor(() => expect(lastToast()?.title).toBe("The courier could not be booked: Wallet balance is low."));
    expect(onChanged).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Book Delhivery Surface for ₹54" })).toBeEnabled();
  });
});

describe("an order whose courier was booked through Shiprocket", () => {
  beforeEach(() => {
    api.fetchShipment.mockResolvedValue(bookedParcel);
  });

  it("shows the label, the pickup and Shiprocket's number for the order", async () => {
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText("Booked through Shiprocket")).toBeInTheDocument();
    expect(screen.getByText("5B0C6F4E")).toBeInTheDocument();
    expect(screen.getByText(/quoted ₹54/)).toBeInTheDocument();
    expect(screen.getByText(/has been asked to collect the parcel, expected 2 Dec, 2:00 pm/)).toBeInTheDocument();
    expect(screen.getByText("Reference No: 194_TEST")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /print the label/i })).toHaveAttribute("target", "_blank");
    // The tracking number is the courier's own: there is nothing to correct by hand
    expect(screen.queryByRole("button", { name: /edit tracking details/i })).not.toBeInTheDocument();
    expect(api.fetchCourierStatus).not.toHaveBeenCalled();
  });

  it("says when the store booked the courier by itself", async () => {
    api.fetchCourierBooking.mockResolvedValue({ ...booking, automatic: true });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText("Booked by the store itself, through Shiprocket")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /print the label/i })).toBeInTheDocument();
  });

  it("asks the courier to come when that did not work at the time of booking", async () => {
    api.fetchCourierBooking.mockResolvedValue({ ...booking, pickupRequested: false, pickupScheduledFor: null, pickupNote: null });
    api.requestCourierPickup.mockResolvedValue(booking);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText(/has not been asked to collect the parcel yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Request pickup" }));

    expect(await screen.findByText(/has been asked to collect the parcel, expected/)).toBeInTheDocument();
    expect(api.requestCourierPickup).toHaveBeenCalledWith(paidOrder.id);
    expect(screen.queryByRole("button", { name: "Request pickup" })).not.toBeInTheDocument();
  });

  it("makes the label when there is none yet", async () => {
    api.fetchCourierBooking.mockResolvedValue({ ...booking, labelUrl: null });
    api.makeCourierLabel.mockResolvedValue(booking);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.click(await screen.findByRole("button", { name: "Get label" }));

    expect(await screen.findByRole("link", { name: /print the label/i }))
      .toHaveAttribute("href", "https://labels.example.test/shipping-label-8001.pdf");
  });

  it("never turns a label address that is not a web address into a link", async () => {
    api.fetchCourierBooking.mockResolvedValue({ ...booking, labelUrl: "javascript:alert(1)" });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    expect(await screen.findByText("Booked through Shiprocket")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /print the label/i })).not.toBeInTheDocument();
  });

  it("asks Shiprocket for news and shows what came back", async () => {
    api.refreshCourierTracking.mockResolvedValue({
      ...bookedParcel,
      status: "picked_up",
      events: [{ status: "picked_up", description: "Picked up by the courier", location: "Patiala", occurredAt: new Date(2026, 11, 2, 15, 0).toISOString() }, ...bookedParcel.events],
    });
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.click(await screen.findByRole("button", { name: "Check for news" }));

    expect(await screen.findByText("Picked up by the courier")).toBeInTheDocument();
    expect(api.refreshCourierTracking).toHaveBeenCalledWith(paidOrder.id);
    // The courier has it now: asking for a pickup is over, and so is cancelling the booking from here
    expect(screen.queryByText(/asked to collect the parcel/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel the courier booking|remove tracking details/i })).not.toBeInTheDocument();
  });

  it("cancels the courier booking only after saying what that does", async () => {
    const asked = confirming(true);
    api.removeTrackingDetails.mockResolvedValue(undefined);
    render(<OrderDelivery order={paidOrder} onChanged={onChanged} />);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel the courier booking" }));

    await waitFor(() => expect(api.removeTrackingDetails).toHaveBeenCalledWith(paidOrder.id));
    expect(asked).toHaveBeenCalledWith(expect.stringMatching(/Cancel the courier booked for this order\? The platform returns the freight/));
    await waitFor(() => expect(lastToast()?.title).toBe("Courier booking cancelled"));
    // Back to an order that needs a courier
    expect(await screen.findByText("Book a courier")).toBeInTheDocument();
  });

  it("offers nothing to do with the courier once the parcel is delivered", async () => {
    api.fetchShipment.mockResolvedValue({ ...bookedParcel, status: "delivered" });
    render(<OrderDelivery order={{ ...paidOrder, status: "delivered" }} onChanged={onChanged} />);

    expect(await screen.findByRole("link", { name: /print the label/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check for news" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /label again|get label/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove tracking details" })).toBeInTheDocument();
  });
});
