import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PhoneNotifications from "@/components/admin/PhoneNotifications";

const api = vi.hoisted(() => ({
  fetchPushState: vi.fn(),
  savePushSubscription: vi.fn(),
  removePushSubscription: vi.fn(),
  sendTestPush: vi.fn(),
}));
vi.mock("@/api/pushApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/pushApi")>()),
  ...api,
}));

const device = vi.hoisted(() => ({
  pushSupport: vi.fn(),
  deviceSubscription: vi.fn(),
  subscribeDevice: vi.fn(),
  unsubscribeDevice: vi.fn(),
  refreshBackgroundScript: vi.fn(),
}));
vi.mock("@/lib/push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/push")>()),
  ...device,
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/this-phone";
const asStored = { endpoint: ENDPOINT, keys: { p256dh: "p", auth: "a" } };
const available = { available: true, publicKey: "BPublicKey", devices: 0 };
const lastToast = () => toast.mock.calls.at(-1)?.[0];

beforeEach(async () => {
  Object.values(api).forEach((mock) => mock.mockReset());
  Object.values(device).forEach((mock) => mock.mockReset());
  toast.mockReset();
  api.fetchPushState.mockResolvedValue(available);
  api.savePushSubscription.mockResolvedValue({ ...available, devices: 1 });
  api.removePushSubscription.mockResolvedValue(available);
  device.pushSupport.mockReturnValue("ready");
  device.deviceSubscription.mockResolvedValue(null);
  device.refreshBackgroundScript.mockResolvedValue(undefined);
});

describe("notifications on an admin's own device", () => {
  it("switches on for this device and tells the server its address", async () => {
    device.subscribeDevice.mockResolvedValue(asStored);
    render(<PhoneNotifications />);

    fireEvent.click(await screen.findByRole("button", { name: "Turn on notifications" }));

    await waitFor(() => expect(api.savePushSubscription).toHaveBeenCalledWith(asStored));
    expect(device.subscribeDevice).toHaveBeenCalledWith("BPublicKey");
    expect(await screen.findByText(
      "This device gets a notification for new orders, bespoke requests, reviews, delivery problems and WhatsApp messages.",
    )).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send a test" })).toBeInTheDocument();
  });

  it("shows a device that was switched on before as on, and tells the server about it again", async () => {
    device.deviceSubscription.mockResolvedValue({ endpoint: ENDPOINT, toJSON: () => asStored });
    render(<PhoneNotifications />);

    expect(await screen.findByRole("button", { name: "Turn off" })).toBeInTheDocument();
    await waitFor(() => expect(api.savePushSubscription).toHaveBeenCalledWith(asStored));
  });

  it("says where to allow notifications when the person or the browser said no", async () => {
    const { NotificationsBlocked } = await vi.importActual<typeof import("@/lib/push")>("@/lib/push");
    device.subscribeDevice.mockRejectedValue(new NotificationsBlocked());
    render(<PhoneNotifications />);

    fireEvent.click(await screen.findByRole("button", { name: "Turn on notifications" }));

    expect(await screen.findByText(/Notifications are blocked for this site in the browser's settings/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on notifications" })).not.toBeInTheDocument();
    expect(api.savePushSubscription).not.toHaveBeenCalled();
  });

  it("sends a test and says how many devices it went to", async () => {
    device.deviceSubscription.mockResolvedValue({ endpoint: ENDPOINT, toJSON: () => asStored });
    api.sendTestPush.mockResolvedValue(2);
    render(<PhoneNotifications />);

    fireEvent.click(await screen.findByRole("button", { name: "Send a test" }));

    await waitFor(() => expect(lastToast()?.title).toBe("A test notification is on its way"));
    expect(lastToast().description).toContain("Sent to 2 of your devices");
  });

  it("has the browser fetch the newest background script on every visit, and is not stopped when that fails", async () => {
    device.refreshBackgroundScript.mockRejectedValue(new Error("offline"));
    render(<PhoneNotifications />);

    expect(await screen.findByRole("button", { name: "Turn on notifications" })).toBeInTheDocument();
    expect(device.refreshBackgroundScript).toHaveBeenCalledTimes(1);
  });

  it("switches off on the device and on the server", async () => {
    device.deviceSubscription.mockResolvedValue({ endpoint: ENDPOINT, toJSON: () => asStored });
    device.unsubscribeDevice.mockResolvedValue(ENDPOINT);
    render(<PhoneNotifications />);

    fireEvent.click(await screen.findByRole("button", { name: "Turn off" }));

    await waitFor(() => expect(api.removePushSubscription).toHaveBeenCalledWith(ENDPOINT));
    expect(await screen.findByRole("button", { name: "Turn on notifications" })).toBeInTheDocument();
  });

  it("explains the Home Screen step on an iPhone instead of offering a switch that cannot work", async () => {
    device.pushSupport.mockReturnValue("needs-home-screen");
    render(<PhoneNotifications />);

    expect(await screen.findByText(/tap Share, then Add to Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says so when the browser cannot show notifications, or the server is not set up for them", async () => {
    device.pushSupport.mockReturnValue("unsupported");
    const { unmount } = render(<PhoneNotifications />);
    expect(await screen.findByText(/This browser cannot show notifications/)).toBeInTheDocument();
    unmount();

    device.pushSupport.mockReturnValue("ready");
    api.fetchPushState.mockResolvedValue({ available: false, publicKey: null, devices: 0 });
    render(<PhoneNotifications />);
    expect(await screen.findByText("Notifications on phones are not set up on the server yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
