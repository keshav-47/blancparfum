import { Link } from "react-router-dom";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import SnapRail from "@/components/home/phone/SnapRail";
import { useAppSelector } from "@/store/hooks";
import { pictureOf } from "@/lib/images";

const CARD_SHAPE = [4, 5] as const;
/** Three quarters of a phone's width, from an ordinary screen to a sharp one. */
const CARD_WIDTHS = [320, 480, 640, 828] as const;
/** The first few are already shown above as the signature scents. */
const ALREADY_SHOWN = 4;
const SHOWN_HERE = 10;

/**
 * "Our Fragrances", the home page's last word, on a phone: a row of large cards that a
 * thumb swipes through, laid out like the collections row above it. It starts at the
 * page's left margin, each card stops there with the next one showing beside it, and the
 * pictures lie flat on the page.
 *
 * The desktop page ends on a collage of fifteen tiles that fly apart as the wheel turns.
 * Cut down to a phone's width that was fifteen stamps, each with its name printed across
 * the bottle and broken in the middle of a word, shown after two screens of swiping at
 * a page that showed a single stamp. Here every bottle is seen at a size worth looking
 * at, its name set under the picture, and the motion is the one the thumb itself makes.
 */
const FragranceRail = () => {
  const products = useAppSelector((s) => s.products.items);
  const pictured = products.filter((p) => p.images?.[0] || p.image);
  if (!pictured.length) return null;

  // Different bottles from the four above, when the catalogue is large enough to have them
  const fresh = pictured.slice(ALREADY_SHOWN, ALREADY_SHOWN + SHOWN_HERE);
  const shown = fresh.length >= 4 ? fresh : pictured.slice(0, SHOWN_HERE);

  return (
    <section id="product-grid" className="border-t border-border/60 bg-background pb-16 pt-16">
      <div className="mb-9 px-6 text-center">
        <div className="mb-4 flex items-center justify-center gap-3">
          <span className="h-px w-10 bg-accent" />
          <p className="text-[11px] font-body font-bold uppercase tracking-[0.45em] text-accent">Discover</p>
          <span className="h-px w-10 bg-accent" />
        </div>
        <h2 className="font-display text-5xl font-bold leading-[1.02] text-foreground">
          Our <span className="italic text-accent">Fragrances</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xs font-body text-sm text-muted-foreground">
          Handcrafted extraits, each with a story to tell — swipe to meet them.
        </p>
      </div>

      <SnapRail
        items={shown}
        keyOf={(product) => product.id}
        label="Our fragrances"
        cardWidth="min(70vw, 300px)"
        rest="left"
      >
        {(product) => (
          <div className="relative">
            <Link
              to={`/product/${product.slug || product.id}`}
              className="block transition-transform duration-150 ease-out active:scale-[0.985]"
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-secondary">
                <img
                  {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
                  sizes="70vw"
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
              <div className="mt-4 text-center">
                <h3 className="font-display text-[1.4rem] font-semibold leading-tight">{product.name}</h3>
                <p className="mt-1.5 text-[10px] font-body uppercase tracking-[0.2em] text-muted-foreground">Extrait de Parfum</p>
                {product.price > 0 && (
                  <p className="mt-1.5 text-sm font-body text-foreground/75">From ₹{product.price.toLocaleString("en-IN")}</p>
                )}
              </div>
            </Link>
            <AddToCartShortcut product={product} picture="aspect-[4/5]" />
          </div>
        )}
      </SnapRail>

      <div className="mt-12 flex justify-center px-5">
        <Link
          to="/shop"
          className="inline-flex h-12 items-center gap-2.5 rounded-full border border-foreground/25 px-9 text-[11px] font-body font-medium uppercase tracking-[0.2em] text-foreground transition-transform duration-150 ease-out active:scale-[0.97]"
        >
          View all fragrances
          <span aria-hidden>→</span>
        </Link>
      </div>
    </section>
  );
};

export default FragranceRail;
