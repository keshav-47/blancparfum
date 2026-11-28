import apiClient from "@/api/apiClient";
import type { Shipment, ShipmentStatus } from "@/types";

export interface TrackingDetails {
  courierName: string;
  trackingNumber: string;
  trackingUrl?: string;
  /** False while the parcel is packed but not yet collected; the customer is told it shipped once this is true. */
  handedToCourier: boolean;
}

export interface DeliveryUpdate {
  status: ShipmentStatus;
  note?: string;
  location?: string;
}

/** The delivery of a customer's own order, or null while it has no tracking details. */
export const fetchOrderTracking = async (orderId: string): Promise<Shipment | null> => {
  const res = await apiClient.get<Shipment | null>(`/orders/${orderId}/tracking`);
  return res.data ?? null;
};

// ──── Admin ────

export const fetchShipment = async (orderId: string): Promise<Shipment | null> => {
  const res = await apiClient.get<Shipment | null>(`/admin/orders/${orderId}/shipment`);
  return res.data ?? null;
};

export const saveTrackingDetails = async (orderId: string, details: TrackingDetails): Promise<Shipment> => {
  const res = await apiClient.put<Shipment>(`/admin/orders/${orderId}/shipment`, details);
  return res.data;
};

export const addDeliveryUpdate = async (orderId: string, update: DeliveryUpdate): Promise<Shipment> => {
  const res = await apiClient.post<Shipment>(`/admin/orders/${orderId}/shipment/updates`, update);
  return res.data;
};

export const removeTrackingDetails = async (orderId: string): Promise<void> => {
  await apiClient.delete(`/admin/orders/${orderId}/shipment`);
};

/** The reason the server gave for refusing a request, when it gave one. */
export const serverMessage = (error: unknown): string | null =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? null;
