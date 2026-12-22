import { configureStore } from "@reduxjs/toolkit";
import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import authReducer from "@/store/slices/authSlice";
import cartReducer, { addItemToCart, removeItemFromCart, updateItemQuantity } from "@/store/slices/cartSlice";
import type { CartItem } from "@/types";

const post = vi.hoisted(() => vi.fn());
const remove = vi.hoisted(() => vi.fn());
vi.mock("@/api/apiClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/apiClient")>()),
  default: { post, delete: remove },
}));

const rose: CartItem = { productId: "rose", name: "Rose Noir", image: "", size: 10, price: 1299, quantity: 1 };

/** A shop whose visitor is signed in or not, with something in the cart already. */
const shop = (signedIn: boolean, inCart: CartItem[] = []) => {
  const auth = { ...authReducer(undefined, { type: "start" }), isAuthenticated: signedIn };
  return configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
    preloadedState: { cart: { items: inCart, loading: false }, auth },
  });
};
const quantities = (store: ReturnType<typeof shop>) => store.getState().cart.items.map((item) => [item.productId, item.size, item.quantity]);

const answered = (status: number, message?: string) =>
  new AxiosError("Refused", "ERR", undefined, undefined, { status, data: { message } } as AxiosResponse);

beforeEach(() => { post.mockReset(); remove.mockReset(); });

describe("adding to the cart when signed in", () => {
  it("asks the server to add to what is there, and shows the cart the server answers with", async () => {
    // This browser knows of none; the customer put three in from another device
    post.mockResolvedValue({ data: { items: [{ ...rose, quantity: 4 }] } });
    const store = shop(true);

    await store.dispatch(addItemToCart({ ...rose, inStock: 50 })).unwrap();

    expect(post).toHaveBeenCalledWith("/cart/items/add", { productId: "rose", sizeMl: 10, quantity: 1 });
    expect(quantities(store)).toEqual([["rose", 10, 4]]);
  });

  it("passes on why the server refused, and leaves the cart as it was", async () => {
    post.mockRejectedValue(answered(400, "Only 1 units of Rose Noir (10ml) available"));
    const store = shop(true, [rose]);

    await expect(store.dispatch(addItemToCart(rose)).unwrap()).rejects.toBe("Only 1 units of Rose Noir (10ml) available");

    expect(quantities(store)).toEqual([["rose", 10, 1]]);
  });

  it("still sets the quantity from the cart page's plus and minus", async () => {
    post.mockResolvedValue({ data: { items: [{ ...rose, quantity: 2 }] } });

    await shop(true, [{ ...rose, quantity: 3 }]).dispatch(updateItemQuantity({ productId: "rose", size: 10, quantity: 2 }));

    expect(post).toHaveBeenCalledWith("/cart/items", { productId: "rose", sizeMl: 10, quantity: 2 });
  });
});

describe("a change to a signed-in customer's cart that does not reach the server", () => {
  const changes = {
    "adding": () => addItemToCart(rose),
    "a new quantity": () => updateItemQuantity({ productId: "rose", size: 10, quantity: 3 }),
    "removing": () => removeItemFromCart({ productId: "rose", size: 10 }),
  };
  const failures: [string, unknown][] = [
    ["no connection", new AxiosError("Network Error", "ERR_NETWORK")],
    ["too many requests", answered(429)],
    ["a fragrance no longer sold", answered(404, "Product not found")],
    ["a fault of the server", answered(500)],
  ];

  // The order is made from the server's cart, so the page must not show what the server does not have
  it.each(Object.entries(changes).flatMap(([change, make]) => failures.map(([failure, error]) => ({ change, make, failure, error }))))(
    "$change fails in sight of the customer: $failure", async ({ make, error }) => {
      post.mockRejectedValue(error);
      remove.mockRejectedValue(error);
      const store = shop(true, [{ ...rose, quantity: 2 }]);

      await expect((store.dispatch(make()) as unknown as { unwrap: () => Promise<unknown> }).unwrap()).rejects.not.toBeTypeOf("string"); // no reason to pass on: the page words it

      expect(quantities(store)).toEqual([["rose", 10, 2]]);
    });

  it("is kept in this browser when the session is over: the customer goes on as a visitor, and can sign in", async () => {
    post.mockRejectedValue(answered(401));
    const store = shop(true, [rose]);

    await store.dispatch(addItemToCart(rose)).unwrap();
    expect(quantities(store)).toEqual([["rose", 10, 2]]);
    // The sign-in page and the checkout go by this
    expect(store.getState().auth.isAuthenticated).toBe(false);

    await store.dispatch(addItemToCart(rose)).unwrap();
    expect(quantities(store)).toEqual([["rose", 10, 3]]);
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe("the cart page's plus", () => {
  it.each([true, false])("stops at ten and says so (signed in: %s)", async (signedIn) => {
    const store = shop(signedIn, [{ ...rose, quantity: 10 }]);

    await expect(store.dispatch(updateItemQuantity({ productId: "rose", size: 10, quantity: 11 })).unwrap()).rejects.toMatch(/Maximum 10/);

    expect(quantities(store)).toEqual([["rose", 10, 10]]);
    expect(post).not.toHaveBeenCalled();
  });

  it("passes on that there are no more in stock", async () => {
    post.mockRejectedValue(answered(400, "Only 4 units of Rose Noir (10ml) available"));
    const store = shop(true, [{ ...rose, quantity: 4 }]);

    await expect(store.dispatch(updateItemQuantity({ productId: "rose", size: 10, quantity: 5 })).unwrap()).rejects.toMatch(/Only 4/);

    expect(quantities(store)).toEqual([["rose", 10, 4]]);
  });
});

describe("adding to the cart without signing in", () => {
  it("adds to the same size and starts a line for another one, asking the server nothing", async () => {
    const store = shop(false);

    await store.dispatch(addItemToCart({ ...rose, inStock: 50 })).unwrap();
    await store.dispatch(addItemToCart({ ...rose, inStock: 50 })).unwrap();
    await store.dispatch(addItemToCart({ ...rose, size: 30, price: 2499, inStock: 50 })).unwrap();

    expect(quantities(store)).toEqual([["rose", 10, 2], ["rose", 30, 1]]);
    // What was in stock at the time is not part of what is in the cart
    expect(store.getState().cart.items[0]).toEqual({ ...rose, quantity: 2 });
    expect(post).not.toHaveBeenCalled();
  });

  it("stops at ten of one size, which is as many as the checkout takes", async () => {
    const store = shop(false, [{ ...rose, quantity: 10 }]);

    await expect(store.dispatch(addItemToCart({ ...rose, inStock: 50 })).unwrap()).rejects.toMatch(/Maximum 10/);

    expect(quantities(store)).toEqual([["rose", 10, 10]]);
  });

  it("stops at what is in stock", async () => {
    const store = shop(false, [{ ...rose, quantity: 2 }]);

    await expect(store.dispatch(addItemToCart({ ...rose, inStock: 2 })).unwrap()).rejects.toMatch(/Only 2/);

    expect(quantities(store)).toEqual([["rose", 10, 2]]);
  });
});
