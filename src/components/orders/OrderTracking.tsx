import { useState } from "react";
import { ChevronDown, ExternalLink, Truck } from "lucide-react";
import DeliveryTimeline from "@/components/orders/DeliveryTimeline";
import { fetchOrderTracking } from "@/api/shipmentApi";
import {
  DELIVERY_STEPS,
  deliveryNote,
  deliveryProgress,
  formatDeliveryTime,
  formatExpectedDay,
  safeTrackingUrl,
  shipmentStatusLabel,
} from "@/lib/delivery";
import type { Order, ShipmentEvent } from "@/types";

/** Where a customer's order is: the step it has reached, the courier's details, and its history on request. */
const OrderTracking = ({ order }: { order: Order }) => {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<ShipmentEvent[] | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);

  if (order.fulfillmentType === "in_store") return null;

  const shipment = order.shipment;
  if (!shipment) {
    if (order.status !== "processing") return null;
    return (
      <p className="mt-4 flex items-center gap-2 text-[12px] text-muted-foreground font-body">
        <Truck size={14} strokeWidth={1.5} /> We are preparing your order. Tracking details will appear here once it ships.
      </p>
    );
  }

  const toggleHistory = async () => {
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    setHistoryOpen(true);
    setHistoryFailed(false);
    try {
      // Fetched on every opening: a parcel can move while the page stays open.
      const tracking = await fetchOrderTracking(order.id);
      setHistory(tracking?.events ?? []);
    } catch {
      setHistoryFailed(true);
    }
  };

  const progress = deliveryProgress(shipment.status);
  const trackingUrl = safeTrackingUrl(shipment.trackingUrl);
  const note = deliveryNote(shipment.status);
  const expectedDay = shipment.status === "delivered" ? "" : formatExpectedDay(shipment.expectedDelivery);

  return (
    <div className="mt-4 rounded-lg bg-secondary/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-body font-medium uppercase tracking-[0.12em]">
          <Truck size={14} strokeWidth={1.5} /> {shipmentStatusLabel[shipment.status]}
        </p>
        {expectedDay && <p className="text-xs text-muted-foreground font-body">Expected {expectedDay}</p>}
      </div>

      {progress.kind === "on_track" ? (
        <ol className="mb-3 grid grid-cols-4 gap-1" aria-label="Delivery progress">
          {DELIVERY_STEPS.map((step, index) => {
            const reached = index <= progress.reached;
            return (
              <li key={step} aria-current={index === progress.reached ? "step" : undefined}>
                <span className={`block h-1 rounded-full ${reached ? "bg-foreground" : "bg-border"}`} />
                <span className={`mt-1.5 block text-xs font-body leading-tight ${reached ? "text-foreground" : "text-muted-foreground"}`}>
                  {step}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mb-3 text-sm font-body">{progress.message}</p>
      )}

      {note && <p className="mb-3 text-[12px] font-body text-amber-700">{note}</p>}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12px] font-body">
        <p className="min-w-0 break-words text-muted-foreground">
          {[shipment.courierName, shipment.trackingNumber].filter(Boolean).join(" · ")}
        </p>
        {trackingUrl && (
          <a
            href={trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-shrink-0 items-center gap-1 text-foreground underline underline-offset-4"
          >
            Track on courier site <ExternalLink size={12} />
          </a>
        )}
      </div>

      {shipment.statusDetail && (
        <p className="mt-1 text-[12px] text-muted-foreground font-body">
          Latest: {shipment.statusDetail}
          {shipment.lastUpdateAt ? ` · ${formatDeliveryTime(shipment.lastUpdateAt)}` : ""}
        </p>
      )}

      <button
        type="button"
        onClick={toggleHistory}
        aria-expanded={historyOpen}
        className="mt-3 inline-flex items-center gap-1 text-xs font-body font-medium uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
      >
        {historyOpen ? "Hide" : "Show"} delivery history
        <ChevronDown size={12} className={`transition-transform ${historyOpen ? "rotate-180" : ""}`} />
      </button>

      {historyOpen && (
        <div className="mt-4">
          {historyFailed ? (
            <p className="text-sm text-muted-foreground font-body">Could not load the history. Please try again.</p>
          ) : history === null ? (
            <p className="text-sm text-muted-foreground font-body">Loading…</p>
          ) : (
            <DeliveryTimeline events={history} />
          )}
        </div>
      )}
    </div>
  );
};

export default OrderTracking;
