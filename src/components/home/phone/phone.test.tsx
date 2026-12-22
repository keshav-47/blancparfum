import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CollectionsRail from "@/components/home/phone/CollectionsRail";
import ConciergePhone from "@/components/home/phone/ConciergePhone";
import FragranceRail from "@/components/home/phone/FragranceRail";
import HeroSwipe from "@/components/home/phone/HeroSwipe";
import SnapRail from "@/components/home/phone/SnapRail";
import { CONCIERGE_EXAMPLES } from "@/components/home/conciergeExamples";
import { heroSlides } from "@/components/home/heroSlides";
import { useIsMobile } from "@/hooks/use-mobile";

/** What the home page reads from the store: the catalogue, and whether the concierge is thinking. */
const state = vi.hoisted(() => ({
  products: { items: [] as unknown[], collections: [] as unknown[] },
  assistant: { status: "idle" },
}));
const dispatch = vi.hoisted(() => vi.fn());
vi.mock("@/store/hooks", () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (select: (s: unknown) => unknown) => select(state),
}));
vi.mock("@/store/slices/assistantSlice", () => ({
  submitMessage: (question: string) => ({ type: "asked the concierge", payload: question }),
}));

const PICTURE = "https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&q=80";
const product = (n: number, image: string | null = PICTURE) => ({
  id: `p${n}`,
  slug: `scent-${n}`,
  name: `Scent ${n}`,
  price: 1000 + n,
  images: image ? [image] : [],
  image,
  sizes: [{ ml: 10, price: 1000 + n, stockQuantity: 20 }, { ml: 30, price: 2000 + n, stockQuantity: 20 }],
});
const collection = (n: number) => ({
  id: `c${n}`,
  slug: `collection-${n}`,
  name: `Collection ${n}`,
  description: `About collection ${n}`,
  image: PICTURE,
  productIds: [],
});

/**
 * The browser's own watcher of what is in view, which the test browser lacks. This one
 * remembers what it was asked to watch and is told by the test what has come into view.
 */
const watchers: FakeWatcher[] = [];
class FakeWatcher {
  watched: Element[] = [];
  constructor(private readonly whenSeen: (entries: { isIntersecting: boolean; target: Element }[]) => void) { watchers.push(this); }
  observe(element: Element) { this.watched.push(element); }
  unobserve() { /* nothing to forget */ }
  disconnect() { this.watched = []; }
  comesIntoView(target: Element) { this.whenSeen([{ isIntersecting: true, target }]); }
  leavesView(target: Element) { this.whenSeen([{ isIntersecting: false, target }]); }
}

const Address = () => {
  const { pathname, search } = useLocation();
  return <output aria-label="address">{pathname + search}</output>;
};
const onThePage = (ui: React.ReactElement) => render(<MemoryRouter>{ui}<Address /></MemoryRouter>);

/** The width and height a picture's address asks for, and how many sizes of it the browser may choose from. */
const asked = (img: HTMLImageElement) => {
  const address = new URL(img.src);
  return {
    width: Number(address.searchParams.get("w")),
    height: Number(address.searchParams.get("h")),
    choices: (img.getAttribute("srcset") ?? "").split(", ").filter(Boolean).length,
  };
};

beforeEach(() => {
  watchers.length = 0;
  dispatch.mockReset();
  state.products.items = [];
  state.products.collections = [];
  state.assistant.status = "idle";
  vi.stubGlobal("IntersectionObserver", FakeWatcher);
  // The carousel library measures itself with this; there is nothing to measure in the test browser
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => vi.unstubAllGlobals());

describe("knowing a phone from the first render", () => {
  it("says so at once, so a phone never draws the desktop page first", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 767px)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const seen: boolean[] = [];

    renderHook(() => { seen.push(useIsMobile()); });

    expect(seen[0]).toBe(true);
    expect(seen.every(Boolean)).toBe(true);
  });

  it("says a wider screen is not one", () => {
    expect(renderHook(() => useIsMobile()).result.current).toBe(false);
  });
});

