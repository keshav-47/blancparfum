import { act, fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FROM_THE_SHOP } from "@/lib/fragrance";
import ProductDetail from "@/pages/ProductDetail";

const get = vi.hoisted(() => vi.fn());
const addToCart = vi.hoisted(() => vi.fn());
const fetchProductReviews = vi.hoisted(() => vi.fn());
vi.mock("@/api/apiClient", () => ({ default: { get } }));
vi.mock("@/hooks/use-add-to-cart", () => ({ useAddToCart: () => addToCart }));
vi.mock("@/api/reviewApi", () => ({ fetchProductReviews, fetchMyReviews: vi.fn() }));
vi.mock("@/store/hooks", () => ({ useAppSelector: (select: (s: unknown) => unknown) => select({ auth: { isAuthenticated: false } }) }));

const rose = {
  id: "rose", slug: "rose-noir", name: "Rose Noir", tagline: "A dark garden", price: 1299, category: "women",
  images: ["https://images.unsplash.com/photo-1"],
  sizes: [{ ml: 10, price: 1299, stockQuantity: 40 }, { ml: 30, price: 2499, stockQuantity: 3 }, { ml: 50, price: 3999, stockQuantity: 0 }],
  description: "Roses after dark.",
  notes: { top: ["Pink Pepper"], heart: ["Rose", "Iris"], base: ["Oud"] },
  isNew: true, isFeatured: true,
};

const Address = () => {
  const { pathname, search } = useLocation();
  return <output aria-label="address">{pathname + search}</output>;
};
const open = async (fragrance: unknown = rose, state?: unknown) => {
  get.mockResolvedValue({ data: fragrance });
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={["/shop?category=women", { pathname: "/product/rose-noir", state }]} initialIndex={1}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="*" element={null} />
        </Routes>
        <Address />
      </MemoryRouter>
    </HelmetProvider>,
  );
  await screen.findByRole("heading", { level: 1 });
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  get.mockReset();
  addToCart.mockReset().mockResolvedValue(true);
  fetchProductReviews.mockReset().mockResolvedValue({ average: 0, count: 0, reviews: [] });
});

