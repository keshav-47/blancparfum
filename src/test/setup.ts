import "@testing-library/jest-dom";

// Node 25 ships its own localStorage global, which does nothing unless Node is
// started with a storage file, and it hides the browser one that jsdom provides.
// Point the global at jsdom's, so code under test sees a working browser storage.
const browser = (globalThis as unknown as { jsdom: { window: Window } }).jsdom.window;
Object.defineProperty(globalThis, "localStorage", { value: browser.localStorage, configurable: true });

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
