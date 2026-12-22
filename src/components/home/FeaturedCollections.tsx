import { useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform, useMotionValueEvent, useReducedMotion, type MotionValue } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import type { Collection } from "@/types";
import { pictureOf } from "@/lib/images";

/**
 * One cross-fading panel within the pinned stage. The fade opacity is applied
 * IMPERATIVELY to a plain <div> (not a motion component): binding an `opacity`
 * MotionValue to a motion element's style makes this framer-motion build spin up
 * a WAAPI "accelerated" animation at mount whose keyframe offsets are malformed
 * ("Offsets must be monotonically non-decreasing") and crash. Transform drift
 * (x / scale) is safe through motion components, so those stay declarative.
 */
const CollectionPanel = ({
  col,
  index,
  total,
  progress,
  reduce,
}: {
  col: Collection;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reduce: boolean;
}) => {
  // Map N collections across N+1 "units" of scroll so the first and last get a
  // lead-in / lead-out and centre comfortably INSIDE the pinned range (centres
  // at 1/(N+1) … N/(N+1)). Otherwise the first/last only peak at the exact
  // instant the section pins/unpins, so scrolling up you miss #1 and scrolling
  // down you miss the last.
  const units = total + 1;
  const span = 1 / units;
  const center = (index + 1) * span;

  // Each collection HOLDS fully visible across most of its window: the page must not come
  // to rest between two of them, on nothing. hold + fade === half a span, so
  // adjacent panels meet at the boundary (both at 0) — the outgoing collection
  // is gone before the incoming one appears (no two-up "double exposure"). The
  // first stays solid from the top and the last stays solid until the unpin.
  const hold = span * 0.42;
  const fade = span * 0.08;
  // Shared keyframe window: fade-in · hold · fade-out.
  const win = [center - hold - fade, center - hold, center + hold, center + hold + fade];
  const out0 = index === 0 ? 1 : 0;
  const outLast = index === total - 1 ? 1 : 0;
  const opacity = useTransform(progress, win, [out0, 1, 1, outLast]);

  const ref = useRef<HTMLDivElement>(null);
  // Only the visible panel should catch clicks — otherwise the stacked
  // (invisible) panels on top swallow them and the "Explore" link is dead.
  const apply = (v: number) => {
    if (!ref.current) return;
    ref.current.style.opacity = v.toFixed(3);
    ref.current.style.pointerEvents = v > 0.5 ? "auto" : "none";
  };
  useMotionValueEvent(opacity, "change", apply);
  useEffect(() => {
    apply(opacity.get());
  }, [opacity]); // eslint-disable-line react-hooks/exhaustive-deps

  // Card motion: each collection RISES up from below as it fades in, holds at
  // rest, then continues up as it fades out — a bottom-to-top card. The first
  // doesn't rise in (already there at the top); the last doesn't rise out.
  // (Transform MotionValues — unlike opacity — are safe on a motion element.)
  const RISE = 90; // px
  const y = useTransform(progress, win, reduce ? [0, 0, 0, 0] : [index === 0 ? 0 : RISE, 0, 0, index === total - 1 ? 0 : -RISE]);

  const imgScale = useTransform(progress, [center - span / 2, center + span / 2], reduce ? [1, 1] : [1.07, 1]);

  return (
    <div ref={ref} style={{ opacity: out0, pointerEvents: out0 > 0.5 ? "auto" : "none" }} className="absolute inset-0 flex items-center">
      <motion.div style={{ y }} className="page-width grid grid-cols-2 items-center gap-14 lg:gap-[72px]">
        <div className="relative h-[64vh] w-full overflow-hidden rounded-xl bg-secondary">
          <motion.img
            {...pictureOf(col.image, [640, 828, 1080, 1440])}
            sizes="(min-width: 1280px) 524px, 43vw"
            alt={col.name}
            loading="lazy"
            decoding="async"
            style={{ scale: imgScale }}
            className="absolute inset-0 h-full w-full object-cover will-change-transform"
          />
        </div>

        <div>
          <h3 className="title-page">{col.name}</h3>
          {col.description && <p className="mt-3 max-w-md font-body leading-relaxed text-muted-foreground">{col.description}</p>}
          <Button asChild variant="line" size="pill" className="mt-8">
            <Link to={`/collection/${col.slug || col.id}`}>View collection</Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const FeaturedCollections = () => {
  const collections = useAppSelector((s) => s.products.collections);
  return collections.length ? <Stage collections={collections} /> : null;
};

/**
 * Mounted only once there are collections. The scroll position is measured against this
 * section, which has to be on the page by then: measured before, it was that of the whole
 * page, and the first collection was skipped and the last one never shown.
 */
const Stage = ({ collections }: { collections: Collection[] }) => {
  const targetRef = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const total = collections.length;

  // RAW progress, no spring: a spring lags behind fast scrolls, so the stage
  // could unpin while the lagged value was still mid-sequence — the last
  // collection never appeared and earlier ones cut out early. Lenis already
  // smooths the scroll itself; the fades keep the cross-fade soft.
  const { scrollYProgress: progress } = useScroll({ target: targetRef, offset: ["start start", "end end"] });

  return (
    // Track sized so each collection unit gets ~one full viewport of scrub
    // (track = stage + units * 100vh) — one swipe per collection.
    <div ref={targetRef} className="relative" style={{ height: `${(total + 2) * 100}vh` }}>
      {/* Pin the stage below the fixed navbar (h-16) so content centres in the visible area. */}
      <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden">
        <h2 className="sr-only">Collections</h2>
        {collections.map((col, i) => (
          <CollectionPanel key={col.id} col={col} index={i} total={total} progress={progress} reduce={reduce} />
        ))}
      </div>
    </div>
  );
};

export default FeaturedCollections;
