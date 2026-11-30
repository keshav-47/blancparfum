import { useEffect, useState } from "react";
import { ExternalLink, MapPin, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DeliveryTimeline from "@/components/orders/DeliveryTimeline";
import { BookCourier, BookedCourier } from "@/components/admin/CourierBooking";
import {
  addDeliveryUpdate,
  fetchCourierStatus,
  fetchShipment,
  removeTrackingDetails,
  saveTrackingDetails,
  serverMessage,
} from "@/api/shipmentApi";
import { safeTrackingUrl, shipmentStatusLabel } from "@/lib/delivery";
import { useToast } from "@/hooks/use-toast";
import type { CourierStatus, Order, Shipment, ShipmentStatus } from "@/types";

const COURIERS = ["Delhivery", "Blue Dart", "DTDC", "Xpressbees", "Ekart", "Amazon Shipping", "Shadowfax", "India Post"];

/** The updates an admin can add by hand, in the order a delivery usually goes. */
const MANUAL_UPDATES: ShipmentStatus[] = [
  "picked_up",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "delivery_failed",
  "returning",
  "returned",
  "exception",
];

const CLOSED: ShipmentStatus[] = ["delivered", "returned", "cancelled"];

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const fieldLabel = "text-[11px] uppercase tracking-[0.15em] font-body font-medium";

interface Props {
  order: Order;
  /** Called after anything that can change the order itself, so the page can reload it. */
  onChanged: () => void;
}

/** Everything an admin does about the delivery of one order: enter tracking details, add progress, see the history. */
const OrderDelivery = ({ order, onChanged }: Props) => {
  const { toast } = useToast();

  // undefined while loading, null when the order has no tracking details yet
  const [shipment, setShipment] = useState<Shipment | null | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [handedToCourier, setHandedToCourier] = useState(true);

  const [updateStatus, setUpdateStatus] = useState<ShipmentStatus>("in_transit");
  const [note, setNote] = useState("");
  const [location, setLocation] = useState("");

  // Whether a courier can be booked through a shipping platform: undefined while asking, null when it cannot be told
  const [courier, setCourier] = useState<CourierStatus | null | undefined>(undefined);
  const [byHand, setByHand] = useState(false);

  // Reloads when the order's status changes too: marking an order delivered or
  // cancelled by hand closes its delivery on the server.
  useEffect(() => {
    if (order.fulfillmentType === "in_store") return;

    let cancelled = false;
    setLoadFailed(false);
    fetchShipment(order.id)
      .then((loaded) => { if (!cancelled) setShipment(loaded); })
      .catch(() => { if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [order.id, order.status, order.fulfillmentType]);

  const address = order.deliveryAddress;
  const canBeShipped = order.status === "processing" || order.status === "shipped";
  const needsACourier = shipment === null && canBeShipped && order.fulfillmentType !== "in_store";

  // The platforms are only asked when there is an order to book a courier for
  useEffect(() => {
    if (!needsACourier) return;

    let cancelled = false;
    setCourier(undefined);
    fetchCourierStatus(order.id)
      .then((status) => { if (!cancelled) setCourier(status); })
      .catch(() => { if (!cancelled) setCourier(null); });
    return () => { cancelled = true; };
  }, [needsACourier, order.id]);

  // Booked through a shipping platform, as opposed to tracking details typed in by hand
  const booked = shipment != null && shipment.source !== "manual";

  const startEditing = () => {
    setCourierName(shipment?.courierName ?? "");
    setTrackingNumber(shipment?.trackingNumber ?? "");
    setTrackingUrl(shipment?.trackingUrl ?? "");
    // Correcting a typo must not ship the order by accident: the box starts unticked when editing.
    setHandedToCourier(false);
    setEditing(true);
  };

  const run = async (action: () => Promise<Shipment | null>, done: string) => {
    setBusy(true);
    try {
      setShipment(await action());
      toast({ title: done });
      onChanged();
      return true;
    } catch (error) {
      toast({ title: serverMessage(error) ?? "Something went wrong. Please try again.", variant: "destructive" });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveDetails = async () => {
    if (!courierName.trim() || !trackingNumber.trim()) {
      toast({ title: "Courier and tracking number are required", variant: "destructive" });
      return;
    }
    if (trackingUrl.trim() && !safeTrackingUrl(trackingUrl.trim())) {
      toast({ title: "The tracking link must start with http:// or https://", variant: "destructive" });
      return;
    }
    const saved = await run(
      () => saveTrackingDetails(order.id, {
        courierName: courierName.trim(),
        trackingNumber: trackingNumber.trim(),
        trackingUrl: trackingUrl.trim() || undefined,
        handedToCourier,
      }),
      "Tracking details saved",
    );
    if (saved) setEditing(false);
  };

  const addUpdate = async () => {
    const added = await run(
      () => addDeliveryUpdate(order.id, {
        status: updateStatus,
        note: note.trim() || undefined,
        location: location.trim() || undefined,
      }),
      `Delivery updated: ${shipmentStatusLabel[updateStatus]}`,
    );
    if (added) {
      setNote("");
      setLocation("");
    }
  };

  const remove = async () => {
    const question = booked
      ? "Cancel the courier booked for this order? The platform returns the freight to its wallet when the parcel has not been collected yet."
      : "Remove the tracking details and their history from this order?";
    if (!confirm(question)) return;
    await run(async () => {
      await removeTrackingDetails(order.id);
      return null;
    }, booked ? "Courier booking cancelled" : "Tracking details removed");
  };

  const detailsForm = (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="courier-name" className={fieldLabel}>Courier</Label>
          <Input id="courier-name" list="courier-names" value={courierName} onChange={(e) => setCourierName(e.target.value)} placeholder="Delhivery" className="rounded-lg" />
          <datalist id="courier-names">{COURIERS.map((name) => <option key={name} value={name} />)}</datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tracking-number" className={fieldLabel}>Tracking number</Label>
          <Input id="tracking-number" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="AWB number" className="rounded-lg font-mono" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tracking-url" className={fieldLabel}>Tracking link (optional)</Label>
        <Input id="tracking-url" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} placeholder="https://…" className="rounded-lg" />
      </div>
      {(!shipment || shipment.status === "awaiting_pickup") && (
        <label className="flex items-start gap-2 text-sm font-body">
          <input type="checkbox" checked={handedToCourier} onChange={(e) => setHandedToCourier(e.target.checked)} className="mt-1" />
          <span>
            The courier already has the parcel
            <span className="block text-[11px] text-muted-foreground">Marks the order shipped and emails the customer the tracking details.</span>
          </span>
        </label>
      )}
      <div className="flex gap-2">
        <Button onClick={saveDetails} disabled={busy} className="rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
          {busy ? "Saving…" : "Save tracking details"}
        </Button>
        {shipment && (
          <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy} className="rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
            Cancel
          </Button>
        )}
      </div>
    </div>
  );

  let body;
  if (order.fulfillmentType === "in_store") {
    body = <p className="text-sm text-muted-foreground font-body">This order is collected at the store, so there is nothing to ship.</p>;
  } else if (loadFailed) {
    body = <p className="text-sm text-muted-foreground font-body">Could not load the delivery details. Reload the page to try again.</p>;
  } else if (shipment === undefined) {
    body = <p className="text-sm text-muted-foreground font-body">Loading…</p>;
  } else if (shipment === null) {
    if (!canBeShipped) {
      body = <p className="text-sm text-muted-foreground font-body">Tracking details can be added once an order is paid, and until it is delivered or cancelled.</p>;
    } else if (courier === undefined) {
      body = <p className="text-sm text-muted-foreground font-body">Loading…</p>;
    } else if (courier?.connected) {
      body = (
        <div className="space-y-5">
          <BookCourier
            order={order}
            status={courier}
            onBooked={(parcel) => {
              setShipment(parcel);
              onChanged();
            }}
          />
          <div className="border-t border-border pt-4">
            {byHand ? detailsForm : (
              <button type="button" onClick={() => setByHand(true)} className="text-xs font-body text-muted-foreground hover:text-foreground">
                Arranged the courier yourself? Enter its tracking details
              </button>
            )}
          </div>
        </div>
      );
    } else {
      body = (
        <div className="space-y-4">
          {courier?.configured && courier.problem && (
            <p className="text-xs font-body text-destructive">
              Couriers cannot be booked right now. {courier.problem}
            </p>
          )}
          {detailsForm}
        </div>
      );
    }
  } else if (editing) {
    body = detailsForm;
  } else {
    const link = safeTrackingUrl(shipment.trackingUrl);
    const open = !CLOSED.includes(shipment.status);
    body = (
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-body font-medium">{shipment.courierName}</p>
            <p className="break-all font-mono text-xs text-muted-foreground">{shipment.trackingNumber}</p>
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-body text-accent hover:underline">
                Open tracking page <ExternalLink size={12} />
              </a>
            )}
          </div>
          <Badge variant="outline" className="text-[10px] uppercase">{shipmentStatusLabel[shipment.status]}</Badge>
        </div>

        {booked && <BookedCourier orderId={order.id} shipment={shipment} onShipment={setShipment} />}

        {open && (
          <div className="space-y-3 border-t border-border pt-4">
            <p className={heading}>Add an update</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select value={updateStatus} onValueChange={(value) => setUpdateStatus(value as ShipmentStatus)}>
                <SelectTrigger aria-label="Delivery status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MANUAL_UPDATES.map((status) => (
                    <SelectItem key={status} value={status}>{shipmentStatusLabel[status]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" className="rounded-lg" />
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Place (optional)" aria-label="Place" className="rounded-lg" />
            </div>
            <p className="text-[11px] text-muted-foreground font-body">
              The customer is emailed when the parcel ships, goes out for delivery, is delivered, misses a delivery attempt or turns back.
            </p>
            <Button onClick={addUpdate} disabled={busy} variant="outline" className="rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
              {busy ? "Saving…" : "Add update"}
            </Button>
          </div>
        )}

        <div className="border-t border-border pt-4">
          <p className={`${heading} mb-3`}>History</p>
          <DeliveryTimeline events={shipment.events} />
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-4 text-xs font-body">
          {/* A booked courier's tracking number is the courier's own: there is nothing to correct by hand */}
          {!booked && (
            <button type="button" onClick={startEditing} disabled={busy} className="text-muted-foreground hover:text-foreground">
              Edit tracking details
            </button>
          )}
          {/* A booked courier can be cancelled until it has collected the parcel; after that only its platform can call it back */}
          {(!booked || !open || shipment.status === "awaiting_pickup") && (
            <button type="button" onClick={remove} disabled={busy} className="text-destructive hover:underline">
              {booked && open ? "Cancel the courier booking" : "Remove tracking details"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border p-5">
      <h3 className={`${heading} mb-4 flex items-center gap-2`}>
        <Truck size={14} /> Delivery
      </h3>
      {address && (
        <p className="mb-4 flex items-start gap-2 text-sm font-body">
          <MapPin size={14} className="mt-0.5 flex-shrink-0 text-muted-foreground" />
          <span>
            {address.street}, {address.city}, {address.state} {address.zip}
            {address.country && address.country !== "India" ? `, ${address.country}` : ""}
          </span>
        </p>
      )}
      {body}
    </div>
  );
};

export default OrderDelivery;
