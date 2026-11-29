import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SnapRail from "@/components/home/phone/SnapRail";
import { useAppSelector } from "@/store/hooks";
import { pictureOf } from "@/lib/images";

const CARD_SHAPE = [4, 5] as const;
/** Most of a phone's width, from an ordinary screen to a sharp one. */
const CARD_WIDTHS = [320, 480, 640, 828] as const;
const numbered = (n: number) => String(n).padStart(2, "0");

/**
 * The collections on a phone: one card each, swiped through sideways.
 *
 * The desktop page pins this section and fades from one collection to the next as the
 * wheel turns, a full screen of scrolling for each. Five collections were seven
 * screens of swiping a phone's page that did not move. Here they take one screen, and
 * every collection is a swipe away from any other.
 */
const CollectionsRail = () => {
  const collections = useAppSelector((s) => s.products.collections);
  const [active, setActive] = useState(0);
  if (!collections.length) return null;

  return (
    <section className="border-t border-border/60 py-16">
      <div className="mb-7 flex items-end justify-between px-5">
        <div>
          <p className="mb-2 text-[10px] font-body font-medium uppercase tracking-[0.3em] text-accent">Curated</p>
          <h2 className="font-display text-4xl font-semibold leading-none">Collections</h2>
        </div>
        <p aria-hidden className="pb-1 text-[11px] font-body tabular-nums tracking-[0.15em] text-muted-foreground">
          {numbered(active + 1)} / {numbered(collections.length)}
        </p>
      </div>

      {/* The row starts at the left, in line with the heading above it, and the pictures lie
          flat on the page: no shadow under them, and no numbered line between a picture and
          its collection's name. (Which collection of how many is showing is said once, beside
          the heading.) */}
      <SnapRail
        items={collections}
        keyOf={(collection) => collection.id}
        label="Collections"
        cardWidth="min(78vw, 340px)"
        rest="left"
        onActiveChange={setActive}
      >
        {(collection) => (
          <Link
            to={`/collection/${collection.slug || collection.id}`}
            className="block transition-transform duration-150 ease-out active:scale-[0.985]"
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-secondary">
              <img
                {...pictureOf(collection.image, CARD_WIDTHS, CARD_SHAPE)}
                sizes="78vw"
                alt={collection.name}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
            <h3 className="mt-4 font-display text-[1.75rem] font-semibold leading-[1.05]">{collection.name}</h3>
            {collection.description && (
              <p className="mt-2 line-clamp-2 text-sm font-body leading-relaxed text-muted-foreground">{collection.description}</p>
            )}
            <span className="mt-4 inline-flex items-center gap-2.5 text-[11px] font-body font-medium uppercase tracking-[0.22em] text-foreground">
              <span className="border-b border-foreground/30 pb-1">Explore the collection</span>
              <ArrowRight size={14} />
            </span>
          </Link>
        )}
      </SnapRail>
    </section>
  );
};

export default CollectionsRail;
