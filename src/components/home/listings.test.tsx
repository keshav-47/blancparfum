import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AssistantHero from "@/components/home/AssistantHero";
import AssistantProductResults from "@/components/home/AssistantProductResults";
import ProductGrid from "@/components/home/ProductGrid";

/** The home page's fragrances on a laptop, and those the concierge suggests. (The phone's are in phone/phone.test.tsx.) */
const state = vi.hoisted(() => ({
  products: { items: [] as unknown[] },
  assistant: { status: "idle", lastProductIds: [] as string[] },
}));
vi.mock("@/store/hooks", () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: (select: (s: unknown) => unknown) => select(state),
}));

const scent = (n: number) => ({
  id: `p${n}`, slug: `scent-${n}`, name: `Scent ${n}`, tagline: "", price: 1299, category: "women",
  images: ["https://images.unsplash.com/photo-1"],
  sizes: [{ ml: 10, price: 1299, stockQuantity: 9 }],
});
/** Found by their label and not by their role, because the first ones start out of sight. */
const shortcuts = () => screen.getAllByLabelText(/^Add Scent \d+, 10 ml, to cart$/);

beforeEach(() => {
  state.products.items = Array.from({ length: 16 }, (_, i) => scent(i + 1));
  state.assistant.lastProductIds = [];
});

describe("the cart shortcut on the home page of a laptop", () => {
  it("is on each of the four signature scents, out of reach until the cards have landed", () => {
    render(<MemoryRouter><AssistantHero /></MemoryRouter>);

    expect(shortcuts()).toHaveLength(4);
    shortcuts().forEach((button) => {
      expect(button.closest("a")).toBeNull();
      expect(button).not.toBeVisible();
    });
  });

  it("is on each of the fifteen tiles, always in sight and beside the link", () => {
    render(<MemoryRouter><ProductGrid /></MemoryRouter>);

    expect(shortcuts()).toHaveLength(15);
    shortcuts().forEach((button) => expect(button.closest("a")).toBeNull());
    expect(screen.getByRole("link", { name: /Scent 3/ })).toHaveAttribute("href", "/product/scent-3");
  });

  it("is on what the concierge suggests", () => {
    state.assistant.lastProductIds = ["p2", "p5"];
    render(<MemoryRouter><AssistantProductResults /></MemoryRouter>);

    expect(shortcuts().map((button) => button.getAttribute("aria-label"))).toEqual(["Add Scent 2, 10 ml, to cart", "Add Scent 5, 10 ml, to cart"]);
  });
});
