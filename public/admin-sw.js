// Runs in the background of an admin's browser, for one purpose: to show a notification
// when the store has something to tell (a new order, a review to approve, a customer
// writing on WhatsApp). What it says arrives with the call, sealed by the store's server
// for this device alone: the browser maker's notification service in between carries it
// without being able to read it.

const ADMIN_PANEL = "/admin";
const ICON = "/admin-icon-192.png";
// The small mark in the phone's status bar. Android draws only the shape of this picture,
// in one colour: a picture without a transparent background comes out as a plain square.
const STATUS_BAR_MARK = "/admin-badge-96.png";

// A call that comes without words, or with words that cannot be read, still shows
// something: a browser takes the permission away from a site whose calls show nothing.
const SOMETHING_NEW = {
  title: "BLANC PARFUM",
  body: "Something new needs your attention. Tap to open the admin panel.",
  url: ADMIN_PANEL,
  tag: "store",
};

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// A tap only ever leads into the admin panel, whatever a notice says
const inTheAdminPanel = (url) => (typeof url === "string" && /^\/admin([/?#]|$)/.test(url) ? url : ADMIN_PANEL);

const noticeIn = (event) => {
  try {
    const sent = event.data ? event.data.json() : null;
    if (sent && typeof sent.title === "string" && sent.title) {
      return {
        title: sent.title,
        body: typeof sent.body === "string" ? sent.body : "",
        url: inTheAdminPanel(sent.url),
        tag: typeof sent.tag === "string" && sent.tag ? sent.tag : SOMETHING_NEW.tag,
      };
    }
  } catch (notTheStoresWords) {
    // shown as something new, below
  }
  return SOMETHING_NEW;
};

self.addEventListener("push", (event) => {
  const notice = noticeIn(event);
  event.waitUntil(
    self.registration.showNotification(notice.title, {
      body: notice.body,
      icon: ICON,
      badge: STATUS_BAR_MARK,
      // A later notice about the same thing takes the earlier one's place and rings again,
      // so three lines from one customer are one notification, not a pile of them
      tag: notice.tag,
      renotify: true,
      data: { url: notice.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = inTheAdminPanel(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const admin = windows.find((open) => new URL(open.url).pathname.startsWith(ADMIN_PANEL));
      if (!admin) return self.clients.openWindow(url);
      // A window that is already open is brought forward and shown the page the notice is about
      return admin.focus().then((focused) => (focused.navigate ? focused.navigate(url).catch(() => focused) : focused));
    }),
  );
});
