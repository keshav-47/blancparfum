import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  bookCourier,
  fetchCourierBooking,
  fetchCourierQuotes,
  makeCourierLabel,
  refreshCourierTracking,
  requestCourierPickup,
  serverMessage,
} from "@/api/shipmentApi";
import { formatDeliveryTime, safeTrackingUrl } from "@/lib/delivery";
import { rupees } from "@/lib/money";
import { useToast } from "@/hooks/use-toast";
import type { CourierBooking, CourierQuote, CourierStatus, Order, ParcelSize, Shipment } from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const fieldLabel = "text-[11px] uppercase tracking-[0.15em] font-body font-medium";
const pill = "rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium";
const wrong = "Something went wrong. Please try again.";

/**
 * The courier a parcel goes with unless the admin picks another: the cheapest that goes by
 * road. Where only couriers that fly are offered, none is proposed: perfume with alcohol is
 * not allowed on aircraft, so flying it has to be someone's own decision, never the form's.
 */
const usualChoice = (quotes: CourierQuote[]): CourierQuote | undefined =>
  quotes.find((quote) => quote.surface);

/** A courier is told apart by its platform and its id there: two platforms can both carry "Delhivery Surface". */
const keyOf = (quote: CourierQuote) => `${quote.platform}:${quote.courierId}`;

const SIZE_FIELDS: { key: keyof ParcelSize; label: string }[] = [
  { key: "weightKg", label: "Weight (kg)" },
  { key: "lengthCm", label: "Length (cm)" },
  { key: "breadthCm", label: "Breadth (cm)" },
  { key: "heightCm", label: "Height (cm)" },
];

interface BookCourierProps {
  order: Order;
  /** The shipping platforms as they answered just now; this is only shown when one that is on is connected. */
  status: CourierStatus;
  onBooked: (shipment: Shipment) => void;
}

/**
 * Booking a courier for a packed order: the admin says what the parcel weighs and measures,
 * sees what each courier on every platform that is switched on asks, and books one. Booking
 * takes the freight from that platform's wallet, so nothing is booked before the price was on
 * screen and confirmed.
 */
