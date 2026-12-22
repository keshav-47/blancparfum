import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The script in index.html that loads the page again when a file of the app has been replaced by a new version. */
const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
const script = html.match(/<script data-bp-recover>([\s\S]*?)<\/script>/)?.[1] ?? "";

const reload = vi.fn();
let hears: Record<string, (event: unknown) => void>;
const fails = (file: string) => hears.error({ target: { src: file } });

beforeEach(() => {
  vi.useFakeTimers();
  reload.mockReset();
  sessionStorage.clear();
  hears = {};
  new Function("addEventListener", "location", "sessionStorage", script)(
    (name: string, listener: (event: unknown) => void) => { hears[name] = listener; },
    { origin: "https://blancparfum.in", reload },
    sessionStorage,
  );
});
afterEach(() => vi.useRealTimers());

describe("a visitor whose files were replaced by a new version", () => {
  it("gets the page again when a page of the app cannot be loaded", () => {
    hears["vite:preloadError"]({});
    vi.advanceTimersByTime(0);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("gets it again when the app's own script is gone, but not for somebody else's script or a picture", () => {
    fails("https://checkout.razorpay.com/v1/checkout.js");
    hears.error({ target: window });
    vi.advanceTimersByTime(10_000);
    expect(reload).not.toHaveBeenCalled();

    fails("https://blancparfum.in/assets/index-old.js");
    vi.advanceTimersByTime(0);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not go on for ever: three times in a minute, each a little later", () => {
    for (let i = 0; i < 6; i++) {
      hears["vite:preloadError"]({});
      vi.advanceTimersByTime(4000);
    }
    expect(reload).toHaveBeenCalledTimes(3);

    vi.advanceTimersByTime(60_000);
    hears["vite:preloadError"]({});
    vi.advanceTimersByTime(0);
    expect(reload).toHaveBeenCalledTimes(4);
  });
});