describe("a row of cards swiped through sideways", () => {
  const rail = (onActiveChange?: (index: number) => void, rest?: "middle" | "left") => render(
    <SnapRail items={["a", "b", "c"]} keyOf={(item) => item} label="Letters" cardWidth="min(70vw, 300px)" rest={rest} onActiveChange={onActiveChange}>
      {(item) => <p>{`card ${item}`}</p>}
    </SnapRail>,
  );

  it("tells someone who cannot see it what it is and which card of how many each one is", () => {
    rail();

    const row = screen.getByRole("group", { name: "Letters" });
    expect(row).toHaveAttribute("aria-roledescription", "carousel");
    const cards = within(row).getAllByRole("group");
    expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual(["1 of 3", "2 of 3", "3 of 3"]);
    expect(cards[1]).toHaveTextContent("card b");
  });

  it("leaves beside a card what is left of the row, so the first and the last stop in the middle too", () => {
    rail();

    const row = screen.getByRole("group", { name: "Letters" });
    expect(row.style.getPropertyValue("--card")).toBe("min(70vw, 300px)");
    expect(row.className).toContain("before:w-[calc((100%-var(--card))/2-1rem)]");
    expect(row.className).toContain("after:w-[calc((100%-var(--card))/2-1rem)]");
    expect(row.className).toContain("snap-mandatory");
    within(row).getAllByRole("group").forEach((card) => expect(card.className).toContain("snap-center"));
  });

  it("can instead start at the page's left margin and stop each card there, with the next one showing beside it", () => {
    rail(undefined, "left");

    const row = screen.getByRole("group", { name: "Letters" });
    const classes = [...row.classList];
    // The margin the section's heading starts at: 1.25rem, made of the gap (1rem) and a 0.25rem piece
    expect(classes).toEqual(expect.arrayContaining(["scroll-pl-5", "gap-4", "before:w-1", "after:w-1", "snap-mandatory"]));
    expect(classes.filter((name) => name.includes("calc"))).toEqual([]);
    within(row).getAllByRole("group").forEach((card) => {
      expect([...card.classList]).toContain("snap-start");
      expect([...card.classList]).not.toContain("snap-center");
    });
  });

  it("moves its marks to the card that has come to the middle, and says which one that is", () => {
    const onActiveChange = vi.fn();
    const { container } = rail(onActiveChange);
    const cards = within(screen.getByRole("group", { name: "Letters" })).getAllByRole("group");
    // The mark of the card in the middle is the dark one; the others are faint
    const marks = () => [...(container.querySelector("[aria-hidden]") as Element).children].map((mark) => mark.classList.contains("bg-foreground"));

    expect(watchers[0].watched).toEqual(cards);
    expect(marks()).toEqual([true, false, false]);

    act(() => { watchers[0].leavesView(cards[0]); watchers[0].comesIntoView(cards[2]); });

    expect(marks()).toEqual([false, false, true]);
    expect(onActiveChange).toHaveBeenLastCalledWith(2);
  });
});

describe("the home page's opening pictures on a phone", () => {
  it("shows every slide, with one main heading for the page", () => {
    onThePage(<HeroSwipe />);

    const slides = screen.getAllByRole("group").filter((group) => group.getAttribute("aria-roledescription") === "slide");
    expect(slides).toHaveLength(heroSlides.length);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("The Art of Scent");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(heroSlides.length - 1);
  });

  it("asks for each picture cut upright for a phone, and for the first one ahead of everything else", () => {
    const { container } = onThePage(<HeroSwipe />);
    const pictures = [...container.querySelectorAll("img")];

    for (const picture of pictures) {
      const { width, height, choices } = asked(picture);
      expect(height / width).toBeCloseTo(16 / 9, 1);
      expect(choices).toBeGreaterThanOrEqual(3);
      expect(picture.getAttribute("sizes")).toBe("100vw");
    }
    expect(pictures[0].getAttribute("fetchpriority")).toBe("high");
    expect(pictures[0].getAttribute("loading")).toBe("eager");
    expect(pictures.slice(1).map((picture) => picture.getAttribute("loading"))).toEqual(["lazy", "lazy"]);
  });

  it("opens the part of the shop a slide is about", () => {
    onThePage(<HeroSwipe />);

    fireEvent.click(screen.getByRole("button", { name: "Shop Women" }));

    expect(screen.getByLabelText("address")).toHaveTextContent("/shop?category=women");
  });

  it("has a thumb-sized mark for each slide and says which one is showing", () => {
    onThePage(<HeroSwipe />);

    const marks = heroSlides.map((slide) => screen.getByRole("button", { name: `Show ${slide.label}` }));
    expect(marks.map((mark) => mark.getAttribute("aria-current"))).toEqual(["true", "false", "false"]);
    marks.forEach((mark) => expect(mark.className).toContain("h-11"));
  });
});

