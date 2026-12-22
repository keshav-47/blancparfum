import { Link } from "react-router-dom";
import SnapRail from "@/components/home/phone/SnapRail";
import { useAppSelector } from "@/store/hooks";
import { pictureOf } from "@/lib/images";

const CARD_SHAPE = [4, 5] as const;
/** Most of a phone's width, from an ordinary screen to a sharp one. */
const CARD_WIDTHS = [320, 480, 640, 828] as const;

/**
 * The collections on a phone: one card each, swiped through sideways.
 *
 * The desktop page pins this section and fades from one collection to the next as the
 * wheel turns, a full screen of scrolling for each. Five collections were seven
 * screens of swiping a phone's page that did not move. Here they take one screen, and
 * every collection is a swipe away from any other.
 */
const CollectionsRail = ({ title = "Collections", without }: { title?: string; without?: string }) => {
  const all = useAppSelector((s) => s.products.collections);
  const collections = all.filter((collection) => collection.id !== without);
  if (!collections.length) return null;

  return (
    <section className="border-t border-border/60 py-16">
      <h2 className="title-section mb-6 px-4">{title}</h2>

      {/* The row starts at the left, in line with the heading above it, and the pictures lie
          flat on the page, with nothing between a picture and its collection's name. The marks
          under the row say which collection of how many is showing. */}
      <SnapRail
        items={collections}
        keyOf={(collection) => collection.id}
        label={title}
        cardWidth="min(78vw, 340px)"
        rest="left"
      >
        {(collection) => (
          <Link
            to={`/collection/${collection.slug || collection.id}`}
            className="block transition-transform duration-150 ease-out active:scale-[0.985]"
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-secondary">
              <img
                {...pictureOf(collection.image, CARD_WIDTHS, CARD_SHAPE)}
                sizes="78vw"
                alt={collection.name}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
            <h3 className="mt-3 font-display text-[22px] font-medium leading-tight">{collection.name}</h3>
            {collection.description && (
              <p className="mt-1 line-clamp-2 text-sm font-body leading-relaxed text-muted-foreground">{collection.description}</p>
            )}
          </Link>
        )}
      </SnapRail>
    </section>
  );
};

export default CollectionsRail;
