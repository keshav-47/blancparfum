import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CourierAutomation from "@/components/admin/CourierAutomation";
import type { CourierAutomation as Instruction } from "@/types";

const api = vi.hoisted(() => ({
  fetchCourierAutomation: vi.fn(),
  saveCourierAutomation: vi.fn(),
}));
vi.mock("@/api/shipmentApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/shipmentApi")>()),
  ...api,
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const on: Instruction = { available: true, enabled: true, maxRate: 150 };
const off: Instruction = { available: true, enabled: false, maxRate: 150 };

const lastToast = () => toast.mock.calls.at(-1)?.[0];
const theSwitch = () => screen.findByRole("switch", { name: /book a courier as soon as an order is paid/i });

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  toast.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the store's standing instruction about couriers, on the orders page", () => {
  it("says what happens to a paid order and up to what price", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    render(<CourierAutomation />);

    expect(await theSwitch()).toBeChecked();
    expect(screen.getByText(/booked as soon as an order is paid: the cheapest one that goes by road, up to ₹150 a parcel/)).toBeInTheDocument();
    expect(screen.getByLabelText(/most to spend on one parcel/i)).toHaveValue("150");
  });

  it("shows nothing at all where Shiprocket is not connected", async () => {
    api.fetchCourierAutomation.mockResolvedValue({ available: false, enabled: true, maxRate: 150 });
    const { container } = render(<CourierAutomation />);

    await waitFor(() => expect(api.fetchCourierAutomation).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing when the server cannot be asked, and leaves the orders list alone", async () => {
    api.fetchCourierAutomation.mockRejectedValue(new Error("offline"));
    const { container } = render(<CourierAutomation />);

    await waitFor(() => expect(api.fetchCourierAutomation).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
    expect(toast).not.toHaveBeenCalled();
  });

  it("is switched off with one press, for a day nobody can pack", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    api.saveCourierAutomation.mockResolvedValue(off);
    const asked = vi.spyOn(window, "confirm");
    render(<CourierAutomation />);

    fireEvent.click(await theSwitch());

    await waitFor(() => expect(api.saveCourierAutomation).toHaveBeenCalledWith(false, 150));
    expect(asked).not.toHaveBeenCalled();
    expect(await screen.findByText("Couriers are booked by hand, from each order's page.")).toBeInTheDocument();
    // The limit means nothing while nothing is booked by itself
    expect(screen.queryByLabelText(/most to spend on one parcel/i)).not.toBeInTheDocument();
  });

  it("is only switched on after saying that it spends from the wallet without asking each time", async () => {
    api.fetchCourierAutomation.mockResolvedValue(off);
    api.saveCourierAutomation.mockResolvedValue(on);
    const asked = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<CourierAutomation />);

    fireEvent.click(await theSwitch());
    expect(asked).toHaveBeenCalledWith(expect.stringMatching(/taken from the Shiprocket wallet without anyone confirming each one/));
    expect(api.saveCourierAutomation).not.toHaveBeenCalled();

    fireEvent.click(await theSwitch());
    await waitFor(() => expect(api.saveCourierAutomation).toHaveBeenCalledWith(true, 150));
    expect(await theSwitch()).toBeChecked();
  });

  it("saves a new limit, and no limit when the box is emptied", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    api.saveCourierAutomation.mockResolvedValueOnce({ ...on, maxRate: 200 }).mockResolvedValueOnce({ ...on, maxRate: null });
    render(<CourierAutomation />);

    const box = await screen.findByLabelText(/most to spend on one parcel/i);
    expect(screen.getByRole("button", { name: "Save limit" })).toBeDisabled();

    fireEvent.change(box, { target: { value: "200" } });
    fireEvent.click(screen.getByRole("button", { name: "Save limit" }));
    await waitFor(() => expect(api.saveCourierAutomation).toHaveBeenCalledWith(true, 200));
    expect(await screen.findByText(/up to ₹200 a parcel/)).toBeInTheDocument();

    fireEvent.change(box, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save limit" }));
    await waitFor(() => expect(api.saveCourierAutomation).toHaveBeenLastCalledWith(true, null));
    expect(await screen.findByText(/the cheapest one that goes by road, whatever it asks/)).toBeInTheDocument();
  });

  it("refuses a limit that is not an amount, before sending anything", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    render(<CourierAutomation />);

    fireEvent.change(await screen.findByLabelText(/most to spend on one parcel/i), { target: { value: "a lot" } });
    fireEvent.click(screen.getByRole("button", { name: "Save limit" }));

    expect(lastToast().title).toMatch(/limit in rupees/);
    expect(api.saveCourierAutomation).not.toHaveBeenCalled();
  });

  it("keeps the instruction as it was when the server refuses the change", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    api.saveCourierAutomation.mockRejectedValue({ response: { data: { message: "maxRate: must be more than 0" } } });
    render(<CourierAutomation />);

    fireEvent.click(await theSwitch());

    await waitFor(() => expect(lastToast()?.title).toBe("maxRate: must be more than 0"));
    expect(await theSwitch()).toBeChecked();
  });
});
