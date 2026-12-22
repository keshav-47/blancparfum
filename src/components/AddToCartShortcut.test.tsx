import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import type { Product } from "@/types";

const addToCart = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-add-to-cart", () => ({ useAddToCart: () => addToCart }));

const fragrance = (...stock: number[]) => ({
  id: "rose",
  name: "Rose Noir",
  sizes: stock.map((stockQuantity, i) => ({ ml: [10, 30, 50][i], price: [1299, 2499, 3999][i], stockQuantity })),
}) as unknown as Product;
const shortcut = () => screen.getByRole("button");
const showsTheTick = () => !!shortcut().querySelector(".lucide-check");

beforeEach(() => { vi.useFakeTimers(); addToCart.mockReset().mockResolvedValue(true); });
afterEach(() => vi.useRealTimers());

describe("the cart shortcut on a fragrance's card", () => {
  it("puts the smallest size in the cart with one tap, and says which one before it is tapped", async () => {
    const rose = fragrance(5, 5, 5);
    render(<AddToCartShortcut product={rose} picture="h-full" />);

    expect(shortcut()).toHaveAccessibleName("Add Rose Noir, 10 ml, to cart");
    await act(async () => { fireEvent.click(shortcut()); });

    expect(addToCart).toHaveBeenCalledTimes(1);
    expect(addToCart).toHaveBeenCalledWith(rose, rose.sizes[0]);
  });

  it("takes the next size up when the smallest is sold out", () => {
    render(<AddToCartShortcut product={fragrance(0, 5)} picture="h-full" />);

    expect(shortcut()).toHaveAccessibleName("Add Rose Noir, 30 ml, to cart");
  });

  it("is not there when nothing can be bought, or when the sizes are not known", () => {
    const { container, rerender } = render(<AddToCartShortcut product={fragrance(0, 0, 0)} picture="h-full" />);
    expect(container).toBeEmptyDOMElement();

    rerender(<AddToCartShortcut product={fragrance()} picture="h-full" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a tick for a moment, and can then be used again", async () => {
    render(<AddToCartShortcut product={fragrance(5)} picture="h-full" />);

    await act(async () => { fireEvent.click(shortcut()); });
    expect(showsTheTick()).toBe(true);

    act(() => { vi.advanceTimersByTime(1500); });
    expect(showsTheTick()).toBe(false);
    await act(async () => { fireEvent.click(shortcut()); });
    expect(addToCart).toHaveBeenCalledTimes(2);
  });

  it("shows no tick when it could not be added", async () => {
    addToCart.mockResolvedValue(false);
    render(<AddToCartShortcut product={fragrance(5)} picture="h-full" />);

    await act(async () => { fireEvent.click(shortcut()); });

    expect(showsTheTick()).toBe(false);
  });

  it("adds one for a double tap while the first is still on its way", async () => {
    let arrive = (_: boolean) => {};
    addToCart.mockReturnValue(new Promise((done) => { arrive = done; }));
    render(<AddToCartShortcut product={fragrance(5)} picture="h-full" />);

    fireEvent.click(shortcut());
    fireEvent.click(shortcut());
    await act(async () => { arrive(true); });

    expect(addToCart).toHaveBeenCalledTimes(1);
  });

  it("adds one for a double tap when the first is done at once, as it is without signing in", async () => {
    render(<AddToCartShortcut product={fragrance(5)} picture="h-full" />);

    await act(async () => { fireEvent.click(shortcut()); });
    await act(async () => { fireEvent.click(shortcut()); });

    expect(addToCart).toHaveBeenCalledTimes(1);
  });

  it("keeps clear of the floating buttons at the screen's right edge, unless the card needs its left corner", () => {
    const { rerender } = render(<AddToCartShortcut product={fragrance(5)} picture="h-full" />);
    expect(shortcut()).toHaveClass("left-1");
    expect(shortcut()).not.toHaveClass("right-1");

    rerender(<AddToCartShortcut product={fragrance(5)} picture="h-full" corner="right" />);
    expect(shortcut()).toHaveClass("right-1");
    expect(shortcut()).not.toHaveClass("left-1");
  });

  it("is always in sight and large enough for a thumb, and lets taps beside it through to the card", () => {
    render(<AddToCartShortcut product={fragrance(5)} picture="aspect-[3/4]" />);
    const classes = [...shortcut().classList];

    expect(classes).toEqual(expect.arrayContaining(["h-11", "w-11", "pointer-events-auto"]));
    expect(classes.filter((name) => /opacity|hidden|hover/.test(name))).toEqual([]);
    expect([...(shortcut().parentElement as HTMLElement).classList]).toEqual(expect.arrayContaining(["pointer-events-none", "absolute", "aspect-[3/4]"]));
  });
});
