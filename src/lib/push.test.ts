import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEVICE_NOTES,
  keyAsBytes,
  pushSupport,
  refreshBackgroundScript,
  rememberHowThisDeviceRuns,
  RUNS_AS_APP,
  runsAsApp,
} from "@/lib/push";

afterEach(() => vi.unstubAllGlobals());

const browser = (userAgent: string, withPush: boolean, platform = "", touchPoints = 0) => {
  vi.stubGlobal("navigator", {
    userAgent,
    platform,
    maxTouchPoints: touchPoints,
    ...(withPush ? { serviceWorker: {} } : {}),
  });
  if (withPush) {
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", class {});
  } else {
    // The test browser has neither; an earlier case may have put them there
    Reflect.deleteProperty(window, "PushManager");
    Reflect.deleteProperty(window, "Notification");
  }
};

describe("whether this browser can be notified", () => {
  it("can, when it has the three things notifications need", () => {
    browser("Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile", true);

    expect(pushSupport()).toBe("ready");
  });

  it("needs the Home Screen step on an iPhone or iPad in Safari, which hides them until then", () => {
    browser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1", false);
    expect(pushSupport()).toBe("needs-home-screen");

    // An iPad says it is a Mac; its touch screen gives it away
    browser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", false, "MacIntel", 5);
    expect(pushSupport()).toBe("needs-home-screen");
  });

  it("cannot, in a browser without them that is not Apple's", () => {
    browser("Mozilla/5.0 (Windows NT 10.0) SomeOldBrowser/1.0", false, "Win32", 0);

    expect(pushSupport()).toBe("unsupported");
  });
});

describe("keeping the background script current", () => {
  const withRegistration = (registered: unknown) => {
    const getRegistration = vi.fn().mockResolvedValue(registered);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile", serviceWorker: { getRegistration } });
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", class {});
    return getRegistration;
  };

  it("has the browser look for a newer one on a device that has the admin panel's script", async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const getRegistration = withRegistration({ update });

    await refreshBackgroundScript();

    expect(getRegistration).toHaveBeenCalledWith("/admin");
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("does nothing on a device that never switched notifications on, or cannot have them", async () => {
    withRegistration(undefined);
    await expect(refreshBackgroundScript()).resolves.toBeUndefined();

    browser("Mozilla/5.0 (Windows NT 10.0) SomeOldBrowser/1.0", false, "Win32", 0);
    await expect(refreshBackgroundScript()).resolves.toBeUndefined();
  });
});

describe("whether the admin panel runs as an installed app", () => {
  /** The browser's storage for notes, and the panel opened one way or the other. */
  const opened = (how: "as an app" | "as an iPhone Home Screen app" | "in a tab") => {
    const notes = { put: vi.fn().mockResolvedValue(undefined), delete: vi.fn().mockResolvedValue(true) };
    const open = vi.fn().mockResolvedValue(notes);
    vi.stubGlobal("caches", { open });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: how === "as an app" && query === "(display-mode: standalone)" }));
    vi.stubGlobal("navigator", { userAgent: "a phone", ...(how === "as an iPhone Home Screen app" ? { standalone: true } : {}) });
    return { notes, open };
  };

  it("is told from how the panel was opened", () => {
    opened("as an app");
    expect(runsAsApp()).toBe(true);
    opened("as an iPhone Home Screen app");
    expect(runsAsApp()).toBe(true);
    opened("in a tab");
    expect(runsAsApp()).toBe(false);
  });

  it("leaves a note for the background script when it does", async () => {
    const { notes, open } = opened("as an app");

    await rememberHowThisDeviceRuns("leave");

    expect(open).toHaveBeenCalledWith(DEVICE_NOTES);
    expect(notes.put).toHaveBeenCalledWith(RUNS_AS_APP, expect.any(Response));
    expect(notes.delete).not.toHaveBeenCalled();
  });

  it("leaves the note alone on a visit in a browser tab: the phone may still have the app", async () => {
    const { notes } = opened("in a tab");

    await rememberHowThisDeviceRuns("leave");

    expect(notes.put).not.toHaveBeenCalled();
    expect(notes.delete).not.toHaveBeenCalled();
  });

  it("forgets the note when notifications are switched on in a browser tab", async () => {
    const { notes } = opened("in a tab");

    await rememberHowThisDeviceRuns("forget");

    expect(notes.delete).toHaveBeenCalledWith(RUNS_AS_APP);
    expect(notes.put).not.toHaveBeenCalled();
  });

  it("does nothing in a browser that has nowhere to keep the note", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    Reflect.deleteProperty(window, "caches");

    await expect(rememberHowThisDeviceRuns("leave")).resolves.toBeUndefined();
  });
});

describe("the store's public key as a browser wants it", () => {
  it("turns the URL-safe text into the same bytes, with or without padding", () => {
    // 65 bytes: 4, then 1..64, written in URL-safe base64 without padding
    const bytes = Uint8Array.from([4, ...Array.from({ length: 64 }, (_, i) => i + 1)]);
    const text = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

    expect(Array.from(keyAsBytes(text))).toEqual(Array.from(bytes));
    expect(keyAsBytes(text)).toHaveLength(65);
  });

  it("reads the characters that differ from ordinary base64", () => {
    // 0xfb 0xff is "-_8" in URL-safe base64 and "+/8" in the ordinary kind
    expect(Array.from(keyAsBytes("-_8"))).toEqual([0xfb, 0xff]);
  });
});
