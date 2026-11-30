import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fetchCourierAutomation, saveCourierAutomation, serverMessage } from "@/api/shipmentApi";
import { rupees } from "@/lib/money";
import { useToast } from "@/hooks/use-toast";
import type { CourierAutomation as Instruction } from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";

/**
 * The store's standing instruction about couriers, at the top of the orders list: whether a
 * courier is booked by itself as soon as an order is paid, and the most that may be spent on
 * one parcel without asking. Shown only where Shiprocket is connected.
 */
const CourierAutomation = () => {
  const { toast } = useToast();
  const [instruction, setInstruction] = useState<Instruction | null>(null);
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchCourierAutomation()
      .then((current) => {
        if (cancelled) return;
        setInstruction(current);
        setLimit(current.maxRate == null ? "" : String(current.maxRate));
      })
      // Without an answer nothing is offered: the orders list is what this page is for
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  if (!instruction?.available) {
    return null;
  }

  const save = async (enabled: boolean, maxRate: number | null, done: string) => {
    setBusy(true);
    try {
      const saved = await saveCourierAutomation(enabled, maxRate);
      setInstruction(saved);
      setLimit(saved.maxRate == null ? "" : String(saved.maxRate));
      toast({ title: done });
    } catch (error) {
      toast({ title: serverMessage(error) ?? "Something went wrong. Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (on: boolean) => {
    // Switching it on lets the store spend from the wallet with nobody confirming each parcel
    if (on && !confirm("Book a courier as soon as an order is paid? The freight is taken from the Shiprocket wallet without anyone confirming each one.")) {
      return;
    }
    void save(on, instruction.maxRate, on ? "Couriers are now booked as soon as an order is paid" : "Couriers are now booked by hand");
  };

  const saveLimit = () => {
    const typed = limit.trim();
    const amount = typed === "" ? null : Number(typed);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
      toast({ title: "Enter the limit in rupees, or leave it empty for no limit", variant: "destructive" });
      return;
    }
    void save(instruction.enabled, amount, amount === null ? "No limit on what a courier may ask" : `Limit set to ${rupees(amount)} a parcel`);
  };

  const unchanged = (limit.trim() === "" ? null : Number(limit)) === instruction.maxRate;

  return (
    <div className="mb-6 rounded-xl border border-border p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className={`${heading} flex items-center gap-2`}><Truck size={14} /> Couriers</p>
          <p className="mt-1 text-sm font-body">
            {instruction.enabled
              ? <>A courier is booked as soon as an order is paid: the cheapest one that goes by road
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
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4">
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
  );
};

export default CourierAutomation;
