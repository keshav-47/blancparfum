import { useState } from "react";
import { format } from "date-fns";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch } from "@/store/hooks";
import { cancelOrder, fetchAdminOrders, refundOrder } from "@/store/slices/adminSlice";
import { rupees } from "@/lib/money";
import { useToast } from "@/hooks/use-toast";
import type { Order } from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const fieldLabel = "text-[11px] uppercase tracking-[0.15em] font-body font-medium";
const actionButton = "rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium";

/**
 * Cancelling an order and giving its payment back, from the order page.
 *
 * A refund sends real money through Razorpay and cannot be taken back, so each
 * one is spelled out with its amount and confirmed in a dialog before it is asked for.
 */
const OrderCancellation = ({ order }: { order: Order }) => {
  const dispatch = useAppDispatch();
  const { toast } = useToast();

  // What the dialog asks about stays as it was while the dialog fades out, so its text does not change on the way
  const [asking, setAsking] = useState<"cancel" | "refund">("cancel");
  const [open, setOpen] = useState(false);
  const [refund, setRefund] = useState(true);
  const [restock, setRestock] = useState(true);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const shortId = order.id.substring(0, 8).toUpperCase();
  const amount = rupees(order.total);
  const refunded = order.refundedAmount != null;
  // A payment that was received and has not been given back
  const holdsPayment = order.paid === true;
  const delivered = order.status === "delivered";
  const cancelled = order.status === "cancelled";
  const canCancel = !delivered && !cancelled;
  const canRefund = holdsPayment && (delivered || cancelled);

  // What the open dialog was asked about. The order changes under it the moment the request
  // succeeds; the dialog keeps describing the order it was opened for until it has closed.
  const [asked, setAsked] = useState({ holdsPayment, delivered });

  const ask = (what: "cancel" | "refund") => {
    setRefund(true);
    // Stock comes back with a cancelled order; a delivered perfume only when the customer returns it
    setRestock(what === "cancel");
    setReason("");
    setAsking(what);
    setAsked({ holdsPayment, delivered });
    setOpen(true);
  };

  const confirm = async () => {
    if (!open || busy) return;
    setBusy(true);
    try {
      if (asking === "cancel") {
        const refunding = asked.holdsPayment && refund;
        await dispatch(cancelOrder({ id: order.id, refund: refunding, restock: asked.holdsPayment && restock, reason })).unwrap();
        toast({ title: refunding ? `Order cancelled and ${amount} refunded` : "Order cancelled" });
      } else {
        await dispatch(refundOrder({ id: order.id, restock: asked.delivered && restock, reason })).unwrap();
        toast({ title: `${amount} refunded` });
      }
      setOpen(false);
    } catch (refusal) {
      const reason = typeof refusal === "string" ? refusal : "Something went wrong. Please try again.";
      // Razorpay's own wording can be bare ("invalid request sent", when the customer's bank is having trouble),
      // so say what it means for the order and what can be done
      const fromRazorpay = reason.startsWith("Razorpay did not accept the refund");
      toast({
        title: reason,
        ...(fromRazorpay && {
          description: "Nothing was changed: the order is as it was. Try again in a while, or refund the payment in the Razorpay dashboard and then press Refund here to record it.",
        }),
        variant: "destructive",
      });
      setOpen(false);
      // The request may have gone through even though its answer did not arrive; show the order as it now is
      dispatch(fetchAdminOrders());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border p-5">
      <h3 className={`${heading} mb-4 flex items-center gap-2`}>
        <Undo2 size={14} /> Cancel &amp; refund
      </h3>

      <div className="space-y-3 text-sm font-body">
        {refunded && (
          <p>
            <span className="font-medium">{rupees(order.refundedAmount ?? 0)} refunded</span>
            {order.refundedAt ? ` on ${format(new Date(order.refundedAt), "dd MMM yyyy, HH:mm")}` : ""}.{" "}
            <span className="text-muted-foreground">It reaches the customer's account in 7&ndash;10 business days.</span>
          </p>
        )}
        {cancelled && !refunded && !holdsPayment && (
          <p className="text-muted-foreground">This checkout was never paid for, so there is nothing to refund.</p>
        )}
        {cancelled && holdsPayment && (
          <p>
            This order was cancelled without a refund. The customer's payment of <span className="font-medium">{amount}</span> is still with you.
          </p>
        )}
        {order.cancelReason && (
          <p className="text-muted-foreground">Reason given to the customer: &ldquo;{order.cancelReason}&rdquo;</p>
        )}
        {delivered && !refunded && !holdsPayment && (
          <p className="text-muted-foreground">No payment is recorded for this order.</p>
        )}

        {(canCancel || canRefund) && (
          <div className="flex flex-wrap gap-2">
            {canCancel && (
              <Button variant="outline" onClick={() => ask("cancel")} className={`${actionButton} text-destructive hover:text-destructive`}>
                Cancel order&hellip;
              </Button>
            )}
            {canRefund && (
              <Button variant="outline" onClick={() => ask("refund")} className={actionButton}>
                Refund {amount}&hellip;
              </Button>
            )}
          </div>
        )}
        {canCancel && (
          <p className="text-[11px] text-muted-foreground">
            {holdsPayment
              ? "You choose in the next step whether the payment is refunded and the items go back into stock."
              : "This checkout has not been paid for. Cancelling it moves no money."}
          </p>
        )}
      </div>

      <Dialog open={open} onOpenChange={(next) => { if (!next && !busy) setOpen(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl tracking-wider">
              {asking === "refund" ? "Refund" : "Cancel"} order #{shortId}
            </DialogTitle>
            <DialogDescription className="font-body">
              {asking === "refund"
                ? `${amount} goes back through Razorpay to the payment method the customer used. A refund cannot be undone.`
                : asked.holdsPayment
                  ? "The customer is emailed that the order was cancelled."
                  : "This checkout was never paid for. Cancelling it moves no money, and the customer is not emailed."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            {asking === "cancel" && asked.holdsPayment && (
              <label className="flex items-start gap-2 text-sm font-body">
                <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="mt-1" />
                <span>
                  Refund {amount} to the customer
                  <span className="block text-[11px] text-muted-foreground">
                    {refund
                      ? "The money goes back through Razorpay to the payment method they used. A refund cannot be undone."
                      : "The payment stays with you. You can refund it later from this page."}
                  </span>
                </span>
              </label>
            )}

            {((asking === "cancel" && asked.holdsPayment) || (asking === "refund" && asked.delivered)) && (
              <label className="flex items-start gap-2 text-sm font-body">
                <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="mt-1" />
                <span>
                  Put the items back in stock
                  <span className="block text-[11px] text-muted-foreground">
                    {asking === "refund"
                      ? "Tick this only if the customer is sending the perfume back."
                      : "Untick this if the parcel has already left and will not come back."}
                  </span>
                </span>
              </label>
            )}

            {(asked.holdsPayment || asking === "refund") && (
              <div className="space-y-1.5">
                <Label htmlFor="cancel-reason" className={fieldLabel}>Reason (optional)</Label>
                <Input
                  id="cancel-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={255}
                  placeholder="Shown to the customer in the email"
                  className="rounded-lg"
                />
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy} className={actionButton}>
                {asking === "refund" ? "Close" : "Keep order"}
              </Button>
              <Button variant="destructive" onClick={confirm} disabled={busy} className={actionButton}>
                {busy
                  ? "Working…"
                  : asking === "refund"
                    ? `Refund ${amount}`
                    : asked.holdsPayment && refund
                      ? `Cancel and refund ${amount}`
                      : "Cancel order"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OrderCancellation;
