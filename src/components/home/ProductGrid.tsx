import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform, useMotionValueEvent, useReducedMotion, type MotionValue } from "framer-motion";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import { useMedia } from "@/hooks/use-mobile";
import { useAppSelector } from "@/store/hooks";
import { notYetShown, pageOf, rupees } from "@/lib/fragrance";
import { pictureOf } from "@/lib/images";
import type { Product } from "@/types";

// Tablets and desktops only: a phone shows FragranceRail instead (see pages/Index.tsx).
const COLS = 5;
/** Between two pictures, in pixels: the grid's gap-x-5 and gap-y-7. */
const GAP_X = 20;
const GAP_Y = 28;
/** A window lower than this has room for one row only. */
const ROOM_FOR_TWO_ROWS = "(min-height: 740px)";
const CARD_SHAPE = [4, 5] as const;
/** A picture is about a fifth of the page wide; on a sharp screen that is up to 480 pixels. */
const CARD_WIDTHS = [240, 320, 480] as const;

/** While this part of the scroll goes by, the pictures move from the pile to their places. */
const SPREAD: [number, number] = [0.08, 0.72];
/** Then the names come in under them, and the cart shortcuts on them. */
const NAMED: [number, number] = [0.7, 0.86];
const IN_PLACE = "calc(0% + 0px)";

const Card = ({ product, index, rows, progress, still }: {
  product: Product;
  index: number;
  rows: number;
  progress: MotionValue<number>;
  still: boolean;
}) => {
  // How many cards away from the middle of the grid, where the pile lies
  const across = (index % COLS) - (COLS - 1) / 2;
  const down = Math.floor(index / COLS) - (rows - 1) / 2;
  const x = useTransform(progress, SPREAD, still ? [IN_PLACE, IN_PLACE] : [`calc(${-across * 100}% + ${-across * GAP_X}px)`, IN_PLACE]);
  const y = useTransform(progress, SPREAD, still ? [IN_PLACE, IN_PLACE] : [`calc(${-down * 100}% + ${-down * GAP_Y}px)`, IN_PLACE]);

  // Set by hand on plain elements: an opacity bound to a motion element crashes this version of framer-motion
  const words = useRef<HTMLDivElement>(null);
  const shortcut = useRef<HTMLDivElement>(null);
  const shown = useTransform(progress, NAMED, still ? [1, 1] : [0, 1]);
  const show = (v: number) => {
    if (words.current) words.current.style.opacity = v.toFixed(3);
    if (shortcut.current) {
      shortcut.current.style.opacity = v.toFixed(3);
      shortcut.current.style.visibility = v > 0 ? "visible" : "hidden";
    }
  };
  useMotionValueEvent(shown, "change", show);
  useEffect(() => { show(shown.get()); }, [shown]);

  return (
    <motion.div style={{ x, y }} className="relative will-change-transform">
      <Link to={pageOf(product)} className="group block">
        {/* Upright where the window is high enough for two rows of it, and lower where it is not */}
        <div className={`aspect-[4/5] w-full overflow-hidden rounded-lg bg-secondary ${rows === 2 ? "max-h-[calc(50vh-12.5rem)]" : ""}`}>
          <img
            {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
            sizes="(min-width: 1280px) 208px, 17vw"
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </div>
        <div ref={words} className="mt-3">
          <h3 className="font-display text-[19px] font-medium leading-tight">{product.name}</h3>
          {product.price > 0 && <p className="mt-0.5 font-body text-[13px] text-muted-foreground">From {rupees(product.price)}</p>}
        </div>
      </Link>
      <div ref={shortcut} className="pointer-events-none absolute inset-x-0 top-0">
        <AddToCartShortcut product={product} picture={rows === 2 ? "aspect-[4/5] max-h-[calc(50vh-12.5rem)]" : "aspect-[4/5]"} />
      </div>
    </motion.div>
  );
};

/**
 * "Our Fragrances", the home page's last word, on a laptop: a pile of pictures in the
 * middle of the screen that spreads into rows as the page is scrolled.
 *
 * Nothing is written on the pictures. Each fragrance's name and price stand under its
 * picture, as everywhere else on the site, and come in once the picture is in its place.
 */
const ProductGrid = () => {
  const products = useAppSelector((s) => s.products.items);
  const rows = useMedia(ROOM_FOR_TWO_ROWS) ? 2 : 1;
  const shown = notYetShown(products, rows * COLS);
  return shown.length ? <Pile products={shown} rows={rows} /> : null;
};

/** Mounted only with something to show: the scroll position is measured against the section, which has to be there. */
const Pile = ({ products, rows }: { products: Product[]; rows: number }) => {
  const track = useRef<HTMLElement>(null);
  const still = !!useReducedMotion();
  const { scrollYProgress: progress } = useScroll({ target: track, offset: ["start start", "end end"] });

  return (
    <section id="product-grid" ref={track} className="relative h-[210vh] bg-background">
      {/* Pinned while the pictures move, clear of what floats over the page: the header above, the two buttons below */}
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden pb-20 pt-[6.5rem]">
        <div className="page-width">
          <div className="mb-7 flex items-baseline justify-between">
            <h2 className="title-section">Our Fragrances</h2>
            <Link to="/shop" className="font-body text-sm underline underline-offset-4 transition-colors hover:text-muted-foreground">View all</Link>
          </div>
          <div className="grid auto-rows-fr grid-cols-5 gap-x-5 gap-y-7">
            {products.map((product, i) => (
              <Card key={product.id} product={product} index={i} rows={rows} progress={progress} still={still} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProductGrid;
