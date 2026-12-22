import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { firstSizeInStock, inStock, rupees } from "@/lib/fragrance";
import type { Product, ProductSize } from "@/types";

/** How long the tick stays before the bag is back. */
const TICK_MS = 1200;
/** The sizes open where the bag was: the second tap of a double tap on it must not choose one. */
const DOUBLE_TAP_MS = 400;

interface AddToCartShortcutProps {
  product: Product;
  /** The shape of the card's picture as a class ("aspect-[3/4]"), or "h-full" where the picture fills the card. */
  picture: string;
  /** "right" where the name is printed on the picture's left. */
  corner?: "left" | "right";
}

/**
 * The bag in the corner of a fragrance's picture. A tap on it asks for the size, there on
 * the picture, and a tap on a size puts that one in the cart without leaving the page. (A
 * fragrance made in a single size is added at once: there is nothing to ask.) The same on
 * every card of the site, always in sight: a phone has no hover to reveal it with.
 *
 * It goes in a card next to the card's link and not inside it, because a button within
 * a link is two controls in one. So that it still sits on the picture, it lies in a layer
 * that covers what the picture covers; the card has to be `relative`.
 *
 * It is in the picture's left corner, because the right edge of the screen belongs to the
 * site's floating buttons (back to top, concierge), which lie over the page as it scrolls.
 *
 * Shows nothing for a fragrance that is sold out, or whose sizes are not known.
 */
const AddToCartShortcut = ({ product, picture, corner = "left" }: AddToCartShortcutProps) => {
  const addToCart = useAddToCart();
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<"ready" | "adding" | "added">("ready");
  const [chosen, setChosen] = useState<number>(); // its millilitres: the list may be fetched anew meanwhile
  const latest = useRef(0);
  const askedAt = useRef(0);
  const layer = useRef<HTMLDivElement>(null);
  const bag = useRef<HTMLButtonElement>(null);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const backToTheBag = useRef(false);

  const close = useCallback(() => {
    backToTheBag.current = !!layer.current?.contains(document.activeElement);
    setAsking(false);
  }, []);

  useEffect(() => {
    if (state !== "added") return;
    const timer = window.setTimeout(() => { setState("ready"); close(); }, TICK_MS);
    return () => window.clearTimeout(timer);
  }, [state, chosen, close]); // a second size gets a tick of full length

  useEffect(() => {
    // The bag and the sizes take each other's place: whoever uses a keyboard is kept where they were
    if (asking) firstChoice.current?.focus({ preventScroll: true });
    else if (backToTheBag.current) bag.current?.focus({ preventScroll: true });
    backToTheBag.current = false;
    if (!asking) return;

    // A tap anywhere else on the page puts the sizes away
    const elsewhere = (e: PointerEvent) => { if (!layer.current?.contains(e.target as Node)) close(); };
    document.addEventListener("pointerdown", elsewhere);
    return () => document.removeEventListener("pointerdown", elsewhere);
  }, [asking, close]);

  const smallest = firstSizeInStock(product);
  if (!smallest) return null;
  const only = product.sizes.length === 1 ? smallest : undefined;

  const add = async (size: ProductSize) => {
    // The second tap of a double tap would add another bottle. Another size is meant, tick or not
    if (state === "adding" || (state === "added" && size.ml === chosen)) return;
    const turn = ++latest.current;
    setChosen(size.ml);
    setState("adding");
    const added = await addToCart(product, size);
    if (turn === latest.current) setState(added ? "added" : "ready");
  };
  const tapBag = () => {
    if (only) return void add(only);
    // Asked anew: what was chosen before, still on its way or just ticked, has no more say here
    latest.current++;
    setState("ready");
    askedAt.current = Date.now();
    setAsking(true);
  };
  const choose = (size: ProductSize) => {
    if (Date.now() - askedAt.current >= DOUBLE_TAP_MS) add(size);
  };

  if (asking) {
    return (
      // A tap on the picture beside the sizes puts them away, instead of opening the fragrance
      <div ref={layer} onClick={(e) => { if (e.target === e.currentTarget) close(); }} className={`pointer-events-auto absolute inset-x-0 top-0 ${picture}`}>
        <div
          role="group"
          aria-label={`Size of ${product.name} to add to cart`}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation(); // the concierge would close with it
            close();
          }}
          // An iPhone names no next element when a button is tapped: that is not leaving
          onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); }}
          className={`absolute bottom-1.5 max-h-[calc(100%-0.75rem)] w-[190px] max-w-[calc(100%-0.75rem)] divide-y divide-border overflow-y-auto rounded-md border border-border bg-background duration-150 animate-in fade-in-0 ${
            corner === "left" ? "left-1.5" : "right-1.5"
          }`}
        >
          {product.sizes.map((size) => (
            <button
              key={size.ml}
              ref={size === smallest ? firstChoice : undefined}
              type="button"
              onClick={() => choose(size)}
              disabled={!inStock(size)}
              className="flex h-11 w-full items-center justify-between gap-2 px-3 font-body text-[13px] text-foreground transition-colors duration-150 hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none active:bg-secondary disabled:pointer-events-none disabled:text-muted-foreground/60"
            >
              {size.ml} ml
              {state === "added" && size.ml === chosen
                ? <Check size={15} strokeWidth={2} aria-label="Added" />
                : <span className="text-muted-foreground">{inStock(size) ? rupees(size.price) : "Sold out"}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={layer} className={`pointer-events-none absolute inset-x-0 top-0 ${picture}`}>
      {/* 44px to tap, 36px to look at */}
      <button
        ref={bag}
        type="button"
        onClick={tapBag}
        aria-label={only ? `Add ${product.name}, ${only.ml} ml, to cart` : `Choose a size of ${product.name} to add to cart`}
        title="Add to cart"
        className={`group/add pointer-events-auto absolute bottom-1 flex h-11 w-11 items-center justify-center rounded-full ${corner === "left" ? "left-1" : "right-1"}`}
      >
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full border transition-[transform,background-color,color,border-color] duration-200 ease-out group-active/add:scale-90 ${
            state === "added"
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-background text-foreground group-hover/add:border-foreground group-hover/add:bg-foreground group-hover/add:text-background"
          }`}
        >
          {state === "added" ? <Check size={15} strokeWidth={2} /> : <ShoppingBag size={15} strokeWidth={1.5} />}
        </span>
      </button>
    </div>
  );
};

export default AddToCartShortcut;
