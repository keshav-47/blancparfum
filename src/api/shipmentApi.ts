import apiClient from "@/api/apiClient";
import type {
  BookedCourier,
  CourierAutomation,
  CourierBooking,
  CourierQuote,
  CourierStatus,
  ParcelSize,
  Shipment,
  ShipmentStatus,
} from "@/types";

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

/** Removes the order's tracking details. A courier booked through Shiprocket is cancelled there first. */
export const removeTrackingDetails = async (orderId: string): Promise<void> => {
  await apiClient.delete(`/admin/orders/${orderId}/shipment`);
};

// ──── Admin: booking a courier through Shiprocket ────

/** With an order, the parcel's size is the estimate for what is in that order. */
export const fetchCourierStatus = async (orderId?: string): Promise<CourierStatus> => {
  const res = await apiClient.get<CourierStatus>("/admin/shipping/courier", { params: orderId ? { orderId } : undefined });
  return res.data;
};

/** Whether the store books a courier by itself as soon as an order is paid, and up to what price. */
export const fetchCourierAutomation = async (): Promise<CourierAutomation> => {
  const res = await apiClient.get<CourierAutomation>("/admin/shipping/courier/automation");
  return res.data;
};

export const saveCourierAutomation = async (enabled: boolean, maxRate: number | null): Promise<CourierAutomation> => {
  const res = await apiClient.put<CourierAutomation>("/admin/shipping/courier/automation", { enabled, maxRate });
  return res.data;
};

/** What each courier asks to carry this order's parcel, cheapest first. Asking books nothing. */
export const fetchCourierQuotes = async (orderId: string, parcel: ParcelSize): Promise<CourierQuote[]> => {
  const res = await apiClient.get<CourierQuote[]>(`/admin/orders/${orderId}/shipment/couriers`, { params: parcel });
  return res.data ?? [];
};

/** Books the courier. The freight leaves the Shiprocket wallet. */
export const bookCourier = async (orderId: string, quote: CourierQuote, parcel: ParcelSize): Promise<BookedCourier> => {
  const res = await apiClient.post<BookedCourier>(`/admin/orders/${orderId}/shipment/courier`, {
    courierId: quote.courierId,
    courierName: quote.name,
    rate: quote.rate,
    days: quote.days,
    ...parcel,
  });
  return res.data;
};

/** The courier booked for the order, or null when its tracking details were typed in by hand. */
export const fetchCourierBooking = async (orderId: string): Promise<CourierBooking | null> => {
  const res = await apiClient.get<CourierBooking | null>(`/admin/orders/${orderId}/shipment/courier`);
  return res.data ?? null;
};

export const requestCourierPickup = async (orderId: string): Promise<CourierBooking> => {
  const res = await apiClient.post<CourierBooking>(`/admin/orders/${orderId}/shipment/courier/pickup`);
  return res.data;
};

export const makeCourierLabel = async (orderId: string): Promise<CourierBooking> => {
  const res = await apiClient.post<CourierBooking>(`/admin/orders/${orderId}/shipment/courier/label`);
  return res.data;
};

/** Asks Shiprocket where the parcel is now, without waiting for it to say so by itself. */
export const refreshCourierTracking = async (orderId: string): Promise<Shipment> => {
  const res = await apiClient.post<Shipment>(`/admin/orders/${orderId}/shipment/courier/refresh`);
  return res.data;
};

export { serverMessage } from "@/api/errors";
