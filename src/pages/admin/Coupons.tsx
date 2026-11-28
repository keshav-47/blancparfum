import { useEffect, useState } from "react";
import { Pencil, Plus, TicketPercent } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { createCoupon, fetchCoupons, setCouponActive, updateCoupon } from "@/api/couponApi";
import { serverMessage } from "@/api/errors";
import {
  couponConditions,
  couponOffer,
  couponState,
  couponStateLabel,
  couponUsage,
  emptyCouponFields,
  fieldsOf,
  readCouponFields,
  type CouponFormFields,
  type CouponState,
} from "@/lib/coupons";
import { useToast } from "@/hooks/use-toast";
import type { Coupon } from "@/types";

const fieldLabel = "text-[11px] uppercase tracking-[0.15em] font-body font-medium";
const hint = "text-[11px] text-muted-foreground font-body";

const stateColor: Record<CouponState, string> = {
  live: "bg-green-600/20 text-green-700 border-green-600/30",
  off: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30",
  scheduled: "bg-blue-600/20 text-blue-700 border-blue-600/30",
  expired: "bg-red-600/20 text-red-700 border-red-600/30",
  used_up: "bg-yellow-600/20 text-yellow-700 border-yellow-600/30",
};

/** Discount codes: the store creates them here, sets their limits, and switches them on and off. */
const AdminCoupons = () => {
  const { toast } = useToast();

  // null while the list is loading
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  // The code being edited, "new" for a new one, null while the form is closed
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const [fields, setFields] = useState<CouponFormFields>(emptyCouponFields);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    let left = false;
    fetchCoupons()
      .then((loaded) => { if (!left) setCoupons(loaded); })
      .catch(() => { if (!left) setLoadFailed(true); });
    return () => { left = true; };
  }, []);

  const set = <K extends keyof CouponFormFields>(field: K, value: CouponFormFields[K]) =>
    setFields((current) => ({ ...current, [field]: value }));

  const openNew = () => {
    setFields(emptyCouponFields);
    setEditing("new");
  };

  const openEdit = (coupon: Coupon) => {
    setFields(fieldsOf(coupon));
    setEditing(coupon);
  };

  const save = async () => {
    const read = readCouponFields(fields);
    if ("problem" in read) {
      toast({ title: read.problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      if (editing === "new") {
        const created = await createCoupon(read.form);
        setCoupons((list) => [created, ...(list ?? [])]);
        toast({ title: `${created.code} created` });
      } else if (editing) {
        const updated = await updateCoupon(editing.id, read.form);
        setCoupons((list) => (list ?? []).map((c) => (c.id === updated.id ? updated : c)));
        toast({ title: `${updated.code} saved` });
      }
      setEditing(null);
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The code could not be saved. Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const switchActive = async (coupon: Coupon, active: boolean) => {
    setSwitching(coupon.id);
    try {
      const updated = await setCouponActive(coupon.id, active);
      setCoupons((list) => (list ?? []).map((c) => (c.id === updated.id ? updated : c)));
      toast({ title: active ? `${updated.code} is switched on` : `${updated.code} is switched off` });
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The code could not be changed. Please try again.", variant: "destructive" });
    } finally {
      setSwitching(null);
    }
  };

  const isPercent = fields.type === "percent";

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <h1 className="font-display text-2xl tracking-wider">Coupons</h1>
        <Button onClick={openNew} className="rounded-full gap-2 text-[11px] uppercase tracking-[0.15em] font-body font-medium">
          <Plus size={14} /> New code
        </Button>
      </div>
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground font-body">
        A signed-in customer enters a code in the cart, for a delivery order. A code never brings an order below ₹1,
        and an order counts as a use once it is paid for; a cancelled order gives the use back.
      </p>

      {loadFailed ? (
        <p className="text-center py-12 text-muted-foreground text-sm">Could not load the codes. Reload the page to try again.</p>
      ) : coupons === null ? (
        <p className="text-center py-12 text-muted-foreground text-sm">Loading…</p>
      ) : coupons.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-14 text-center">
          <TicketPercent size={22} className="mx-auto mb-3 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-body">No codes yet.</p>
          <p className="mt-1 text-sm text-muted-foreground font-body">Create one for a launch, a festival or a first order.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {coupons.map((coupon) => {
            const state = couponState(coupon);
            const conditions = couponConditions(coupon);
            return (
              <div key={coupon.id} className="rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="break-all font-mono text-sm font-semibold tracking-wide">{coupon.code}</span>
                      <Badge variant="outline" className={`text-[10px] uppercase ${stateColor[state]}`}>{couponStateLabel[state]}</Badge>
                    </div>
                    <p className="mt-1.5 text-sm font-body font-medium">{couponOffer(coupon)}</p>
                    {conditions.length > 0 && (
                      <p className="mt-0.5 text-[12px] text-muted-foreground font-body">{conditions.join(" · ")}</p>
                    )}
                    <p className="mt-1.5 text-[12px] text-muted-foreground font-body">{couponUsage(coupon)}</p>
                    {coupon.description && (
                      <p className="mt-1.5 break-words text-[12px] italic text-muted-foreground font-body">{coupon.description}</p>
                    )}
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-3">
                    <Switch
                      checked={coupon.active}
                      disabled={switching === coupon.id}
                      onCheckedChange={(checked) => switchActive(coupon, checked)}
                      aria-label={coupon.active ? `Switch ${coupon.code} off` : `Switch ${coupon.code} on`}
                    />
                    <Button variant="ghost" size="icon" onClick={() => openEdit(coupon)} aria-label={`Edit ${coupon.code}`}>
                      <Pencil size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open && !saving) setEditing(null); }}>
        {/* Scrolls inside itself; data-lenis-prevent leaves the wheel to the dialog */}
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" data-lenis-prevent>
          <DialogHeader>
            <DialogTitle className="font-display text-xl tracking-wider">
              {editing === "new" ? "New code" : `Edit ${editing?.code ?? "code"}`}
            </DialogTitle>
            <DialogDescription className="font-body">
              Only the code and what it takes off are required. Leave a limit empty for no limit.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="coupon-code-field" className={fieldLabel}>Code</Label>
              <Input
                id="coupon-code-field"
                value={fields.code}
                onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
                disabled={editing !== "new"}
                maxLength={40}
                placeholder="WELCOME10"
                autoComplete="off"
                spellCheck={false}
                className="rounded-lg font-mono"
              />
              {editing !== "new" && (
                <p className={hint}>A code cannot be renamed. Switch this one off and create a new one instead.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <span className={fieldLabel}>It takes off</span>
              <div className="grid grid-cols-2 gap-2 rounded-full bg-secondary/60 p-1" role="radiogroup" aria-label="Kind of discount">
                {([["percent", "A percentage"], ["amount", "A fixed amount"]] as const).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={fields.type === type}
                    onClick={() => set("type", type)}
                    className={`rounded-full px-3 py-2 text-[11px] font-body font-medium uppercase tracking-[0.13em] transition-colors ${
                      fields.type === type ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="coupon-value" className={fieldLabel}>{isPercent ? "Percent off" : "Rupees off"}</Label>
                <Input
                  id="coupon-value"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={isPercent ? 100 : undefined}
                  step="any"
                  value={fields.value}
                  onChange={(e) => set("value", e.target.value)}
                  placeholder={isPercent ? "10" : "300"}
                  className="rounded-lg"
                />
              </div>
              {isPercent && (
                <div className="space-y-1.5">
                  <Label htmlFor="coupon-max" className={fieldLabel}>Highest discount (₹)</Label>
                  <Input
                    id="coupon-max"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={fields.maxDiscount}
                    onChange={(e) => set("maxDiscount", e.target.value)}
                    placeholder="No ceiling"
                    className="rounded-lg"
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="coupon-min" className={fieldLabel}>Smallest order (₹)</Label>
              <Input
                id="coupon-min"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={fields.minOrderAmount}
                onChange={(e) => set("minOrderAmount", e.target.value)}
                placeholder="Any order"
                className="rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="coupon-starts" className={fieldLabel}>Starts</Label>
                <Input id="coupon-starts" type="datetime-local" value={fields.startsAt} onChange={(e) => set("startsAt", e.target.value)} className="rounded-lg" />
                <p className={hint}>Empty: at once</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coupon-ends" className={fieldLabel}>Ends</Label>
                <Input id="coupon-ends" type="datetime-local" value={fields.endsAt} onChange={(e) => set("endsAt", e.target.value)} className="rounded-lg" />
                <p className={hint}>Empty: never</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="coupon-uses" className={fieldLabel}>Uses in all</Label>
                <Input
                  id="coupon-uses"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={fields.usageLimit}
                  onChange={(e) => set("usageLimit", e.target.value)}
                  placeholder="No limit"
                  className="rounded-lg"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coupon-per-customer" className={fieldLabel}>Uses per customer</Label>
                <Input
                  id="coupon-per-customer"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={fields.perCustomerLimit}
                  onChange={(e) => set("perCustomerLimit", e.target.value)}
                  placeholder="No limit"
                  className="rounded-lg"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-sm font-body">
              <input type="checkbox" checked={fields.firstOrderOnly} onChange={(e) => set("firstOrderOnly", e.target.checked)} className="mt-1" />
              <span>
                For a first order only
                <span className="block text-[11px] text-muted-foreground">Refused for a customer who has already paid for an order.</span>
              </span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="coupon-description" className={fieldLabel}>Description (optional)</Label>
              <Input
                id="coupon-description"
                value={fields.description}
                onChange={(e) => set("description", e.target.value)}
                maxLength={255}
                placeholder="10% off your first order"
                className="rounded-lg"
              />
              <p className={hint}>The customer sees this under the code once it is applied.</p>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5">
              <Label htmlFor="coupon-active" className="text-sm font-body">
                Switched on
                <span className="block text-[11px] font-normal text-muted-foreground">Customers can use it within the limits above.</span>
              </Label>
              <Switch id="coupon-active" checked={fields.active} onCheckedChange={(checked) => set("active", checked)} />
            </div>

            <Button onClick={save} disabled={saving} className="w-full rounded-full uppercase tracking-[0.15em] text-[11px] h-11 font-body font-medium">
              {saving ? "Saving…" : editing === "new" ? "Create code" : "Save changes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminCoupons;
