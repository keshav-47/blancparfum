import { describe, expect, it } from "vitest";
import {
  DELIVERY_STEPS,
  deliveryNote,
  deliveryProgress,
  formatDeliveryTime,
  formatExpectedDay,
  safeTrackingUrl,
  shipmentStatusLabel,
} from "@/lib/delivery";
import type { ShipmentStatus } from "@/types";

const stepReachedBy = (status: ShipmentStatus) => {
  const progress = deliveryProgress(status);
  return progress.kind === "on_track" ? DELIVERY_STEPS[progress.reached] : null;
};

describe("the step a parcel has reached", () => {
  it("is Packed while the courier has not collected it", () => {
    expect(stepReachedBy("awaiting_pickup")).toBe("Packed");
  });

  it("is Shipped from pickup until the last leg", () => {
    expect(stepReachedBy("picked_up")).toBe("Shipped");
    expect(stepReachedBy("in_transit")).toBe("Shipped");
  });

  it("stays on the last leg after a missed attempt, because the courier tries again", () => {
    expect(stepReachedBy("out_for_delivery")).toBe("Out for delivery");
    expect(stepReachedBy("delivery_failed")).toBe("Out for delivery");
    expect(deliveryNote("delivery_failed")).toMatch(/try again/);
    expect(deliveryNote("out_for_delivery")).toBeNull();
  });

  it("is Delivered at the end", () => {
    expect(stepReachedBy("delivered")).toBe("Delivered");
  });

  it("gives an explanation instead of steps when the parcel will not arrive as planned", () => {
    for (const status of ["returning", "returned", "exception", "cancelled"] as const) {
      const progress = deliveryProgress(status);
      expect(progress.kind).toBe("off_track");
      expect(progress.kind === "off_track" && progress.message).toBeTruthy();
    }
  });
});

describe("tracking links", () => {
  it("lets ordinary web addresses through", () => {
    expect(safeTrackingUrl("https://www.delhivery.com/track/package/1490817734225"))
      .toBe("https://www.delhivery.com/track/package/1490817734225");
    expect(safeTrackingUrl("http://track.example.test/1")).toBe("http://track.example.test/1");
  });

  it("refuses anything that would run code or is not an address at all", () => {
    expect(safeTrackingUrl("javascript:alert(1)")).toBeNull();
    expect(safeTrackingUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeTrackingUrl("delhivery.com/track")).toBeNull();
    expect(safeTrackingUrl("")).toBeNull();
    expect(safeTrackingUrl(null)).toBeNull();
  });
});

describe("delivery wording", () => {
  it("has a label for every status the server can send", () => {
    const statuses: ShipmentStatus[] = [
      "awaiting_pickup", "picked_up", "in_transit", "out_for_delivery", "delivered",
      "delivery_failed", "returning", "returned", "cancelled", "exception",
    ];
    for (const status of statuses) expect(shipmentStatusLabel[status]).toBeTruthy();
  });

  it("shows times the way a customer reads them and nothing for a missing or broken one", () => {
    // Built from local parts, so the expectation holds in whatever time zone the test runs.
    const fourTenPm = new Date(2026, 11, 2, 16, 10).toISOString();
    expect(formatDeliveryTime(fourTenPm)).toBe("2 Dec, 4:10 pm");
    expect(formatExpectedDay(new Date(2026, 11, 3, 12).toISOString())).toBe("Thursday, 3 December");
    expect(formatDeliveryTime(null)).toBe("");
    expect(formatDeliveryTime("not a date")).toBe("");
    expect(formatExpectedDay(undefined)).toBe("");
  });
});
