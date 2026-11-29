import { afterEach, describe, expect, it, vi } from "vitest";
import { keyAsBytes, pushSupport, refreshBackgroundScript } from "@/lib/push";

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