describe("a fragrance's page", () => {
  it("adds the chosen size, at the price the button shows", async () => {
    await open();
    expect(button("10 ml")).toHaveAttribute("aria-pressed", "true");
    expect(button(/Add to cart/)).toHaveTextContent("Add to cart — \u20B91,299");

    fireEvent.click(button("30 ml"));
    expect(button(/Add to cart/)).toHaveTextContent("Add to cart — \u20B92,499");
    await act(async () => { fireEvent.click(button(/Add to cart/)); });

    expect(addToCart).toHaveBeenCalledWith(rose, rose.sizes[1]);
  });

  it("says when only a few are left, and lets a sold-out size not be chosen", async () => {
    await open();
    expect(screen.queryByText(/left in stock/)).not.toBeInTheDocument();

    fireEvent.click(button("30 ml"));
    expect(screen.getByText("Only 3 left in stock")).toBeInTheDocument();
    expect(button("50 ml")).toBeDisabled();
  });

  it("opens on a size that can be bought", async () => {
    await open({ ...rose, sizes: [{ ...rose.sizes[0], stockQuantity: 0 }, rose.sizes[1]] });

    expect(button("30 ml")).toHaveAttribute("aria-pressed", "true");
    expect(button(/Add to cart/)).toBeEnabled();
  });

  it("says so when every size is sold out", async () => {
    await open({ ...rose, sizes: rose.sizes.map((size) => ({ ...size, stockQuantity: 0 })) });

    expect(button("Sold out")).toBeDisabled();
  });

  it("keeps the notes, the ingredients and the delivery terms in lines that open on a tap", async () => {
    await open();

    const lines = [...document.querySelectorAll("details")];
    expect(lines.map((line) => line.querySelector("summary")?.textContent)).toEqual(["Notes", "Ingredients", "Delivery and returns"]);
    expect(lines.every((line) => !line.open)).toBe(true);
    expect(lines[0].querySelector("p")).toHaveTextContent("Pink Pepper, Rose, Iris, Oud");
    expect(screen.getByText("Roses after dark.")).toBeInTheDocument();
  });

  it("has no line for the notes of a fragrance without any", async () => {
    await open({ ...rose, notes: { top: [], heart: [], base: [] } });

    expect(screen.queryByText("Notes")).not.toBeInTheDocument();
  });

  it("shows the customers' stars once there are some, leading to the reviews", async () => {
    fetchProductReviews.mockResolvedValue({ average: 4.5, count: 1, reviews: [{ rating: 5, body: "Lovely", reviewerName: "Asha R.", writtenAt: "2026-12-01T00:00:00Z" }] });
    await open();

    expect(await screen.findByRole("link", { name: /4\.5/ })).toHaveAttribute("href", "#reviews");
    expect(screen.getByRole("heading", { name: "Reviews" })).toBeInTheDocument();
  });

  it("offers the other pictures only when there are any", async () => {
    await open({ ...rose, images: ["https://images.unsplash.com/photo-1", "https://images.unsplash.com/photo-2"] });

    fireEvent.click(button("Picture 2 of 2"));

    expect(screen.getByRole("img", { name: "Rose Noir" })).toHaveAttribute("src", expect.stringContaining("photo-2"));
  });

  it("goes back to the list as it was left, for someone who came from it", async () => {
    await open(rose, FROM_THE_SHOP);

    fireEvent.click(screen.getByRole("link", { name: "Back to shop" }));

    expect(screen.getByLabelText("address")).toHaveTextContent("/shop?category=women");
  });

  it("still does after a look at the reviews", async () => {
    const goTo = vi.fn();
    Element.prototype.scrollIntoView = goTo;
    fetchProductReviews.mockResolvedValue({ average: 4.5, count: 1, reviews: [{ rating: 5, body: "Lovely", reviewerName: "Asha R.", writtenAt: "2026-12-01T00:00:00Z" }] });
    await open(rose, FROM_THE_SHOP);

    // Not followed as a link: that would put a step in the history between here and the shop
    expect(fireEvent.click(await screen.findByRole("link", { name: /4\.5/ }))).toBe(false);
    expect(goTo.mock.contexts[0]).toBe(document.getElementById("reviews"));
    fireEvent.click(screen.getByRole("link", { name: "Back to shop" }));

    expect(screen.getByLabelText("address")).toHaveTextContent("/shop?category=women");
  });

  it("adds one bottle for a double tap, and another for a tap after that", async () => {
    await open();
    vi.useFakeTimers();
    try {
      await act(async () => { fireEvent.click(button(/Add to cart/)); });
      await act(async () => { fireEvent.click(button(/Add to cart/)); });
      expect(addToCart).toHaveBeenCalledTimes(1);

      act(() => { vi.advanceTimersByTime(700); });
      await act(async () => { fireEvent.click(button(/Add to cart/)); });
      expect(addToCart).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("goes to the whole shop for someone who came from elsewhere", async () => {
    await open();

    fireEvent.click(screen.getByRole("link", { name: "Back to shop" }));

    expect(screen.getByLabelText("address")).toHaveTextContent(/^\/shop$/);
  });

  it("leads back to the shop from an address that is no fragrance", async () => {
    get.mockRejectedValue({ response: { status: 404 } });
    render(<HelmetProvider><MemoryRouter initialEntries={["/product/nothing"]}><Routes><Route path="/product/:id" element={<ProductDetail />} /></Routes></MemoryRouter></HelmetProvider>);

    expect(await screen.findByText("Fragrance not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to shop" })).toHaveAttribute("href", "/shop");
  });

  it("offers to try again when the connection failed, instead of saying there is no such fragrance", async () => {
    get.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue({ data: rose });
    render(<HelmetProvider><MemoryRouter initialEntries={["/product/rose-noir"]}><Routes><Route path="/product/:id" element={<ProductDetail />} /></Routes></MemoryRouter></HelmetProvider>);

    expect(await screen.findByText("This fragrance could not be loaded.")).toBeInTheDocument();
    expect(screen.queryByText("Fragrance not found")).not.toBeInTheDocument();
    fireEvent.click(button("Try again"));

    expect(await screen.findByRole("heading", { level: 1, name: "Rose Noir" })).toBeInTheDocument();
  });
});
