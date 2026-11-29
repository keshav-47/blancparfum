/**
 * Notifications on an admin's own phone or browser. The browser subscribes at its maker's
 * notification service and hands the store an address there and a key. The store's server
 * sends what it has to tell to that address, sealed with that key, and a small background
 * script shows it as a notification.
 */

const BACKGROUND_SCRIPT = "/admin-sw.js";
const ADMIN_PAGES = "/admin";

export type PushSupport =
  /** This browser can be notified. */
  | "ready"
  /** An iPhone or iPad in Safari: notifications only work once the admin panel is on the Home Screen. */
  | "needs-home-screen"
  | "unsupported";

export class NotificationsBlocked extends Error {}

export const pushSupport = (): PushSupport => {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "ready";
  const appleTouchDevice = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return appleTouchDevice ? "needs-home-screen" : "unsupported";
};

/** The store's public key as the bytes a browser wants, from the URL-safe text the server sends. */
export const keyAsBytes = (text: string): Uint8Array => {
  const padded = (text + "=".repeat((4 - (text.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
};

const sameBytes = (one: ArrayBuffer | null | undefined, other: Uint8Array): boolean => {
  if (!one) return false;
  const bytes = new Uint8Array(one);
  return bytes.length === other.length && bytes.every((byte, i) => byte === other[i]);
};

const registration = () => navigator.serviceWorker.getRegistration(ADMIN_PAGES);

/** This device's subscription, or null when notifications are off here. */
export const deviceSubscription = async (): Promise<PushSubscription | null> => {
  if (pushSupport() !== "ready") return null;
  const registered = await registration();
  return registered ? registered.pushManager.getSubscription() : null;
};

/** A browser only subscribes through a background script that has finished starting. */
const started = (registered: ServiceWorkerRegistration): Promise<ServiceWorkerRegistration> => {
  if (registered.active) return Promise.resolve(registered);
  const starting = registered.installing ?? registered.waiting;
  if (!starting) return Promise.resolve(registered);
  return new Promise((resolve) => {
    starting.addEventListener("statechange", () => {
      if (starting.state === "activated") resolve(registered);
    });
  });
};

/**
 * Asks the person for permission and subscribes this device.
 *
 * @param publicKey the store's key, which the notification service ties the subscription to
 * @returns the subscription in the shape the server stores it
 * @throws NotificationsBlocked when the person, or the browser's settings, said no
 */
export const subscribeDevice = async (publicKey: string): Promise<PushSubscriptionJSON> => {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new NotificationsBlocked();

  const registered = await started(await navigator.serviceWorker.register(BACKGROUND_SCRIPT, { scope: ADMIN_PAGES }));
  const key = keyAsBytes(publicKey);

  let subscription = await registered.pushManager.getSubscription();
  // A subscription made for another key cannot be woken with this one
  if (subscription && !sameBytes(subscription.options.applicationServerKey, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registered.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return subscription.toJSON();
};

/** Switches notifications off on this device. Returns its address, so the server can forget it too. */
export const unsubscribeDevice = async (): Promise<string | null> => {
  const subscription = await deviceSubscription();
  if (!subscription) return null;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  return endpoint;
};

/**
 * Has the browser look for a newer background script now. Left to itself a browser looks
 * once a day at most, and until then a device would go on showing notifications the way
 * the script it already has does.
 */
export const refreshBackgroundScript = async (): Promise<void> => {
  if (pushSupport() !== "ready") return;
  const registered = await registration();
  await registered?.update();
};