export const BookCourier = ({ order, status, onBooked }: BookCourierProps) => {
  const { toast } = useToast();

  const [size, setSize] = useState<Record<keyof ParcelSize, string>>({
    weightKg: String(status.weightKg),
    lengthCm: String(status.lengthCm),
    breadthCm: String(status.breadthCm),
    heightCm: String(status.heightCm),
  });
  // null until prices were asked for; they belong to the size they were asked with
  const [quotes, setQuotes] = useState<CourierQuote[] | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [quotedFor, setQuotedFor] = useState<ParcelSize | null>(null);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<"prices" | "booking" | null>(null);

  const changeSize = (key: keyof ParcelSize, value: string) => {
    setSize((current) => ({ ...current, [key]: value }));
    // A price for another weight is not a price for this parcel
    setQuotes(null);
    setProblems([]);
    setQuotedFor(null);
    setChosenKey(null);
  };

  const parcel = (): ParcelSize | null => {
    const read = Object.fromEntries(SIZE_FIELDS.map(({ key }) => [key, Number(size[key])])) as Record<keyof ParcelSize, number>;
    const usable = SIZE_FIELDS.every(({ key }) => Number.isFinite(read[key]) && read[key] > 0);
    if (!usable) {
      toast({ title: "Enter the parcel's weight and its three sizes as numbers above zero", variant: "destructive" });
      return null;
    }
    return read;
  };

  const seePrices = async () => {
    const asked = parcel();
    if (!asked) return;
    setBusy("prices");
    try {
      const found = await fetchCourierQuotes(order.id, asked);
      setQuotes(found.quotes);
      setProblems(found.problems);
      setQuotedFor(asked);
      const usual = usualChoice(found.quotes);
      setChosenKey(usual ? keyOf(usual) : null);
    } catch (error) {
      toast({ title: serverMessage(error) ?? wrong, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const chosen = quotes?.find((quote) => keyOf(quote) === chosenKey);

  const book = async () => {
    if (!chosen || !quotedFor) return;
    const flies = chosen.surface ? "" : " This courier FLIES: perfume with alcohol is not allowed on aircraft and can be held or sent back.";
    if (!confirm(`Book ${chosen.name} through ${chosen.platformName} for ${rupees(chosen.rate)}?${flies} `
      + `The amount is taken from the ${chosen.platformName} wallet.`)) return;
    setBusy("booking");
    try {
      const booked = await bookCourier(order.id, chosen, quotedFor);
      toast({
        title: `${booked.shipment.courierName} booked`,
        description: booked.warnings.length > 0 ? booked.warnings.join(" ") : `Tracking number ${booked.shipment.trackingNumber}`,
        variant: booked.warnings.length > 0 ? "destructive" : undefined,
      });
      onBooked(booked.shipment);
    } catch (error) {
      toast({ title: serverMessage(error) ?? wrong, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  // The platforms prices are asked from: set up, switched on, and answering
  const usable = status.platforms.filter((platform) => platform.configured && platform.enabled && platform.connected);
  const wallet = chosen ? status.platforms.find((platform) => platform.id === chosen.platform)?.walletBalance ?? null : null;
  const tooLittle = chosen != null && wallet != null && wallet < chosen.rate;

  return (
    <div className="space-y-4">
      <div>
        <p className={heading}>Book a courier</p>
        {usable.map((platform) => (
          <p key={platform.id} className="mt-1 text-xs font-body text-muted-foreground">
            {platform.name}: collected from {[platform.pickupCity ?? platform.pickupName, platform.pickupPincode].filter(Boolean).join(" ")
              || "your pickup address"}
            {platform.walletBalance != null && <> · wallet {rupees(platform.walletBalance)}</>}
          </p>
        ))}
        {usable.filter((platform) => platform.pickupPhoneVerified === false).map((platform) => (
          <p key={platform.id} className="mt-1 text-xs font-body text-destructive">
            The pickup address's phone number is not verified in {platform.name} yet. Its couriers do not come until it is.
          </p>
        ))}
        {status.notBookedBecause && (
          <p className="mt-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs font-body text-destructive">
            The store did not book a courier for this order by itself. {status.notBookedBecause}
          </p>
        )}
      </div>

      {/* items-end: a label that wraps onto two lines must not push its box below the others */}
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
        {SIZE_FIELDS.map(({ key, label }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`parcel-${key}`} className={fieldLabel}>{label}</Label>
            <Input
              id={`parcel-${key}`}
              inputMode="decimal"
              value={size[key]}
              onChange={(e) => changeSize(key, e.target.value)}
              className="rounded-lg"
            />
          </div>
        ))}
      </div>
      <p className="text-[11px] font-body text-muted-foreground">
        Estimated from what is in the order. Put the packed parcel on a scale and correct it if it differs:
        couriers measure it again and charge by what they find.
      </p>

      {quotes === null ? (
        <Button onClick={seePrices} disabled={busy !== null} variant="outline" className={pill}>
          {busy === "prices" ? "Asking the couriers…" : "See courier prices"}
        </Button>
      ) : quotes.length === 0 ? (
        <p className="text-sm font-body text-muted-foreground">No courier offered a price for this parcel.</p>
      ) : (
        <div className="space-y-3">
          {quotes.some((quote) => quote.surface) ? (
            <p className="text-[11px] font-body text-muted-foreground">
              Cheapest first, from every platform that is switched on, with what each adds to the freight. Perfume travels by
              road: a courier that flies is marked.
            </p>
          ) : (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs font-body text-destructive">
              No courier that goes by road serves this pincode on the platforms that are switched on; these are the only ones
              offered, and they fly. Perfume with alcohol is not allowed on aircraft. Choose one only if you are sure this parcel may fly.
            </p>
          )}
          {problems.map((problem) => (
            <p key={problem} className="text-[11px] font-body text-muted-foreground">{problem}</p>
          ))}
          <div role="radiogroup" aria-label="Couriers" data-lenis-prevent className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {quotes.map((quote) => (
              <label
                key={keyOf(quote)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${
                  keyOf(quote) === chosenKey ? "border-foreground" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name={`courier-${order.id}`}
                  checked={keyOf(quote) === chosenKey}
                  onChange={() => setChosenKey(keyOf(quote))}
                  aria-label={`${quote.name} via ${quote.platformName}, ${rupees(quote.rate)}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-body font-medium">{quote.name}</span>
                  <span className={`block text-[11px] font-body ${quote.surface ? "text-muted-foreground" : "text-destructive"}`}>
                    {quote.surface ? "By road" : "By air"}
                    {` · via ${quote.platformName}`}
                    {quote.days != null && ` · about ${quote.days} ${quote.days === 1 ? "day" : "days"}`}
                    {quote.rating != null && ` · rated ${quote.rating}`}
                  </span>
                </span>
                <span className="text-sm font-body font-medium tabular-nums">{rupees(quote.rate)}</span>
              </label>
            ))}
          </div>
          {chosen && chosen.insurance + chosen.whatsapp > 0 && (
            <p className="text-[11px] font-body text-muted-foreground">
              {rupees(chosen.rate)} is {rupees(chosen.freight)} for the courier
              {chosen.insurance > 0 && <> + {rupees(chosen.insurance)} {chosen.platformName} insurance</>}
              {chosen.whatsapp > 0 && <> + {rupees(chosen.whatsapp)} {chosen.platformName}'s WhatsApp updates to the buyer</>}.
            </p>
          )}
          {tooLittle && (
            <p className="text-xs font-body text-destructive">
              The {chosen?.platformName} wallet holds less than this courier asks. Recharge it first.
            </p>
          )}
          {chosen && (
            // Courier names run long ("India Post-Business Parcel Surface Prepaid"): on a phone the label wraps inside the card
            <Button onClick={book} disabled={busy !== null} className={`${pill} h-auto min-h-10 max-w-full whitespace-normal py-2.5`}>
              {busy === "booking" ? "Booking…" : `Book ${chosen.name} for ${rupees(chosen.rate)}`}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

interface BookedCourierProps {
  orderId: string;
  shipment: Shipment;
  /** Called with the delivery as it stands after the platform was asked for news. */
  onShipment: (shipment: Shipment) => void;
}

/** What comes with a courier booked through a shipping platform: the label to print, the pickup, and asking for news. */
export const BookedCourier = ({ orderId, shipment, onShipment }: BookedCourierProps) => {
  const { toast } = useToast();
  // undefined while loading, null when no platform has a booking for this order (any more)
  const [booking, setBooking] = useState<CourierBooking | null | undefined>(undefined);
  const [busy, setBusy] = useState<"label" | "pickup" | "news" | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCourierBooking(orderId)
      .then((found) => { if (!cancelled) setBooking(found); })
      .catch(() => { if (!cancelled) setBooking(null); });
    return () => { cancelled = true; };
  }, [orderId, shipment.trackingNumber]);

  const run = async <T,>(what: "label" | "pickup" | "news", action: () => Promise<T>, done: (result: T) => string) => {
    setBusy(what);
    try {
      toast({ title: done(await action()) });
    } catch (error) {
      toast({ title: serverMessage(error) ?? wrong, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const makeLabel = () => run("label", () => makeCourierLabel(orderId), (made) => {
    setBooking(made);
    return "The label is ready to print";
  });

  const askForPickup = () => run("pickup", () => requestCourierPickup(orderId), (asked) => {
    setBooking(asked);
    return "The courier has been asked to collect the parcel";
  });

  const askForNews = () => run("news", () => refreshCourierTracking(orderId), (latest) => {
    onShipment(latest);
    return "Checked with the courier";
  });

  if (!booking) {
    return null;
  }

  const label = safeTrackingUrl(booking.labelUrl);
  const waiting = shipment.status === "awaiting_pickup";
  const closed = shipment.status === "delivered" || shipment.status === "returned" || shipment.status === "cancelled";
  const pickupTime = formatDeliveryTime(booking.pickupScheduledFor);

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <p className={heading}>
        {booking.automatic ? `Booked by the store itself, through ${booking.providerName}` : `Booked through ${booking.providerName}`}
      </p>
      <p className="text-xs font-body text-muted-foreground">
        Order number there: <span className="font-mono">{booking.reference}</span>
        {booking.quotedRate != null && <> · quoted {rupees(booking.quotedRate)}</>}
      </p>

      {waiting && (
        <p className="text-sm font-body">
          {booking.pickupRequested
            ? <>The courier has been asked to collect the parcel{pickupTime && <>, expected {pickupTime}</>}.</>
            : "The courier has not been asked to collect the parcel yet."}
          {booking.pickupNote && <span className="block text-[11px] text-muted-foreground">{booking.pickupNote}</span>}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {label && (
          <a
            href={label}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-[11px] font-body font-medium uppercase tracking-[0.15em] hover:border-foreground"
          >
            Print the label <ExternalLink size={12} />
          </a>
        )}
        {!closed && (
          <Button onClick={makeLabel} disabled={busy !== null} variant="outline" className={pill}>
            {busy === "label" ? "Making it…" : label ? "Make the label again" : "Get label"}
          </Button>
        )}
        {waiting && !booking.pickupRequested && (
          <Button onClick={askForPickup} disabled={busy !== null} variant="outline" className={pill}>
            {busy === "pickup" ? "Asking…" : "Request pickup"}
          </Button>
        )}
        {!closed && (
          <Button onClick={askForNews} disabled={busy !== null} variant="ghost" className={pill}>
            {busy === "news" ? "Checking…" : "Check for news"}
          </Button>
        )}
      </div>
    </div>
  );
};
