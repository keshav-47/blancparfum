import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  fetchCourierAutomation,
  fetchCourierPlatforms,
  saveCourierAutomation,
  saveCourierPlatform,
  serverMessage,
} from "@/api/shipmentApi";
import { rupees } from "@/lib/money";
import { useToast } from "@/hooks/use-toast";
import type { CourierPlatform, CourierAutomation as Instruction } from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const wrong = "Something went wrong. Please try again.";

/** How a platform stands, in a few words: what the admin needs to know before relying on it. */
const standing = (platform: CourierPlatform): { words: string; problem: boolean } => {
  if (!platform.configured) return { words: "Not set up on the server yet", problem: true };
  if (!platform.connected) return { words: platform.problem ?? "Not answering right now", problem: true };
  const from = [platform.pickupCity ?? platform.pickupName, platform.pickupPincode].filter(Boolean).join(" ");
  return {
    words: ["Connected", from && `collected from ${from}`, platform.walletBalance != null && `wallet ${rupees(platform.walletBalance)}`]
      .filter(Boolean).join(" · "),
    problem: false,
  };
};

/**
 * The store's couriers, at the top of the orders list: which shipping platforms couriers are
 * booked through (each switched on or off here), whether a courier is booked by itself as soon
 * as an order is paid, and the most that may be spent on one parcel without asking.
 */
const CourierAutomation = () => {
  const { toast } = useToast();
  const [platforms, setPlatforms] = useState<CourierPlatform[] | null>(null);
  const [instruction, setInstruction] = useState<Instruction | null>(null);
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Without an answer nothing is offered: the orders list is what this page is for
    fetchCourierPlatforms()
      .then((found) => { if (!cancelled) setPlatforms(found); })
      .catch(() => undefined);
    fetchCourierAutomation()
      .then((current) => {
        if (cancelled) return;
        setInstruction(current);
        setLimit(current.maxRate == null ? "" : String(current.maxRate));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  if (!platforms || platforms.length === 0) {
    return null;
  }

  const switchPlatform = async (platform: CourierPlatform, on: boolean) => {
    if (!on && !confirm(`Switch ${platform.name} off? No new courier is booked through it. Parcels already booked there stay with it and are still followed.`)) {
      return;
    }
    setBusy(true);
    try {
      const saved = await saveCourierPlatform(platform.id, on);
      setPlatforms((current) => (current ?? []).map((each) => (each.id === saved.id ? saved : each)));
      toast({ title: `${saved.name} is ${saved.enabled ? "on" : "off"}` });
    } catch (error) {
      toast({ title: serverMessage(error) ?? wrong, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const save = async (enabled: boolean, maxRate: number | null, done: string) => {
    setBusy(true);
    try {
      const saved = await saveCourierAutomation(enabled, maxRate);
      setInstruction(saved);
      setLimit(saved.maxRate == null ? "" : String(saved.maxRate));
      toast({ title: done });
    } catch (error) {
      toast({ title: serverMessage(error) ?? wrong, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (on: boolean) => {
    if (!instruction) return;
    // Switching it on lets the store spend from the wallets with nobody confirming each parcel
    if (on && !confirm("Book a courier as soon as an order is paid? The freight is taken from the platform's wallet without anyone confirming each one.")) {
      return;
    }
    void save(on, instruction.maxRate, on ? "Couriers are now booked as soon as an order is paid" : "Couriers are now booked by hand");
  };

  const saveLimit = () => {
    if (!instruction) return;
    const typed = limit.trim();
    const amount = typed === "" ? null : Number(typed);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
      toast({ title: "Enter the limit in rupees, or leave it empty for no limit", variant: "destructive" });
      return;
    }
    void save(instruction.enabled, amount, amount === null ? "No limit on what a courier may ask" : `Limit set to ${rupees(amount)} a parcel`);
  };

  const unchanged = instruction != null && (limit.trim() === "" ? null : Number(limit)) === instruction.maxRate;
  const anyOn = platforms.some((platform) => platform.configured && platform.enabled);

  return (
    <div className="mb-6 rounded-xl border border-border p-4">
      <p className={`${heading} flex items-center gap-2`}><Truck size={14} /> Couriers</p>

      <ul className="mt-3 space-y-3" aria-label="Shipping platforms">
        {platforms.map((platform) => {
          const state = standing(platform);
          return (
            <li key={platform.id} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-body font-medium">{platform.name}</p>
                <p className={`text-[11px] font-body ${state.problem ? "text-destructive" : "text-muted-foreground"}`}>{state.words}</p>
              </div>
              <Switch
                checked={platform.enabled}
                onCheckedChange={(on) => void switchPlatform(platform, on)}
                disabled={busy || !platform.configured}
                aria-label={`Book couriers through ${platform.name}`}
              />
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] font-body text-muted-foreground">
        Prices are compared across every platform that is on. Off: no new couriers are booked through it; parcels
        already booked there are still followed.
      </p>

      {instruction?.available && (
        <div className="mt-4 border-t border-border pt-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-body font-medium">Booking by itself</p>
              <p className="mt-1 text-sm font-body">
                {instruction.enabled
                  ? <>A courier is booked as soon as an order is paid: the cheapest one that goes by road
                      {anyOn ? " on any platform that is on" : ""}
                      {instruction.maxRate != null ? <>, up to {rupees(instruction.maxRate)} a parcel.</> : ", whatever it asks."}</>
                  : "Couriers are booked by hand, from each order's page."}
              </p>
              <p className="mt-1 text-[11px] font-body text-muted-foreground">
                {instruction.enabled
                  ? "Switch this off on days nobody can pack: the courier comes the next working day. An order it cannot book is left for you, with the reason on its page."
                  : "Switch this on to have the label waiting when you open a paid order."}
              </p>
            </div>
            <Switch
              checked={instruction.enabled}
              onCheckedChange={switchTo}
              disabled={busy}
              aria-label="Book a courier as soon as an order is paid"
            />
          </div>

          {instruction.enabled && (
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="courier-limit" className="text-[11px] uppercase tracking-[0.15em] font-body font-medium">
                  Most to spend on one parcel without asking (₹)
                </Label>
                <Input
                  id="courier-limit"
                  inputMode="decimal"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  placeholder="No limit"
                  className="w-40 rounded-lg"
                />
              </div>
              <Button
                onClick={saveLimit}
                disabled={busy || unchanged}
                variant="outline"
                className="rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium"
              >
                Save limit
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CourierAutomation;
