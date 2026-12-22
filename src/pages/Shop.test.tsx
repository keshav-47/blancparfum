import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Shop from "@/pages/Shop";

const state = vi.hoisted(() => ({ products: { items: [] as unknown[], loading: false, error: null as string | null } }));
const dispatch = vi.hoisted(() => vi.fn());
vi.mock("@/store/hooks", () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (select: (s: unknown) => unknown) => select(state),
}));

const scent = (name: string, category: string, tagline = "", stock = 9) => ({
  id: name, slug: name.toLowerCase().replace(/ /g, "-"), name, tagline, category, price: 1299,
  image: "https://images.unsplash.com/photo-1", images: ["https://images.unsplash.com/photo-1"],
  sizes: [{ ml: 10, price: 1299, stockQuantity: stock }], isNew: true,
});
const catalogue = [
  scent("Rose Noir", "women", "A dark garden"),
  scent("Tobacco Oud", "men", "Smoke and roses"),
  scent("White Tea", "unisex", "A quiet morning", 0),
];

const Back = () => {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>browser back</button>;
};
const Address = () => {
  const { pathname, search } = useLocation();
  return <><output aria-label="address">{pathname + search}</output><Link to="/shop?category=men">For him</Link><Link to="/shop">Everything</Link><Back /></>;
};
const Fragrance = () => {
  const navigate = useNavigate();
  return <><button onClick={() => navigate(-1)}>back</button><Link to="/shop">shop</Link></>;
};
/** Each test is a visit of its own: the page remembers a search by its entry in the browser's history. */
let visits = 0;
const open = (address = "/shop") => render(
  <HelmetProvider>
    <MemoryRouter initialEntries={[{ pathname: address.split("?")[0], search: address.split("?")[1] ?? "", key: `visit-${visits++}` }]}>
      <Routes>
        <Route path="/shop" element={<Shop />} />
        <Route path="/product/:id" element={<Fragrance />} />
      </Routes>
      <Address />
    </MemoryRouter>
  </HelmetProvider>,
);
const names = () => screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const type = (words: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value: words } });

