import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminOrders from "@/pages/admin/Orders";
import type { Order } from "@/types";

const admin = vi.hoisted(() => ({ orders: [] as unknown[], loading: false }));
vi.mock("@/store/hooks", () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: (select: (state: unknown) => unknown) => select({ admin }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
// The cards of an open order have tests of their own, and each asks the server for something
vi.mock("@/components/admin/CourierAutomation", () => ({ default: () => null }));
vi.mock("@/components/admin/OrderCancellation", () => ({ default: () => null }));
vi.mock("@/components/admin/OrderDelivery", () => ({ default: () => null }));
vi.mock("@/components/admin/OrderWhatsApp", () => ({ default: () => null }));

const order = (id: string, customerName: string): Order => ({
  id,
  date: "2026-12-01",
  status: "processing",
  fulfillmentType: "delivery",
  items: [{ productId: "p-oud-noir", name: "Oud Noir", size: 50, quantity: 1, price: 3999 }],
  total: 3999,
  customerName,
});
const ashas = order("1a2b3c4d-2f5a-4c0e-9a57-0d2f6c1d7a11", "Asha Rao");
const priyas = order("9f8e7d6c-2f5a-4c0e-9a57-0d2f6c1d7a22", "Priya Sharma");

const Address = () => <output aria-label="address">{useLocation().search}</output>;
const openedAt = (address: string) => render(
  <MemoryRouter initialEntries={[address]}>
    <AdminOrders />
    <Address />
  </MemoryRouter>,
);

beforeEach(() => {
  admin.orders = [ashas, priyas];
  admin.loading = false;
});

describe("which order the admin orders page shows", () => {
  it("opens the order named in the address, which is where a notification on the phone leads", () => {
    openedAt(`/admin/orders?order=${priyas.id}`);

    expect(screen.getByRole("heading", { name: "Order #9F8E7D6C" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Orders" })).not.toBeInTheDocument();
  });

  it("shows the list until that order has been loaded, and when there is no such order", () => {
    admin.orders = [];
    admin.loading = true;
    const { unmount } = openedAt(`/admin/orders?order=${priyas.id}`);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    unmount();

    admin.orders = [ashas];
    admin.loading = false;
    openedAt(`/admin/orders?order=${priyas.id}`);
    expect(screen.getByRole("heading", { name: "Orders" })).toBeInTheDocument();
    expect(screen.getByText("#1A2B3C4D")).toBeInTheDocument();
  });

  it("puts an order opened from the list into the address, and takes it out again on the way back", () => {
    openedAt("/admin/orders");

    fireEvent.click(screen.getByText("#1A2B3C4D"));
    expect(screen.getByRole("heading", { name: "Order #1A2B3C4D" })).toBeInTheDocument();
    expect(screen.getByLabelText("address")).toHaveTextContent(`?order=${ashas.id}`);

    fireEvent.click(screen.getByRole("button", { name: /Back to Orders/ }));
    expect(screen.getByRole("heading", { name: "Orders" })).toBeInTheDocument();
    expect(screen.getByLabelText("address")).toBeEmptyDOMElement();
  });
});
