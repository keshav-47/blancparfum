import { format, isValid, parseISO } from "date-fns";
import type { ShipmentStatus } from "@/types";

export const shipmentStatusLabel: Record<ShipmentStatus, string> = {
  awaiting_pickup: "Waiting for pickup",
  picked_up: "Shipped",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  delivery_failed: "Delivery attempt missed",
  returning: "Returning to us",
  returned: "Returned to us",
  cancelled: "Shipment cancelled",
  exception: "Delayed",
};

/** The milestones a customer sees, in the order a parcel passes them. */
export const DELIVERY_STEPS = ["Packed", "Shipped", "Out for delivery", "Delivered"] as const;

export type DeliveryProgress =
  /** On the usual path: `reached` is the index of the last step the parcel has reached. */
  | { kind: "on_track"; reached: number }
  /** Off the usual path; a line of explanation replaces the step bar. */
  | { kind: "off_track"; message: string };

export const deliveryProgress = (status: ShipmentStatus): DeliveryProgress => {
  switch (status) {
    case "awaiting_pickup":
      return { kind: "on_track", reached: 0 };
    case "picked_up":
    case "in_transit":
      return { kind: "on_track", reached: 1 };
    // A missed attempt is still the last leg: the courier tries again.
    case "out_for_delivery":
    case "delivery_failed":
      return { kind: "on_track", reached: 2 };
    case "delivered":
      return { kind: "on_track", reached: 3 };
    case "returning":
    case "returned":
      return { kind: "off_track", message: "The courier could not deliver this order and it is coming back to us. We will contact you to arrange it again." };
    case "exception":
      return { kind: "off_track", message: "This delivery is delayed. We are checking with the courier and will keep you posted." };
    case "cancelled":
      return { kind: "off_track", message: "This shipment was cancelled." };
  }
};

/** An extra line for a status that needs explaining even though the parcel is still on its way. */
export const deliveryNote = (status: ShipmentStatus): string | null =>
  status === "delivery_failed"
    ? "The courier tried to deliver and could not. They will normally try again."
    : null;

/**
 * Tracking links are typed in by an admin or supplied by a courier, and end up
 * in an href. Only ordinary web addresses are allowed through.
 */
export const safeTrackingUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
};

/** A moment in a delivery, in the visitor's own time zone: "2 Dec, 4:10 pm". */
export const formatDeliveryTime = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const date = parseISO(iso);
  return isValid(date) ? format(date, "d MMM, h:mm a").replace("AM", "am").replace("PM", "pm") : "";
};

/** The day a parcel is expected: "Thursday, 3 December". */
export const formatExpectedDay = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const date = parseISO(iso);
  return isValid(date) ? format(date, "EEEE, d MMMM") : "";
};
