import { useEffect, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { firstSizeInStock } from "@/lib/fragrance";
import type { Product } from "@/types";

/** How long the tick stays before the bag is back. */
const TICK_MS = 1400;

interface AddToCartShortcutProps {
  product: Product;
  /** The shape of the card's picture as a class ("aspect-[3/4]"), or "h-full" where the picture fills the card. */
  picture: string;
  /** "right" where the name is printed on the picture's left. */
  corner?: "left" | "right";
}

/**
 * The bag in the corner of a fragrance's picture: one tap puts the smallest size in
 * stock in the cart, without leaving the page. The same button on every card of the
 * site, always in sight: a phone has no hover to reveal it with.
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
  const [state, setState] = useState<"ready" | "adding" | "added">("ready");
  const size = firstSizeInStock(product);

  useEffect(() => {
    if (state !== "added") return;
    const timer = window.setTimeout(() => setState("ready"), TICK_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (!size) return null;

  const add = async () => {
    // Not while the tick is shown either: the second tap of a double tap would add another bottle
    if (state !== "ready") return;
    setState("adding");
    setState((await addToCart(product, size)) ? "added" : "ready");
  };

  return (
    <div className={`pointer-events-none absolute inset-x-0 top-0 ${picture}`}>
      {/* 44px to tap, 36px to look at */}
      <button
        type="button"
        onClick={add}
        aria-label={`Add ${product.name}, ${size.ml} ml, to cart`}
        title={`Add to cart, ${size.ml} ml`}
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
