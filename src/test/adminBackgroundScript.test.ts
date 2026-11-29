import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { DEVICE_NOTES, RUNS_AS_APP } from "@/lib/push";

/**
 * The script that shows notifications on an admin's phone runs in the browser's
 * background, outside the app. It is run here as the browser would run it, with a
 * stand-in for the browser's side.
 */
const inPublic = (file: string) => resolve(__dirname, "../../public", file.replace(/^\//, ""));
const script = readFileSync(inPublic("/admin-sw.js"), "utf8");

interface OpenWindow { url: string; focus: () => Promise<OpenWindow>; navigate?: (url: string) => Promise<OpenWindow> }
type Listener = (event: Record<string, unknown>) => void;

/** `notes` is what the admin pages left for the script: undefined for a browser that keeps none. */
const browser = (open: OpenWindow[] = [], notes?: Record<string, Record<string, unknown>>) => {
  const listeners: Record<string, Listener> = {};
  const showNotification = vi.fn().mockResolvedValue(undefined);
  const openWindow = vi.fn().mockResolvedValue(undefined);
  const self = {
    addEventListener: (type: string, listener: Listener) => { listeners[type] = listener; },
    skipWaiting: vi.fn(),
    registration: { showNotification },
    clients: { claim: vi.fn(), matchAll: vi.fn().mockResolvedValue(open), openWindow },
    ...(notes ? { caches: { open: async (name: string) => ({ match: async (key: string) => notes[name]?.[key] }) } } : {}),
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
    expect(shown.badge).toBe("/admin-badge-96.png");
  });

  // Installed as an app, the panel's notifications carry the app's icon; the picture would be the mark twice
  it("has no picture of its own on a device that runs the admin panel as an installed app", async () => {
    const order = { title: "New order #1A2B3C4D · ₹2,598", body: "Asha Rao: Oud Noir 50 ml.", url: "/admin/orders", tag: "order-1" };

    const asAnApp = await browser([], { [DEVICE_NOTES]: { [RUNS_AS_APP]: { status: 200 } } }).push(order);
    expect(asAnApp.icon).toBe("/admin-clear.png");
    expect(asAnApp.title).toBe(order.title);
    expect(asAnApp.badge).toBe("/admin-badge-96.png");

    const inATab = await browser([], { [DEVICE_NOTES]: {} }).push(order);
    expect(inATab.icon).toBe("/admin-icon-192.png");
    const someOtherNote = await browser([], { "another-cache": { [RUNS_AS_APP]: { status: 200 } } }).push(order);
    expect(someOtherNote.icon).toBe("/admin-icon-192.png");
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

describe("the pictures a phone shows with it", () => {
  /** The data of a PNG's chunks of one kind. A PNG is 8 bytes of signature, then chunks: length, name, data, checksum. */
  const chunks = (png: Buffer, kind: string) => {
    const found: Buffer[] = [];
    for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
      if (png.toString("ascii", at + 4, at + 8) === kind) found.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    }
    return found;
  };

  // Android draws only the shape of this picture, in one colour. A picture that fills its
  // square, like the app icon, shows as a plain white square next to the clock.
  it("has a mark for the status bar that is a shape on a transparent background", () => {
    const png = readFileSync(inPublic("/admin-badge-96.png"));
    const header = chunks(png, "IHDR")[0];

    expect([header.readUInt32BE(0), header.readUInt32BE(4)]).toEqual([96, 96]);
    expect([header[8], header[9]], "8 bits each of red, green, blue and transparency").toEqual([8, 6]);

    // Each row starts with one byte naming how it is packed; the very first pixel is stored as it is whichever way
    const pixels = inflateSync(Buffer.concat(chunks(png, "IDAT")));
    expect(pixels).toHaveLength(96 * (1 + 96 * 4));
    expect(pixels[4], "the corner is empty").toBe(0);
  });

  // A notice that names no picture gets a letter in a circle drawn by the phone, so "no picture" is an empty one
  it("has an empty picture for notifications of the installed app", () => {
    const png = readFileSync(inPublic("/admin-clear.png"));
    const header = chunks(png, "IHDR")[0];

    expect([header[8], header[9]]).toEqual([8, 6]);
    expect(inflateSync(Buffer.concat(chunks(png, "IDAT")))[4], "the corner is empty").toBe(0);
    expect(png.length, "and so is everything else: a picture of nothing packs into next to nothing").toBeLessThan(1024);
  });

  it("lets the admin panel be installed as an app of its own, with pictures that exist", () => {
    const manifest = JSON.parse(readFileSync(inPublic("/admin.webmanifest"), "utf8"));
    const sizesFor = (purpose: string) =>
      manifest.icons.filter((icon: { purpose: string }) => icon.purpose === purpose).map((icon: { sizes: string }) => icon.sizes);

    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url.startsWith(manifest.scope)).toBe(true);
    // What Chrome asks for before it offers to install: a 192 and a 512 pixel icon
    expect(sizesFor("any")).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(sizesFor("maskable")).toContain("512x512");
    expect(sizesFor("monochrome")).toEqual(["96x96"]);
    for (const icon of manifest.icons) expect(existsSync(inPublic(icon.src)), icon.src).toBe(true);
  });
});
