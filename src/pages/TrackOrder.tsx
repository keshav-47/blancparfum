import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { format, isValid, parseISO } from "date-fns";
import { ExternalLink, Package, Truck } from "lucide-react";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import DeliveryTimeline from "@/components/orders/DeliveryTimeline";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { fetchFollowedOrder } from "@/api/whatsappApi";
import {
  DELIVERY_STEPS,
  deliveryNote,
  deliveryProgress,
  formatExpectedDay,
  safeTrackingUrl,
  shipmentStatusLabel,
} from "@/lib/delivery";
import type { FollowedOrder } from "@/types";

const statusBadge: Record<FollowedOrder["status"], string> = {
  pending: "bg-secondary text-muted-foreground",
  processing: "bg-secondary text-muted-foreground",
  shipped: "bg-blue-50 text-blue-700",
  delivered: "bg-green-50 text-green-700",
  cancelled: "bg-red-50 text-red-700",
};

/** What to say while an order has no courier details, or never will have. */
const withoutTracking = (order: FollowedOrder): string => {
  if (order.status === "cancelled") {
    return order.refunded
      ? "This order was cancelled and refunded. The refund usually reaches the payment method used within 7 to 10 business days."
      : "This order was cancelled.";
  }
  if (order.fulfillmentType === "in_store") return "This was an in-store purchase, handed over at the counter.";
  if (order.status === "delivered") return "This order has been delivered.";
  if (order.status === "shipped") return "This order is on its way.";
  return "We are preparing this order. Tracking details will appear here once it ships.";
};

/**
 * Where an order is, for whoever opens its link. The link is in the WhatsApp messages
 * about the order and needs no sign-in, so the page says nothing about who ordered.
 */
const TrackOrder = () => {
  const { orderId = "" } = useParams();
  // undefined while loading, null when there is no such order
  const [order, setOrder] = useState<FollowedOrder | null | undefined>(undefined);
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setOrder(undefined);
    setUnreachable(false);
    fetchFollowedOrder(orderId)
      .then((found) => { if (!cancelled) setOrder(found); })
      .catch((error) => {
        if (cancelled) return;
        // No answer at all is a connection problem, which trying again can fix; an answer means no such order
        if (error?.response) setOrder(null);
        else setUnreachable(true);
      });
    return () => { cancelled = true; };
  }, [orderId]);

  const shipment = order?.shipment ?? null;
  const progress = shipment ? deliveryProgress(shipment.status) : null;
  const trackingUrl = safeTrackingUrl(shipment?.trackingUrl);
  const placed = order ? parseISO(order.placedAt) : null;
  const expectedDay = shipment && shipment.status !== "delivered" ? formatExpectedDay(shipment.expectedDelivery) : "";

  return (
    <Layout>
      <SEO title="Track your order" canonical="/track" noindex />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 md:pt-24 pb-16">
        {unreachable ? (
          <div className="py-16 text-center">
            <h1 className="font-display text-3xl mb-3">We could not load this order</h1>
            <p className="text-sm text-muted-foreground font-body mb-8">Please check your connection and try again.</p>
            <Button onClick={() => window.location.reload()} className="rounded-full uppercase tracking-[0.15em] text-[11px] font-body font-medium px-8 h-11">
              Try again
            </Button>
          </div>
        ) : order === undefined ? (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : order === null ? (
          <div className="py-16 text-center">
            <h1 className="font-display text-3xl mb-3">Order not found</h1>
            <p className="text-sm text-muted-foreground font-body mb-8 max-w-sm mx-auto">
              This link does not lead to an order. Open it again from our message, or sign in to see your orders.
            </p>
            <Button asChild className="rounded-full uppercase tracking-[0.15em] text-[11px] font-body font-medium px-8 h-11">
              <Link to="/profile">My orders</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-8">
              <div>
                <h1 className="font-display text-3xl">Order #{order.reference}</h1>
                {placed && isValid(placed) && (
                  <p className="mt-1 text-sm text-muted-foreground font-body">Placed on {format(placed, "d MMMM yyyy")}</p>
                )}
              </div>
              <span className={`text-[10px] uppercase tracking-[0.15em] font-body font-medium px-3 py-1 rounded-full ${statusBadge[order.status]}`}>
                {order.status === "cancelled" && order.refunded ? "Cancelled · Refunded" : order.status}
              </span>
            </div>

            <div className="rounded-xl border border-border p-5 sm:p-6">
              {shipment && progress ? (
                <>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-[11px] font-body font-medium uppercase tracking-[0.15em]">
                      <Truck size={14} strokeWidth={1.5} /> {shipmentStatusLabel[shipment.status]}
                    </p>
                    {expectedDay && <p className="text-[11px] text-muted-foreground font-body">Expected {expectedDay}</p>}
                  </div>

                  {progress.kind === "on_track" ? (
                    <ol className="mb-4 grid grid-cols-4 gap-1" aria-label="Delivery progress">
                      {DELIVERY_STEPS.map((step, index) => {
                        const reached = index <= progress.reached;
                        return (
                          <li key={step} aria-current={index === progress.reached ? "step" : undefined}>
                            <span className={`block h-1 rounded-full ${reached ? "bg-foreground" : "bg-border"}`} />
                            <span className={`mt-1.5 block text-[10px] font-body leading-tight ${reached ? "text-foreground" : "text-muted-foreground"}`}>
                              {step}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="mb-4 text-sm font-body">{progress.message}</p>
                  )}

                  {deliveryNote(shipment.status) && (
                    <p className="mb-4 text-[12px] font-body text-amber-700">{deliveryNote(shipment.status)}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12px] font-body">
                    <p className="min-w-0 break-words text-muted-foreground">
                      {[shipment.courierName, shipment.trackingNumber].filter(Boolean).join(" · ")}
                    </p>
                    {trackingUrl && (
                      <a
                        href={trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-shrink-0 items-center gap-1 text-accent hover:underline"
                      >
                        Track on courier site <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

                  {shipment.events.length > 0 && (
                    <div className="mt-6 border-t border-border pt-5">
                      <DeliveryTimeline events={shipment.events} />
                    </div>
                  )}
                </>
              ) : (
                <p className="flex items-start gap-2 text-sm font-body">
                  <Truck size={16} strokeWidth={1.5} className="mt-0.5 flex-shrink-0 text-muted-foreground" />
                  {withoutTracking(order)}
                </p>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-border p-5 sm:p-6">
              <h2 className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium">
                <Package size={14} strokeWidth={1.5} /> In this order
              </h2>
              <ul className="divide-y divide-border">
                {order.items.map((item, index) => (
                  <li key={index} className="flex justify-between gap-3 py-2.5 text-sm font-body first:pt-0 last:pb-0">
                    <span className="min-w-0 break-words">{item.name} <span className="text-muted-foreground">({item.size}ml)</span></span>
                    <span className="flex-shrink-0 text-muted-foreground">&times; {item.quantity}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-6 text-[12px] text-muted-foreground font-body leading-relaxed">
              Something not right? Reply to our WhatsApp message or write to{" "}
              <a href="mailto:customercare@blancparfum.in" className="text-foreground hover:underline">customercare@blancparfum.in</a>.{" "}
              <Link to="/profile" className="text-foreground hover:underline">Sign in</Link> to see the full details of your orders.
            </p>
          </>
        )}
      </div>
    </Layout>
  );
};

export default TrackOrder;
