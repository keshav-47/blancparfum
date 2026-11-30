import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CourierAutomation from "@/components/admin/CourierAutomation";
import type { CourierPlatform, CourierAutomation as Instruction } from "@/types";

const api = vi.hoisted(() => ({
  fetchCourierAutomation: vi.fn(),
  saveCourierAutomation: vi.fn(),
  fetchCourierPlatforms: vi.fn(),
  saveCourierPlatform: vi.fn(),
}));
vi.mock("@/api/shipmentApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/shipmentApi")>()),
  ...api,
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const on: Instruction = { available: true, enabled: true, maxRate: 150 };
const off: Instruction = { available: true, enabled: false, maxRate: 150 };

const delhivery: CourierPlatform = {
  id: "delhivery", name: "Delhivery", configured: true, enabled: true, connected: true, problem: null,
  pickupName: "Home", pickupCity: "Meerut", pickupPincode: "250002", pickupPhoneVerified: null, walletBalance: null,
  updatesArrive: false,
};
const shiprocket: CourierPlatform = {
  id: "shiprocket", name: "Shiprocket", configured: true, enabled: true, connected: true, problem: null,
  pickupName: "Home", pickupCity: "Meerut", pickupPincode: "250002", pickupPhoneVerified: true, walletBalance: 0,
  updatesArrive: true,
};
const platformSwitch = (name: string) => screen.findByRole("switch", { name: `Book couriers through ${name}` });

const lastToast = () => toast.mock.calls.at(-1)?.[0];
const theSwitch = () => screen.findByRole("switch", { name: /book a courier as soon as an order is paid/i });

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.fetchCourierPlatforms.mockResolvedValue([delhivery, shiprocket]);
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
    expect(screen.getByText(/booked as soon as an order is paid: the cheapest one that goes by road on any platform that is on, up to ₹150 a parcel/)).toBeInTheDocument();
    expect(screen.getByLabelText(/most to spend on one parcel/i)).toHaveValue("150");
  });

  it("lists every shipping platform with its switch and how it stands", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    api.fetchCourierPlatforms.mockResolvedValue([
      { ...delhivery, configured: false, connected: false, problem: "Delhivery is not set up on the server yet." },
      { ...shiprocket, connected: false, problem: "Shiprocket did not accept the API user's email and password" },
    ]);
    render(<CourierAutomation />);

    expect(await platformSwitch("Delhivery")).toBeDisabled();
    expect(screen.getByText("Not set up on the server yet")).toBeInTheDocument();
    expect(await platformSwitch("Shiprocket")).toBeChecked();
    expect(screen.getByText("Shiprocket did not accept the API user's email and password")).toBeInTheDocument();
  });

  it("says where each connected platform collects from, and its wallet when it tells", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    render(<CourierAutomation />);

    expect(await screen.findByText("Connected · collected from Meerut 250002 · wallet ₹0")).toBeInTheDocument();
    expect(screen.getByText("Connected · collected from Meerut 250002")).toBeInTheDocument();
  });

  it("switches a platform off after saying what that does, and back on with one press", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    api.saveCourierPlatform.mockResolvedValueOnce({ ...delhivery, enabled: false }).mockResolvedValueOnce(delhivery);
    const asked = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<CourierAutomation />);

    fireEvent.click(await platformSwitch("Delhivery"));

    expect(asked).toHaveBeenCalledWith(expect.stringMatching(/Switch Delhivery off\? No new courier is booked through it/));
    await waitFor(() => expect(api.saveCourierPlatform).toHaveBeenCalledWith("delhivery", false));
    await waitFor(async () => expect(await platformSwitch("Delhivery")).not.toBeChecked());
    expect(lastToast().title).toBe("Delhivery is off");

    asked.mockClear();
    fireEvent.click(await platformSwitch("Delhivery"));
    await waitFor(() => expect(api.saveCourierPlatform).toHaveBeenLastCalledWith("delhivery", true));
    expect(asked).not.toHaveBeenCalled();
  });

  it("leaves a platform on when the admin changes their mind", async () => {
    api.fetchCourierAutomation.mockResolvedValue(on);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<CourierAutomation />);

    fireEvent.click(await platformSwitch("Shiprocket"));

    expect(api.saveCourierPlatform).not.toHaveBeenCalled();
    expect(await platformSwitch("Shiprocket")).toBeChecked();
  });

  it("offers no booking by itself where no platform is set up, but still lists the platforms", async () => {
    api.fetchCourierAutomation.mockResolvedValue({ available: false, enabled: true, maxRate: 150 });
    render(<CourierAutomation />);

    expect(await platformSwitch("Delhivery")).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: /book a courier as soon as an order is paid/i })).not.toBeInTheDocument();
  });

  it("shows nothing when the server cannot be asked, and leaves the orders list alone", async () => {
    api.fetchCourierAutomation.mockRejectedValue(new Error("offline"));
    api.fetchCourierPlatforms.mockRejectedValue(new Error("offline"));
    const { container } = render(<CourierAutomation />);

    await waitFor(() => expect(api.fetchCourierPlatforms).toHaveBeenCalled());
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
    expect(asked).toHaveBeenCalledWith(expect.stringMatching(/taken from the platform's wallet without anyone confirming each one/));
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
    expect(await screen.findByText(/the cheapest one that goes by road on any platform that is on, whatever it asks/)).toBeInTheDocument();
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
