import { Link } from "react-router-dom";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import { isSoldOut, pageOf, rupees } from "@/lib/fragrance";
import { CARD_SHAPE, CARD_SIZES, CARD_WIDTHS, FETCH_FIRST, pictureOf } from "@/lib/images";
import type { Product } from "@/types";

/** As many cards as a phone shows when the page opens. Their pictures are what the visitor is waiting for. */
const IN_SIGHT = 4;

interface FragranceGridProps {
  products: Product[];
  /** Whether the grid is the first thing on its page, so that its first pictures are fetched at once. */
  opensThePage?: boolean;
  /** Handed to the fragrance's page with the link. */
  linkState?: unknown;
}

/**
 * Fragrances two in a row on a phone, three on anything wider: the picture, the name,
 * the price. `ProductGridSkeleton` is its shape while it loads.
 */
const FragranceGrid = ({ products, opensThePage = false, linkState }: FragranceGridProps) => (
  <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-7 md:gap-y-14">
    {products.map((product, index) => {
      const atOnce = opensThePage && index < IN_SIGHT;
      return (
        <div key={product.id} className="relative">
          <Link
            to={pageOf(product)}
            state={linkState}
            className="group block transition-transform duration-150 ease-out active:scale-[0.985]"
          >
            <div className="aspect-[3/4] overflow-hidden rounded-lg bg-secondary">
              <img
                {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
                sizes={CARD_SIZES}
                alt={product.name}
                loading={atOnce ? "eager" : "lazy"}
                {...(atOnce ? FETCH_FIRST : {})}
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>
            <h2 className="mt-3 font-display text-[19px] font-medium leading-tight md:mt-4 md:text-[22px]">{product.name}</h2>
            <p className="mt-1 font-body text-[13px] text-muted-foreground md:text-sm">
              {isSoldOut(product) ? "Sold out" : product.price > 0 ? `From ${rupees(product.price)}` : null}
            </p>
          </Link>
          <AddToCartShortcut product={product} picture="aspect-[3/4]" />
        </div>
      );
    })}
  </div>
);

export default FragranceGrid;