beforeEach(() => {
  dispatch.mockReset();
  state.products = { items: catalogue, loading: false, error: null };
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

describe("the shop", () => {
  it("shows every fragrance with its name, its price and the cart shortcut, and nothing else on the card", () => {
    open();

    expect(names()).toEqual(["Rose Noir", "Tobacco Oud", "White Tea"]);
    const rose = screen.getByRole("link", { name: /Rose Noir/ });
    expect(rose).toHaveAttribute("href", "/product/rose-noir");
    expect(rose.textContent).toBe("Rose Noir" + "From \u20B91,299");
    expect(screen.getByRole("button", { name: "Add Rose Noir, 10 ml, to cart" }).closest("a")).toBeNull();
  });

  it("says a fragrance is sold out in place of its price, and offers no shortcut for it", () => {
    open();

    expect(screen.getByRole("link", { name: /White Tea/ }).textContent).toBe("White TeaSold out");
    expect(screen.queryByRole("button", { name: /White Tea/ })).not.toBeInTheDocument();
  });

  it("shows whom a fragrance is for, from the address and from the row of choices", () => {
    open("/shop?category=men");
    expect(names()).toEqual(["Tobacco Oud"]);
    expect(screen.getByRole("button", { name: "Men" })).toHaveAttribute("aria-pressed", "true");

    press("Women");
    expect(names()).toEqual(["Rose Noir"]);
    expect(screen.getByLabelText("address")).toHaveTextContent("/shop?category=women");

    press("All");
    expect(names()).toHaveLength(3);
    expect(screen.getByLabelText("address")).toHaveTextContent(/^\/shop$/);
  });

  it("shows everything for a choice it does not have, such as an old link to the new arrivals", () => {
    open("/shop?category=new");

    expect(names()).toHaveLength(3);
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  });

  it("searches every fragrance by name and tagline, in a field that takes the place of the choices", () => {
    open("/shop?category=women");
    press("Search");

    expect(screen.queryByRole("button", { name: "Women" })).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveFocus();
    type("rose");
    expect(names()).toEqual(["Rose Noir", "Tobacco Oud"]);
    type("oud smoke");
    expect(names()).toEqual(["Tobacco Oud"]);
    type("men");
    expect(names()).toEqual(["Tobacco Oud"]);

    press("Close the search");
    expect(names()).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Search" })).toHaveFocus();
  });

  it("closes the search when a link leads to one part of the shop, and shows all of that part", () => {
    open();
    press("Search");
    type("noir");
    expect(names()).toEqual(["Rose Noir"]);

    fireEvent.click(screen.getByRole("link", { name: "For him" }));

    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Men" })).toHaveAttribute("aria-pressed", "true");
    expect(names()).toEqual(["Tobacco Oud"]);
  });

  it("finds the search again on the way back to it, without calling up a phone's keyboard", () => {
    open();
    press("Search");
    type("noir");
    fireEvent.click(screen.getByRole("link", { name: "For him" }));

    press("browser back");

    expect(screen.getByRole("searchbox")).toHaveValue("noir");
    expect(screen.getByRole("searchbox")).not.toHaveFocus();
    expect(names()).toEqual(["Rose Noir"]);
  });

  it("shows everything for a link to everything, in the middle of a search", () => {
    open();
    press("Search");
    type("noir");

    fireEvent.click(screen.getByRole("link", { name: "Everything" }));

    expect(names()).toHaveLength(3);
  });

  it("offers the whole collection when nothing is found", () => {
    open();
    press("Search");
    type("lemonade");
    expect(names()).toEqual([]);
    expect(screen.getByText("Nothing found.")).toBeInTheDocument();

    press("Show all fragrances");
    expect(names()).toHaveLength(3);
  });

  it("finds the same words and the same place again on the way back from a fragrance", () => {
    open();
    press("Search");
    type("rose");
    Object.defineProperty(window, "scrollY", { value: 640, configurable: true });
    // The test's address bar is the router's own; the page asks the browser's
    window.history.replaceState(null, "", "/shop");
    act(() => { window.dispatchEvent(new Event("scroll")); });

    fireEvent.click(screen.getByRole("link", { name: /Tobacco Oud/ }));
    window.history.replaceState(null, "", "/product/tobacco-oud");
    press("back");

    expect(screen.getByRole("searchbox")).toHaveValue("rose");
    expect(names()).toEqual(["Rose Noir", "Tobacco Oud"]);
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640);
  });

  it("starts afresh for someone who arrives by a link", () => {
    open();
    press("Search");
    type("rose");
    fireEvent.click(screen.getByRole("link", { name: /Tobacco Oud/ }));
    vi.mocked(window.scrollTo).mockClear();

    fireEvent.click(screen.getByRole("link", { name: "shop" }));

    expect(names()).toHaveLength(3);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("offers to try again when the fragrances could not be loaded, instead of saying there are none", () => {
    state.products = { items: [], loading: false, error: "Failed to fetch products" };
    open();
    dispatch.mockReset();

    expect(screen.getByText("The fragrances could not be loaded.")).toBeInTheDocument();
    press("Try again");
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("holds the shape of the grid while the fragrances are on their way", () => {
    state.products = { items: [], loading: true, error: null };
    const { container } = open();

    expect(container.querySelectorAll(".animate-pulse.aspect-\\[3\\/4\\]")).toHaveLength(6);
    expect(screen.queryByText("Nothing found.")).not.toBeInTheDocument();
  });

  it("fetches the pictures that are in sight at once and the rest as they come near", () => {
    state.products.items = Array.from({ length: 7 }, (_, i) => scent(`Scent ${i}`, "women"));
    open();

    const loading = within(document.body).getAllByRole("img").map((picture) => picture.getAttribute("loading"));
    expect(loading).toEqual(["eager", "eager", "eager", "eager", "lazy", "lazy", "lazy"]);
  });
});
