// Runs in the background of an admin's browser, for one purpose: to show a notification
// when the store's server wakes this device. The wake-up call carries no text (nothing a
// customer wrote passes through the browser maker's notification service), so the
// wording lives here.

const INBOX = "/admin/whatsapp";
const A_TEST_IS_COMING_FOR_MS = 60000;

// Set by the admin page a moment before it asks the server for a test notification
let testAskedAt = 0;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "a-test-is-coming") testAskedAt = Date.now();
});

self.addEventListener("push", (event) => {
  const isTheTest = Date.now() - testAskedAt < A_TEST_IS_COMING_FOR_MS;
  testAskedAt = 0;
  event.waitUntil(
    self.registration.showNotification("BLANC PARFUM", {
      body: isTheTest
        ? "This is the test. Notifications work on this device."
        : "A customer wrote on WhatsApp. Tap to read and answer.",
      icon: "/admin-icon-192.png",
      badge: "/admin-icon-192.png",
      // One notification that rings again, not a pile of them
      tag: "whatsapp-inbox",
      renotify: true,
      data: { url: INBOX },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || INBOX;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const admin = windows.find((open) => new URL(open.url).pathname.startsWith("/admin"));
      if (!admin) return self.clients.openWindow(url);
      // A window that is already open is brought forward and shown the inbox
      return admin.focus().then((focused) => (focused.navigate ? focused.navigate(url).catch(() => focused) : focused));
    }),
  );
});
