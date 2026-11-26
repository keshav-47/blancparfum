import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order, UserProfile } from "@/types";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

// Only the HTTP client is replaced. The rest of the module stays real, because
// it holds the rule for what counts as the server ending a session.
vi.mock("@/api/apiClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/apiClient")>()),
  default: api,
}));

const priya: UserProfile = {
  id: "5b0c6f4e-2f5a-4c0e-9a57-0d2f6c1d7a11",
  name: "Priya Sharma",
  email: "priya@example.test",
  phone: "+919800000000",
  role: "USER",
  addresses: [
    {
      id: "c2a1e7d0-8a57-4a39-8f0b-6a9c5d2b3e44",
      label: "Home",
      street: "12 Lake Road",
      city: "Jaipur",
      state: "Rajasthan",
      zip: "302001",
      country: "India",
      isDefault: true,
    },
  ],
};

const lastOrder: Order = {
  id: "9f3d2c1b-7a6e-4d5c-8b4a-3e2f1d0c9b88",
  date: "2026-11-20",
  status: "shipped",
  items: [{ productId: "p-oud-noir", name: "Oud Noir", size: 50, quantity: 1, price: 2499 }],
  total: 2499,
};

const refusedByTheServer = () =>
  new AxiosError("Unauthorized", AxiosError.ERR_BAD_REQUEST, undefined, null, { status: 401 } as AxiosResponse);

const neverAnswered = () => new AxiosError("timeout of 10000ms exceeded", AxiosError.ECONNABORTED);

const rememberInBrowser = (user: UserProfile) => localStorage.setItem("auth_user", JSON.stringify(user));
const rememberedInBrowser = () => JSON.parse(localStorage.getItem("auth_user") ?? "null");

/** The slices read the browser's memory when they are first loaded, so every test loads them fresh. */
const openTheSite = async () => {
  vi.resetModules();
  const { configureStore } = await import("@reduxjs/toolkit");
  const auth = await import("@/store/slices/authSlice");
  const user = await import("@/store/slices/userSlice");
  const cart = await import("@/store/slices/cartSlice");
  const store = configureStore({
    reducer: { auth: auth.default, user: user.default, cart: cart.default },
  });
  return { store, auth, user };
};

beforeEach(() => {
  localStorage.clear();
  api.get.mockReset();
  api.post.mockReset();
});

describe("the session check when the site opens", () => {
  it("contacts no one for a browser that remembers no signed-in user", async () => {
    const { store, auth } = await openTheSite();

    await store.dispatch(auth.restoreSession());

    expect(api.get).not.toHaveBeenCalled();
    expect(store.getState().auth).toMatchObject({ isAuthenticated: false, sessionChecked: true });
  });

  it("treats a remembered user as signed in while the server has not answered yet", async () => {
    rememberInBrowser(priya);

    const { store } = await openTheSite();

    expect(store.getState().auth).toMatchObject({ isAuthenticated: true, sessionChecked: false, user: priya });
  });

  it("brings back the current profile, so no page needs to ask for it again", async () => {
    rememberInBrowser({ ...priya, addresses: [] });
    api.get.mockResolvedValue({ data: priya });
    const { store, auth } = await openTheSite();

    await store.dispatch(auth.restoreSession());

    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith("/user/profile");
    expect(store.getState().auth).toMatchObject({ isAuthenticated: true, sessionChecked: true, user: priya });
    expect(store.getState().user.profile).toEqual(priya);
    expect(rememberedInBrowser()).toEqual(priya);
  });

  it("signs the user out and forgets them when the server refuses the session", async () => {
    rememberInBrowser(priya);
    api.get.mockRejectedValue(refusedByTheServer());
    const { store, auth } = await openTheSite();

    await store.dispatch(auth.restoreSession());

    expect(store.getState().auth).toMatchObject({ isAuthenticated: false, sessionChecked: true, user: null });
    expect(rememberedInBrowser()).toBeNull();
  });

  it("keeps the user signed in and remembered when the server could not be reached", async () => {
    rememberInBrowser(priya);
    api.get.mockRejectedValue(neverAnswered());
    const { store, auth } = await openTheSite();

    await store.dispatch(auth.restoreSession());

    expect(store.getState().auth).toMatchObject({ isAuthenticated: true, sessionChecked: true, user: priya });
    expect(rememberedInBrowser()).toEqual(priya);
  });
});

describe("the profile kept for the pages", () => {
  it("is filled by signing in", async () => {
    api.post.mockResolvedValue({ data: { newUser: false, user: priya } });
    const { store, auth } = await openTheSite();

    await store.dispatch(auth.loginWithGoogle("google-id-token"));

    expect(store.getState().user.profile).toEqual(priya);
    expect(api.get).not.toHaveBeenCalled();
  });

  it("stays empty while a new customer still has to complete registration", async () => {
    api.post.mockResolvedValue({ data: { newUser: true, registrationToken: "registration-token" } });
    const { store, auth } = await openTheSite();

    await store.dispatch(auth.loginWithGoogle("google-id-token"));

    expect(store.getState().user.profile).toBeNull();
  });

  it("is dropped, with the orders, when the user signs out", async () => {
    rememberInBrowser(priya);
    api.get.mockImplementation(async (url: string) => ({ data: url === "/orders" ? [lastOrder] : priya }));
    const { store, auth, user } = await openTheSite();
    await store.dispatch(auth.restoreSession());
    await store.dispatch(user.fetchOrders());
    expect(store.getState().user).toMatchObject({ profile: priya, orders: [lastOrder] });

    store.dispatch(auth.logout());

    expect(store.getState().user).toMatchObject({ profile: null, orders: [] });
  });
});
