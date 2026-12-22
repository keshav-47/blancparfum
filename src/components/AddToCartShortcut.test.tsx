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
const size = (name: string | RegExp) => screen.getByRole("button", { name });
const sizes = () => screen.queryByRole("group", { name: "Size of Rose Noir to add to cart" });
/** Opens the sizes and lets the moment pass in which a tap is taken for the end of a double tap. */
const ask = () => {
  fireEvent.click(shortcut());
  act(() => { vi.advanceTimersByTime(500); });
};
const showsTheTick = () => !!shortcut().querySelector(".lucide-check");

beforeEach(() => { vi.useFakeTimers(); addToCart.mockReset().mockResolvedValue(true); });
afterEach(() => vi.useRealTimers());

describe("the cart shortcut on a fragrance's card", () => {
  it("asks for the size, showing what each one costs, and adds nothing until one is chosen", async () => {
    const rose = fragrance(5, 5, 5);
    render(<AddToCartShortcut product={rose} picture="h-full" />);

    expect(shortcut()).toHaveAccessibleName("Choose a size of Rose Noir to add to cart");
    ask();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["10 ml\u20B91,299", "30 ml\u20B92,499", "50 ml\u20B93,999"]);
    expect(addToCart).not.toHaveBeenCalled();

    await act(async () => { fireEvent.click(size(/30 ml/)); });
    expect(addToCart).toHaveBeenCalledTimes(1);
    expect(addToCart).toHaveBeenCalledWith(rose, rose.sizes[1]);
  });

  it("ticks the chosen size, then puts the sizes away", async () => {
    render(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);
    ask();

    await act(async () => { fireEvent.click(size(/30 ml/)); });
    expect(size(/30 ml/).querySelector(".lucide-check")).not.toBeNull();
    expect(size(/10 ml/).querySelector(".lucide-check")).toBeNull();

    act(() => { vi.advanceTimersByTime(1300); });
    expect(sizes()).toBeNull();
    expect(showsTheTick()).toBe(false);
    expect(shortcut()).toHaveFocus();
  });

  it("says which size is sold out, and does not add it", () => {
    render(<AddToCartShortcut product={fragrance(0, 5)} picture="h-full" />);
    ask();

    expect(size(/10 ml/)).toHaveTextContent("10 mlSold out");
    expect(size(/10 ml/)).toBeDisabled();
    expect(size(/30 ml/)).toHaveFocus();
  });

  it("adds nothing for a double tap on the bag, whose second tap lands on a size", async () => {
    render(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);

    fireEvent.click(shortcut());
    act(() => { vi.advanceTimersByTime(150); });
    await act(async () => { fireEvent.click(size(/30 ml/)); });

    expect(addToCart).not.toHaveBeenCalled();
    expect(sizes()).toBeInTheDocument();
  });

  it("adds one bottle for a double tap on a size", async () => {
    render(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);
    ask();

    await act(async () => { fireEvent.click(size(/30 ml/)); });
    await act(async () => { fireEvent.click(size(/30 ml/)); });

    expect(addToCart).toHaveBeenCalledTimes(1);
  });

  it("adds another size as well, tapped while the first one still shows its tick", async () => {
    const rose = fragrance(5, 5);
    render(<AddToCartShortcut product={rose} picture="h-full" />);
    ask();

    await act(async () => { fireEvent.click(size(/10 ml/)); });
    act(() => { vi.advanceTimersByTime(600); });
    await act(async () => { fireEvent.click(size(/30 ml/)); });

    expect(addToCart.mock.calls.map(([, chosen]) => chosen.ml)).toEqual([10, 30]);
    expect(size(/30 ml/).querySelector(".lucide-check")).not.toBeNull();
    act(() => { vi.advanceTimersByTime(900); });
    expect(sizes()).toBeInTheDocument(); // the first tick's time is up, the second one's is not
  });

  it("listens to the new choice when the sizes are opened again before a slow answer", async () => {
    const answers: ((added: boolean) => void)[] = [];
    addToCart.mockImplementation(() => new Promise((done) => { answers.push(done); }));
    render(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);
    ask();
    fireEvent.click(size(/10 ml/));
    fireEvent.pointerDown(document.body);

    ask();
    await act(async () => { answers[0](true); });
    act(() => { vi.advanceTimersByTime(1500); });
    expect(sizes()).toBeInTheDocument();
    expect(document.querySelector(".lucide-check")).toBeNull();

    fireEvent.click(size(/30 ml/));
    await act(async () => { answers[1](true); });
    expect(size(/30 ml/).querySelector(".lucide-check")).not.toBeNull();
  });

  it("ticks the size even if the list was fetched anew in the meantime", async () => {
    let arrive = (_: boolean) => {};
    addToCart.mockReturnValue(new Promise((done) => { arrive = done; }));
    const { rerender } = render(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);
    ask();
    fireEvent.click(size(/30 ml/));

    rerender(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);
    await act(async () => { arrive(true); });

    expect(size(/30 ml/).querySelector(".lucide-check")).not.toBeNull();
  });

  it("keeps the sizes open when one could not be added, so that another can be chosen", async () => {
    addToCart.mockResolvedValue(false);
    render(<AddToCartShortcut product={fragrance(5, 5)} picture="h-full" />);
    ask();

    await act(async () => { fireEvent.click(size(/30 ml/)); });

    expect(sizes()).toBeInTheDocument();
    expect(document.querySelector(".lucide-check")).toBeNull();
  });

  it.each<[string, () => void]>([
    ["a tap elsewhere on the page", () => fireEvent.pointerDown(document.body)],
    ["a tap on the picture beside them, which does not open the fragrance", () => fireEvent.click(sizes()!.parentElement!)],
    ["the Escape key", () => fireEvent.keyDown(size(/10 ml/), { key: "Escape" })],
    ["leaving them with the Tab key", () => fireEvent.blur(size(/30 ml/), { relatedTarget: document.body })],
  ])("puts the sizes away for %s", (_, leave) => {
    const opened = vi.fn();
    render(<div><a href="/product/rose" onClick={opened}>Rose Noir</a><AddToCartShortcut product={fragrance(5, 5)} picture="h-full" /></div>);
    ask();

    leave();

    expect(sizes()).toBeNull();
    expect(addToCart).not.toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
  });

  it("adds a fragrance of a single size at once, and says which size before it is tapped", async () => {
    const rose = fragrance(5);
    render(<AddToCartShortcut product={rose} picture="h-full" />);

    expect(shortcut()).toHaveAccessibleName("Add Rose Noir, 10 ml, to cart");
    await act(async () => { fireEvent.click(shortcut()); });

    expect(addToCart).toHaveBeenCalledWith(rose, rose.sizes[0]);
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
