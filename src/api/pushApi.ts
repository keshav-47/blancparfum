import apiClient from "@/api/apiClient";

export interface PushState {
  /** False while the server has no keys to sign notifications with. */
  available: boolean;
  /** What a browser needs to subscribe; null when not available. */
  publicKey: string | null;
  /** How many devices of this admin are being notified. */
  devices: number;
}

export const fetchPushState = async (): Promise<PushState> => {
  const res = await apiClient.get<PushState>("/admin/push");
  return res.data;
};

/** Tells the server about this device, in the shape the browser hands a subscription out. */
export const savePushSubscription = async (subscription: PushSubscriptionJSON): Promise<PushState> => {
  const res = await apiClient.post<PushState>("/admin/push/subscriptions", subscription);
  return res.data;
};

export const removePushSubscription = async (endpoint: string): Promise<PushState> => {
  const res = await apiClient.post<PushState>("/admin/push/subscriptions/remove", { endpoint });
  return res.data;
};

/** Sends a notification to this admin's own devices. Answers how many were reached. */
export const sendTestPush = async (): Promise<number> => {
  const res = await apiClient.post<{ reached: number }>("/admin/push/test", undefined, { timeout: 30000 });
  return res.data.reached;
};

export { serverMessage } from "@/api/errors";
