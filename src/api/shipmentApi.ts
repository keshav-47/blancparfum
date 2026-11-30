import apiClient from "@/api/apiClient";
import type {
  BookedCourier,
  CourierAutomation,
  CourierBooking,
  CourierPlatform,
  CourierQuote,
  CourierQuotes,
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

/** Removes the order's tracking details. A courier booked through a shipping platform is cancelled there first. */
export const removeTrackingDetails = async (orderId: string): Promise<void> => {
  await apiClient.delete(`/admin/orders/${orderId}/shipment`);
};

// ──── Admin: booking a courier through the shipping platforms ────

/** With an order, the parcel's size is the estimate for what is in that order. */
export const fetchCourierStatus = async (orderId?: string): Promise<CourierStatus> => {
  const res = await apiClient.get<CourierStatus>("/admin/shipping/courier", { params: orderId ? { orderId } : undefined });
  return res.data;
};

/** Every shipping platform the store knows, with its on/off switch and what it says about the account now. */
export const fetchCourierPlatforms = async (): Promise<CourierPlatform[]> => {
  const res = await apiClient.get<CourierPlatform[]>("/admin/shipping/courier/platforms");
  return res.data ?? [];
};

/** Switches booking through one platform on or off. Parcels already booked through it are not touched. */
export const saveCourierPlatform = async (id: string, enabled: boolean): Promise<CourierPlatform> => {
  const res = await apiClient.put<CourierPlatform>(`/admin/shipping/courier/platforms/${id}`, { enabled });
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

/** What each courier on every platform that is switched on asks to carry this order's parcel, cheapest first. Books nothing. */
export const fetchCourierQuotes = async (orderId: string, parcel: ParcelSize): Promise<CourierQuotes> => {
  const res = await apiClient.get<CourierQuotes>(`/admin/orders/${orderId}/shipment/couriers`, { params: parcel });
  return { quotes: res.data?.quotes ?? [], problems: res.data?.problems ?? [] };
};

/** Books the courier. The freight leaves the wallet of the platform it is booked through. */
export const bookCourier = async (orderId: string, quote: CourierQuote, parcel: ParcelSize): Promise<BookedCourier> => {
  const res = await apiClient.post<BookedCourier>(`/admin/orders/${orderId}/shipment/courier`, {
    platform: quote.platform,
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

/** Asks the platform where the parcel is now, without waiting for it to say so by itself. */
export const refreshCourierTracking = async (orderId: string): Promise<Shipment> => {
  const res = await apiClient.post<Shipment>(`/admin/orders/${orderId}/shipment/courier/refresh`);
  return res.data;
};

export { serverMessage } from "@/api/errors";
