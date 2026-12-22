import { fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CollectionDetail from "@/pages/CollectionDetail";

const state = vi.hoisted(() => ({ products: { items: [] as unknown[], collections: [] as unknown[], productsLoaded: false, collectionsLoaded: false, loading: false, error: null as string | null } }));
const dispatch = vi.hoisted(() => vi.fn());
vi.mock("@/store/hooks", () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (select: (s: unknown) => unknown) => select(state),
}));

const oud = {
  id: "oud", slug: "white-oud", name: "White Oud", tagline: "", category: "unisex", price: 1299,
  image: "https://images.unsplash.com/photo-1", images: ["https://images.unsplash.com/photo-1"],
  sizes: [{ ml: 10, price: 1299, stockQuantity: 9 }],
};
const collection = { id: "c1", slug: "signature-oud", name: "Signature Oud", description: "The finest", image: "https://images.unsplash.com/photo-2", productIds: ["oud"] };
const open = (slug = "signature-oud") => render(
  <HelmetProvider>
    <MemoryRouter initialEntries={[`/collection/${slug}`]}>
      <Routes><Route path="/collection/:slug" element={<CollectionDetail />} /></Routes>
    </MemoryRouter>
  </HelmetProvider>,
);

beforeEach(() => {
  dispatch.mockReset();
  state.products = { items: [oud], collections: [collection], productsLoaded: true, collectionsLoaded: true, loading: false, error: null };
});

describe("a collection's page", () => {
  it("shows its fragrances on the shop's own cards, with the cart shortcut", () => {
    open();

    expect(screen.getByRole("heading", { level: 1, name: "Signature Oud" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /White Oud/ })).toHaveAttribute("href", "/product/white-oud");
    expect(screen.getByRole("button", { name: "Add White Oud, 10 ml, to cart" })).toBeInTheDocument();
  });

  it("does not call a collection empty while its fragrances are still on their way", () => {
    state.products = { items: [], collections: [collection], productsLoaded: false, collectionsLoaded: true, loading: true, error: null };
    const { container } = open();

    expect(container.querySelector(".animate-pulse")).not.toBeNull();
    expect(screen.queryByText(/No products/)).not.toBeInTheDocument();
  });

  it.each([
    ["the fragrances", { items: [], collections: [collection], productsLoaded: false, collectionsLoaded: true }],
    ["the collections", { items: [oud], collections: [], productsLoaded: true, collectionsLoaded: false }],
  ])("offers to try again when %s could not be loaded", (_, loaded) => {
    state.products = { ...loaded, loading: false, error: "Failed" };
    open();
    dispatch.mockReset();

    expect(screen.getByText("This collection could not be loaded.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("says when there is no such collection", () => {
    open("nothing");

    expect(screen.getByText("Collection not found")).toBeInTheDocument();
  });

  it("says so too when the shop has no collections left", () => {
    state.products = { ...state.products, collections: [] };
    open();

    expect(screen.getByText("Collection not found")).toBeInTheDocument();
  });
});
