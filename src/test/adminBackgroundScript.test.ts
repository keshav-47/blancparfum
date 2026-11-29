import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

/**
 * The script that shows notifications on an admin's phone runs in the browser's
 * background, outside the app. It is run here as the browser would run it, with a
 * stand-in for the browser's side.
 */
const script = readFileSync(resolve(__dirname, "../../public/admin-sw.js"), "utf8");

interface OpenWindow { url: string; focus: () => Promise<OpenWindow>; navigate?: (url: string) => Promise<OpenWindow> }
type Listener = (event: Record<string, unknown>) => void;

const browser = (open: OpenWindow[] = []) => {
  const listeners: Record<string, Listener> = {};
  const showNotification = vi.fn().mockResolvedValue(undefined);
  const openWindow = vi.fn().mockResolvedValue(undefined);
  const self = {
    addEventListener: (type: string, listener: Listener) => { listeners[type] = listener; },
    skipWaiting: vi.fn(),
    registration: { showNotification },
    clients: { claim: vi.fn(), matchAll: vi.fn().mockResolvedValue(open), openWindow },
  };
  new Function("self", script)(self);

  /** A call from the store arrives; `sent` is what it carries, as the browser hands it over once opened. */
  const push = async (sent?: unknown, readable = true) => {
    let shown: Promise<unknown> = Promise.resolve();
    listeners.push({
      data: sent === undefined ? null : { json: () => { if (!readable) throw new SyntaxError("not JSON"); return sent; } },
      waitUntil: (work: Promise<unknown>) => { shown = work; },
    });
    await shown;
    return { title: showNotification.mock.calls.at(-1)?.[0] as string, ...showNotification.mock.calls.at(-1)?.[1] };
  };

  /** The admin taps a notification that leads to `url`. */
  const tap = async (url: unknown) => {
    let done: Promise<unknown> = Promise.resolve();
    const close = vi.fn();
    listeners.notificationclick({ notification: { close, data: { url } }, waitUntil: (work: Promise<unknown>) => { done = work; } });
    await done;
    expect(close).toHaveBeenCalled();
  };

  return { push, tap, openWindow, showNotification };
};

describe("the notification an admin's phone shows", () => {
  it("says what the store sent, and remembers where a tap should lead", async () => {
    const shown = await browser().push({
      title: "New order #1A2B3C4D · ₹2,598",
      body: "Asha Rao: Oud Noir 50 ml.",
      url: "/admin/orders?order=1a2b3c4d-0000",
      tag: "order-1a2b3c4d-0000",
    });

    expect(shown.title).toBe("New order #1A2B3C4D · ₹2,598");
    expect(shown.body).toBe("Asha Rao: Oud Noir 50 ml.");
    expect(shown.data).toEqual({ url: "/admin/orders?order=1a2b3c4d-0000" });
    expect(shown.tag).toBe("order-1a2b3c4d-0000");
    expect(shown.renotify).toBe(true);
    expect(shown.icon).toBe("/admin-icon-192.png");
  });

  it("still shows something when a call comes without words, or with words that cannot be read", async () => {
    const general = "Something new needs your attention. Tap to open the admin panel.";

    expect(await browser().push()).toMatchObject({ title: "BLANC PARFUM", body: general, data: { url: "/admin" } });
    expect(await browser().push("{not json", false)).toMatchObject({ title: "BLANC PARFUM", body: general });
    expect(await browser().push({ body: "no title" })).toMatchObject({ title: "BLANC PARFUM", body: general });
    expect(await browser().push(42)).toMatchObject({ title: "BLANC PARFUM" });
  });

  it("never leads out of the admin panel, whatever a notice says", async () => {
    for (const elsewhere of ["https://evil.example.test/admin", "//evil.example.test", "/administrator", "/cart", 7, null]) {
      const shown = await browser().push({ title: "A notice", body: "", url: elsewhere, tag: "x" });
      expect(shown.data, String(elsewhere)).toEqual({ url: "/admin" });
    }
    for (const inside of ["/admin", "/admin/reviews", "/admin/whatsapp?phone=919876543210"]) {
      const shown = await browser().push({ title: "A notice", url: inside });
      expect(shown.data).toEqual({ url: inside });
    }
  });
});

describe("a tap on the notification", () => {
  it("opens the page the notice is about when the admin panel is not open", async () => {
    const storefront: OpenWindow = { url: "https://blancparfum.in/collections", focus: vi.fn() };
    const { tap, openWindow } = browser([storefront]);

    await tap("/admin/orders?order=1a2b3c4d-0000");

    expect(openWindow).toHaveBeenCalledWith("/admin/orders?order=1a2b3c4d-0000");
    expect(storefront.focus).not.toHaveBeenCalled();
  });

  it("brings an admin panel that is already open forward and shows that page there", async () => {
    const panel: OpenWindow = { url: "https://blancparfum.in/admin/products", focus: vi.fn(), navigate: vi.fn() };
    vi.mocked(panel.focus).mockResolvedValue(panel);
    vi.mocked(panel.navigate!).mockResolvedValue(panel);
    const { tap, openWindow } = browser([panel]);

    await tap("/admin/reviews");

    expect(panel.focus).toHaveBeenCalled();
    expect(panel.navigate).toHaveBeenCalledWith("/admin/reviews");
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("opens the admin panel itself when the notice's link is not one of its pages", async () => {
    const { tap, openWindow } = browser();

    await tap("https://evil.example.test/");

    expect(openWindow).toHaveBeenCalledWith("/admin");
  });
});
