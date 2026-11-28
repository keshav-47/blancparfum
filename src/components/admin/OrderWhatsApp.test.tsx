import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrderWhatsApp from "@/components/admin/OrderWhatsApp";
import type { Order, WhatsAppMessage, WhatsAppOrderChat } from "@/types";

const api = vi.hoisted(() => ({ fetchOrderChat: vi.fn(), writeAboutOrder: vi.fn(), fetchAttachment: vi.fn(), uploadPicture: vi.fn() }));
vi.mock("@/api/whatsappApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/whatsappApi")>()),
  ...api,
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const order: Order = {
  id: "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11",
  date: "2026-12-01",
  status: "processing",
  fulfillmentType: "delivery",
  items: [{ productId: "p-oud-noir", name: "Oud Noir", size: 50, quantity: 1, price: 3999 }],
  total: 3999,
  customerName: "Priya Sharma",
};

const message = (changes: Partial<WhatsAppMessage>): WhatsAppMessage => ({
  id: "m-1",
  fromCustomer: false,
  kind: "ORDER_CONFIRMED",
  text: "Hello Priya, thank you for your order at BLANC PARFUM.",
  status: "delivered",
  problem: null,
  hasAttachment: false,
  attachmentType: null,
  orderId: order.id,
  at: new Date(2026, 11, 1, 11, 0).toISOString(),
  ...changes,
});

const chat = (changes: Partial<WhatsAppOrderChat>): WhatsAppOrderChat => ({
  phone: "919876543210",
  number: "+91 98765 43210",
  askedToStop: false,
  canAnswerUntil: null,
  sendsAs: "TEMPLATE",
  whyNot: null,
  messages: [message({})],
  ...changes,
});

const show = () => render(<MemoryRouter><OrderWhatsApp order={order} /></MemoryRouter>);
const lastToast = () => toast.mock.calls.at(-1)?.[0];
const photo = new File([new Uint8Array(1200)], "parcel.jpg", { type: "image/jpeg" });
const picked = { id: "1479537139650973", type: "image/jpeg", preview: "blob:preview" };

/** Chooses a picture and waits until WhatsApp has been handed it. */
const addPicture = async () => {
  fireEvent.change(await screen.findByLabelText("Add a picture to this message"), { target: { files: [photo] } });
  await screen.findByAltText("The picture that will be sent");
};

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.uploadPicture.mockResolvedValue({ id: picked.id, type: picked.type });
  toast.mockReset();
  // The test browser has no memory addresses for files
  URL.createObjectURL = vi.fn(() => picked.preview);
  URL.revokeObjectURL = vi.fn();
});

describe("the WhatsApp card of an order in the admin", () => {
  it("shows what the customer was told and links their number to the conversation", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({}));
    show();

    expect(await screen.findByText("Hello Priya, thank you for your order at BLANC PARFUM.")).toBeInTheDocument();
    expect(screen.getByText("Order update")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+91 98765 43210" })).toHaveAttribute("href", "/admin/whatsapp?phone=919876543210");
  });

  it("says a note will go inside the approved wording when the customer has not written lately", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({ sendsAs: "TEMPLATE" }));
    show();

    expect(await screen.findByText(/Goes out inside the approved wording: "Hello Priya, here is a message from BLANC PARFUM about your order #5B0C6F4E/))
      .toBeInTheDocument();
  });

  it("says a note goes out as written, free, while the customer can be answered", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({ sendsAs: "TEXT", canAnswerUntil: new Date(Date.now() + 5 * 3600_000 + 60_000).toISOString() }));
    show();

    expect(await screen.findByText(/Goes out as you write it, free of charge.*\(5 hours left\)/)).toBeInTheDocument();
  });

  it("sends the note and adds it to what is shown", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({}));
    api.writeAboutOrder.mockResolvedValue(message({ id: "m-2", kind: "CUSTOM", text: "Your parcel leaves tomorrow.", status: "queued" }));
    show();

    fireEvent.change(await screen.findByLabelText("Message about this order"), { target: { value: "  Your parcel leaves tomorrow.  " } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    await waitFor(() => expect(api.writeAboutOrder).toHaveBeenCalledWith(order.id, "Your parcel leaves tomorrow.", null));
    expect(await screen.findByText("Your parcel leaves tomorrow.")).toBeInTheDocument();
    expect(screen.getByLabelText("Message about this order")).toHaveValue("");
    expect(lastToast().title).toBe("On its way to the customer");
  });

  it("shows the server's reason when a note is refused, and keeps what was typed", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({}));
    api.writeAboutOrder.mockRejectedValue({ response: { data: { message: "WhatsApp is not connected yet. See WhatsApp, then Setup." } } });
    show();

    fireEvent.change(await screen.findByLabelText("Message about this order"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    await waitFor(() => expect(lastToast()?.title).toBe("WhatsApp is not connected yet. See WhatsApp, then Setup."));
    expect(lastToast().variant).toBe("destructive");
    expect(screen.getByLabelText("Message about this order")).toHaveValue("Hello");
  });

  it("sends a picture on its own to a customer who wrote lately", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({ sendsAs: "TEXT", canAnswerUntil: new Date(Date.now() + 5 * 3600_000).toISOString() }));
    api.writeAboutOrder.mockResolvedValue(message({ id: "m-3", kind: "CUSTOM", text: "[Picture]", status: "queued", hasAttachment: true, attachmentType: "image/jpeg" }));
    show();

    await addPicture();
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    await waitFor(() => expect(api.writeAboutOrder).toHaveBeenCalledWith(order.id, "", picked));
    expect(await screen.findByRole("button", { name: /show the picture/i })).toBeInTheDocument();
    expect(screen.queryByAltText("The picture that will be sent")).not.toBeInTheDocument();
  });

  it("wants the note written too when the picture goes on top of the approved wording", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({ sendsAs: "TEMPLATE" }));
    api.writeAboutOrder.mockResolvedValue(message({ id: "m-4", kind: "CUSTOM", text: "Hello Priya, here is a message…", status: "queued", hasAttachment: true, attachmentType: "image/jpeg" }));
    show();

    await addPicture();

    expect(screen.getByText(/The picture goes on top of that wording, so write the note too/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Message about this order"), { target: { value: "Here is your parcel." } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    await waitFor(() => expect(api.writeAboutOrder).toHaveBeenCalledWith(order.id, "Here is your parcel.", picked));
  });

  it("offers no box for a customer who answered STOP, and says why", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({
      askedToStop: true,
      sendsAs: null,
      whyNot: "This customer answered STOP, so the store does not start a conversation with them on WhatsApp.",
      messages: [],
    }));
    show();

    expect(await screen.findByText(/This customer answered STOP/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Message about this order")).not.toBeInTheDocument();
    expect(screen.getByText("Nothing has been sent to this customer on WhatsApp yet.")).toBeInTheDocument();
  });

  it("says in plain words why a message was not delivered", async () => {
    api.fetchOrderChat.mockResolvedValue(chat({
      messages: [message({ status: "failed", problem: "This number cannot receive the message: it is not on WhatsApp, or its WhatsApp is out of date" })],
    }));
    show();

    expect(await screen.findByText(/Not delivered\. This number cannot receive the message/)).toBeInTheDocument();
  });
});
