import { useEffect, useState } from "react";
import { BellRing, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchPushState,
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
  serverMessage,
} from "@/api/pushApi";
import {
  deviceSubscription,
  NotificationsBlocked,
  pushSupport,
  refreshBackgroundScript,
  subscribeDevice,
  unsubscribeDevice,
} from "@/lib/push";
import { useToast } from "@/hooks/use-toast";

const hint = "text-[12px] text-muted-foreground font-body leading-relaxed";
const action = "h-9 rounded-full px-4 text-[11px] uppercase tracking-[0.13em] font-body font-medium";

/** Everything the store sends a notification about, as the card says it. */
const WHAT_FOR = "new orders, bespoke requests, reviews, delivery problems and WhatsApp messages";

/**
 * Lets an admin be notified on the device in hand when something in the store needs
 * them: an order, a bespoke request, a review, a parcel in trouble, a customer writing
 * on WhatsApp. Each phone or computer is switched on by itself, because each has its
 * own address at its browser maker's notification service.
 */
const PhoneNotifications = () => {
  const { toast } = useToast();
  const support = pushSupport();

  // undefined while asking the server
  const [publicKey, setPublicKey] = useState<string | null | undefined>(undefined);
  const [on, setOn] = useState(false);
  const [blocked, setBlocked] = useState(
    support === "ready" && typeof Notification !== "undefined" && Notification.permission === "denied");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    refreshBackgroundScript().catch(() => { /* the browser looks again by itself within a day */ });
    fetchPushState()
      .then(async (state) => {
        if (cancelled) return;
        setPublicKey(state.available ? state.publicKey : null);
        if (!state.available) return;
        // A device that was switched on before is told to the server again: the browser may
        // have given it a new address since, and the server may have forgotten the old one
        const subscription = await deviceSubscription().catch(() => null);
        if (cancelled || !subscription) return;
        setOn(true);
        savePushSubscription(subscription.toJSON()).catch(() => { /* the next visit tries again */ });
      })
      .catch(() => { if (!cancelled) setPublicKey(null); });
    return () => { cancelled = true; };
  }, []);

  const turnOn = async () => {
    if (!publicKey) return;
    setBusy(true);
    try {
      await savePushSubscription(await subscribeDevice(publicKey));
      setOn(true);
      setBlocked(false);
      toast({ title: "Notifications are on for this device", description: "Send a test to see one arrive." });
    } catch (error) {
      if (error instanceof NotificationsBlocked) {
        setBlocked(true);
      } else {
        toast({ title: serverMessage(error) ?? "Notifications could not be switched on. Please try again.", variant: "destructive" });
      }
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const endpoint = await unsubscribeDevice();
      if (endpoint) await removePushSubscription(endpoint);
      setOn(false);
      toast({ title: "Notifications are off for this device" });
    } catch {
      toast({ title: "Could not switch notifications off. Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const reached = await sendTestPush();
      toast(reached > 0
        ? { title: "A test notification is on its way", description: `Sent to ${reached} of your devices. It should appear within a few seconds.` }
        : { title: "The test did not get through", description: "Switch notifications off and on again on this device.", variant: "destructive" });
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The test could not be sent. Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (publicKey === undefined) return null;

  let words: string;
  if (publicKey === null) {
    words = "Notifications on phones are not set up on the server yet.";
  } else if (support === "needs-home-screen") {
    words = "On an iPhone or iPad, notifications need the admin panel on the Home Screen: tap Share, then Add to Home Screen, "
      + "open BLANC Admin from there, sign in, and switch notifications on here.";
  } else if (support === "unsupported") {
    words = "This browser cannot show notifications. Use Chrome on Android, Safari on an iPhone, or Chrome, Edge or Firefox on a computer.";
  } else if (blocked) {
    words = "Notifications are blocked for this site in the browser's settings. Allow them there, then come back and switch them on.";
  } else if (on) {
    words = `This device gets a notification for ${WHAT_FOR}.`;
  } else {
    words = `Get a notification on this device for ${WHAT_FOR}. Switch it on once on each phone you use.`;
  }
  const canSwitch = publicKey !== null && support === "ready" && !blocked;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className={`${hint} flex min-w-0 items-start gap-2.5`}>
        {on
          ? <BellRing size={15} strokeWidth={1.5} className="mt-0.5 flex-shrink-0 text-foreground" aria-hidden />
          : <BellOff size={15} strokeWidth={1.5} className="mt-0.5 flex-shrink-0" aria-hidden />}
        <span>{words}</span>
      </p>
      {canSwitch && (
        <div className="flex flex-shrink-0 gap-2">
          {on ? (
            <>
              <Button variant="outline" onClick={test} disabled={busy} className={action}>Send a test</Button>
              <Button variant="ghost" onClick={turnOff} disabled={busy} className={action}>Turn off</Button>
            </>
          ) : (
            <Button onClick={turnOn} disabled={busy} className={action}>{busy ? "Switching on…" : "Turn on notifications"}</Button>
          )}
        </div>
      )}
    </div>
  );
};

export default PhoneNotifications;
