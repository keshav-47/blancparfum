import { Link } from "react-router-dom";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import SnapRail from "@/components/home/phone/SnapRail";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { notYetShown, pageOf, rupees } from "@/lib/fragrance";
import { pictureOf } from "@/lib/images";

const CARD_SHAPE = [4, 5] as const;
/** Three quarters of a phone's width, from an ordinary screen to a sharp one. */
const CARD_WIDTHS = [320, 480, 640, 828] as const;
const SHOWN_HERE = 10;

/**
 * "Our Fragrances", the home page's last word, on a phone: a row of large cards that a
 * thumb swipes through, laid out like the collections row above it. It starts at the
 * page's left margin, each card stops there with the next one showing beside it, and the
 * name and price stand under the picture.
 *
 * The desktop page ends on a pile of pictures that spreads as the wheel turns. That is
 * worked out in script from the scroll position, which on a touch screen trails the
 * finger; here the motion is the one the thumb itself makes.
 */
const FragranceRail = () => {
  const shown = notYetShown(useAppSelector((s) => s.products.items), SHOWN_HERE);
  if (!shown.length) return null;

  return (
    <section id="product-grid" className="border-t border-border/60 bg-background py-16">
      <h2 className="title-section mb-6 px-4">Our Fragrances</h2>

      <SnapRail
        items={shown}
        keyOf={(product) => product.id}
        label="Our fragrances"
        cardWidth="min(70vw, 300px)"
        rest="left"
      >
        {(product) => (
          <div className="relative">
            <Link to={pageOf(product)} className="block transition-transform duration-150 ease-out active:scale-[0.985]">
              <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-secondary">
                <img
                  {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
                  sizes="70vw"
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
              <h3 className="mt-3 font-display text-[22px] font-medium leading-tight">{product.name}</h3>
              {product.price > 0 && <p className="mt-1 font-body text-sm text-muted-foreground">From {rupees(product.price)}</p>}
            </Link>
            <AddToCartShortcut product={product} picture="aspect-[4/5]" />
          </div>
        )}
      </SnapRail>

      <div className="mt-10 px-4">
        <Button asChild variant="line" size="pill" className="w-full">
          <Link to="/shop">View all fragrances</Link>
        </Button>
      </div>
    </section>
  );
};

export default FragranceRail;