describe("the concierge and the signature scents on a phone", () => {
  it("asks the concierge the example that was tapped", () => {
    onThePage(<ConciergePhone />);

    fireEvent.click(screen.getByRole("button", { name: CONCIERGE_EXAMPLES[1] }));

    expect(dispatch).toHaveBeenCalledWith({ type: "asked the concierge", payload: CONCIERGE_EXAMPLES[1] });
  });

  it("asks what was typed, once, and clears the box", () => {
    onThePage(<ConciergePhone />);
    const box = screen.getByLabelText("Describe the scent you want") as HTMLInputElement;

    fireEvent.change(box, { target: { value: "  something smoky  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({ type: "asked the concierge", payload: "something smoky" });
    expect(box.value).toBe("");
  });

  it("asks nothing while an answer is on its way, or when the box is empty", () => {
    onThePage(<ConciergePhone />);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(dispatch).not.toHaveBeenCalled();

    state.assistant.status = "loading";
    onThePage(<ConciergePhone />);
    fireEvent.click(screen.getAllByRole("button", { name: CONCIERGE_EXAMPLES[0] })[1]);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("keeps the question box's text large enough that an iPhone does not zoom the page on it", () => {
    onThePage(<ConciergePhone />);

    expect(screen.getByLabelText("Describe the scent you want").className).toContain("text-base");
  });

  it("shows the first four scents that have a picture, each with its name under the picture and its price", () => {
    state.products.items = [product(1), product(2, null), product(3), product(4), product(5), product(6)];
    onThePage(<ConciergePhone />);

    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(["Scent 1", "Scent 3", "Scent 4", "Scent 5"]);
    expect(screen.getByRole("link", { name: /Scent 3/ })).toHaveAttribute("href", "/product/scent-3");
    expect(screen.getByText("From ₹1,003")).toBeInTheDocument();

    const picture = screen.getByAltText("Scent 3") as HTMLImageElement;
    expect(asked(picture).height / asked(picture).width).toBeCloseTo(5 / 4, 1);
    expect(picture.closest(".aspect-\\[4\\/5\\]")?.textContent).toBe("");
  });

  it("has the cart shortcut on every signature scent, beside the link and not inside it", () => {
    state.products.items = [1, 2, 3, 4].map((n) => product(n));
    onThePage(<ConciergePhone />);

    const shortcuts = screen.getAllByRole("button", { name: /to cart$/ });
    expect(shortcuts.map((button) => button.getAttribute("aria-label"))).toEqual([1, 2, 3, 4].map((n) => `Choose a size of Scent ${n} to add to cart`));
    shortcuts.forEach((button) => expect(button.closest("a")).toBeNull());
  });

  it("leaves the signature scents out while the catalogue has not arrived", () => {
    onThePage(<ConciergePhone />);

    expect(screen.queryByText("Signature Scents")).not.toBeInTheDocument();
    expect(screen.getByText(/Find your/)).toBeInTheDocument();
  });
});

describe("the collections on a phone", () => {
  it("is a row of one card per collection, each leading to its page", () => {
    state.products.collections = [1, 2, 3, 4, 5].map(collection);
    onThePage(<CollectionsRail />);

    const row = screen.getByRole("group", { name: "Collections" });
    expect(within(row).getAllByRole("group")).toHaveLength(5);
    expect(screen.getByText("01 / 05")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Collection 2/ })).toHaveAttribute("href", "/collection/collection-2");
    expect(screen.getByText("About collection 2")).toBeInTheDocument();
  });

  it("starts at the left, in line with its heading, and not in the middle of the screen", () => {
    state.products.collections = [1, 2, 3].map(collection);
    onThePage(<CollectionsRail />);

    const row = screen.getByRole("group", { name: "Collections" });
    expect([...row.classList]).toContain("scroll-pl-5");
    within(row).getAllByRole("group").forEach((card) => expect([...card.classList]).toContain("snap-start"));
  });

  it("shows each picture flat, with the collection's name straight under it", () => {
    state.products.collections = [1, 2, 3].map(collection);
    onThePage(<CollectionsRail />);

    const card = screen.getByRole("link", { name: /Collection 3/ });
    const pictureBox = (screen.getByAltText("Collection 3") as HTMLImageElement).parentElement as HTMLElement;
    // No shadow under a picture, here or on anything else in the card
    expect([...card.querySelectorAll("*"), card].flatMap((element) => [...element.classList]).filter((name) => name.includes("shadow"))).toEqual([]);
    // No numbered line ("03 — Collection") between a picture and its name
    expect(screen.queryByText(/— Collection/)).not.toBeInTheDocument();
    expect(pictureBox.nextElementSibling).toBe(screen.getByRole("heading", { name: "Collection 3" }));
  });

  it("counts along as the row is swiped", () => {
    state.products.collections = [1, 2, 3].map(collection);
    onThePage(<CollectionsRail />);
    const cards = within(screen.getByRole("group", { name: "Collections" })).getAllByRole("group");

    act(() => { watchers[0].comesIntoView(cards[1]); });

    expect(screen.getByText("02 / 03")).toBeInTheDocument();
  });

  it("is not there at all without collections", () => {
    const { container } = onThePage(<CollectionsRail />);

    expect(container.querySelector("section")).toBeNull();
  });
});

describe("the home page's last section on a phone", () => {
  it("shows bottles other than the four already shown above it, when the catalogue has them", () => {
    state.products.items = Array.from({ length: 16 }, (_, i) => product(i + 1));
    onThePage(<FragranceRail />);

    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(Array.from({ length: 10 }, (_, i) => `Scent ${i + 5}`));
  });

  it("shows the catalogue from its start when it is too small to have others", () => {
    state.products.items = [1, 2, 3, 4, 5].map((n) => product(n));
    onThePage(<FragranceRail />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
      .toEqual(["Scent 1", "Scent 2", "Scent 3", "Scent 4", "Scent 5"]);
  });

  // The complaint this layout answers: names printed across the bottles, broken in the middle of a word
  it("sets each name under its picture, never across it, and lets it wrap between words only", () => {
    state.products.items = Array.from({ length: 8 }, (_, i) => product(i + 1));
    onThePage(<FragranceRail />);

    const picture = screen.getByAltText("Scent 6") as HTMLImageElement;
    const pictureBox = picture.parentElement as HTMLElement;
    const name = screen.getByRole("heading", { name: "Scent 6" });
    expect(pictureBox.contains(name)).toBe(false);
    expect(pictureBox.textContent).toBe("");
    expect(name.className).not.toContain("break-words");
    expect(name.className).not.toContain("break-all");
  });

  it("is laid out like the collections row: from the left margin, each card stopping there, the pictures flat", () => {
    state.products.items = Array.from({ length: 8 }, (_, i) => product(i + 1));
    const { container } = onThePage(<FragranceRail />);

    const row = screen.getByRole("group", { name: "Our fragrances" });
    expect([...row.classList]).toContain("scroll-pl-5");
    within(row).getAllByRole("group").forEach((card) => expect([...card.classList]).toContain("snap-start"));
    const classesInTheSection = [...(container.querySelector("#product-grid") as Element).querySelectorAll("*")].flatMap((element) => [...element.classList]);
    expect(classesInTheSection.filter((name) => name.includes("shadow"))).toEqual([]);
    // Nothing grows or fades with the swipe any more: that belonged to cards resting in the middle
    expect(classesInTheSection).not.toContain("rail-focus");
  });

  it("asks for each picture cut to its card, at sizes from an ordinary phone to a sharp one", () => {
    state.products.items = Array.from({ length: 8 }, (_, i) => product(i + 1));
    onThePage(<FragranceRail />);

    const picture = screen.getByAltText("Scent 5") as HTMLImageElement;
    expect(asked(picture).height / asked(picture).width).toBeCloseTo(5 / 4, 1);
    expect(asked(picture).choices).toBe(4);
    expect(picture.getAttribute("sizes")).toBe("70vw");
    expect(picture.getAttribute("loading")).toBe("lazy");
  });

  it("has the cart shortcut on every card, beside the link and not inside it", () => {
    state.products.items = Array.from({ length: 8 }, (_, i) => product(i + 1));
    onThePage(<FragranceRail />);

    const row = screen.getByRole("group", { name: "Our fragrances" });
    within(row).getAllByRole("group").forEach((card) => {
      const shortcut = within(card).getByRole("button", { name: /^Choose a size of Scent \d to add to cart$/ });
      expect(shortcut.closest("a")).toBeNull();
    });
  });

  it("leads on to every fragrance, and keeps the place a link to this section jumps to", () => {
    state.products.items = [1, 2, 3, 4, 5].map((n) => product(n));
    const { container } = onThePage(<FragranceRail />);

    expect(screen.getByRole("link", { name: /View all fragrances/ })).toHaveAttribute("href", "/shop");
    expect(container.querySelector("#product-grid")).not.toBeNull();
  });

  it("is not there at all when no product has a picture", () => {
    state.products.items = [product(1, null), product(2, null)];
    const { container } = onThePage(<FragranceRail />);

    expect(container.querySelector("section")).toBeNull();
  });
});
