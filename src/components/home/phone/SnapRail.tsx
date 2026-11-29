import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

interface SnapRailProps<T> {
  items: T[];
  keyOf: (item: T) => string;
  /** What the rail is, for someone who cannot see it: "Collections". */
  label: string;
  /** How wide one card is, as CSS: "min(78vw, 340px)". */
  cardWidth: string;
  /**
   * Where a card comes to rest. "middle" (the default): in the middle of the screen, with
   * a neighbour showing on either side. "left": at the page's left margin, in line with
   * the section's heading, with the next card showing beside it.
   */
  rest?: "middle" | "left";
  children: (item: T, index: number) => ReactNode;
  /** Told which card is the one at rest, whenever that changes. */
  onActiveChange?: (index: number) => void;
}

// The room before the first card and after the last is made of two empty pieces (the
// rail's ::before and ::after), not of padding: padding at the far end of a sideways
// scroller is left out by some browsers, older iPhones among them. The gap between
// pieces (1rem) stands between each empty piece and its card as well, so each is that
// much narrower than the room it makes.
const REST = {
  // As wide as what is left of the rail beside a card, so the first and the last card
  // stop in the middle like every other one
  middle: {
    rail:
      "before:shrink-0 before:content-[''] before:w-[calc((100%-var(--card))/2-1rem)] " +
      "after:shrink-0 after:content-[''] after:w-[calc((100%-var(--card))/2-1rem)]",
    card: "snap-center",
  },
  // The page's margin (1.25rem): the first card starts where the heading above it does,
  // every card stops there, and the last one ends as far from the right edge
  left: {
    rail: "scroll-pl-5 before:shrink-0 before:content-[''] before:w-1 after:shrink-0 after:content-[''] after:w-1",
    card: "snap-start",
  },
};

/**
 * A row of cards a thumb swipes through sideways, each stopping at the same place on the
 * screen.
 *
 * The scrolling and the stopping are the browser's own (a scroll container with snap
 * points), so they have the momentum and the bounce the rest of the phone has and run
 * off the script's thread. Script only watches which card has come to rest, to move the
 * marks under the rail.
 */
const SnapRail = <T,>({ items, keyOf, label, cardWidth, rest = "middle", children, onActiveChange }: SnapRailProps<T>) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || typeof IntersectionObserver === "undefined") return;
    // A card counts as the one at rest once most of it is inside the rail
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root: rail, threshold: 0.6 },
    );
    rail.querySelectorAll("[data-index]").forEach((card) => watcher.observe(card));
    return () => watcher.disconnect();
  }, [items.length]);

  useEffect(() => { onActiveChange?.(active); }, [active, onActiveChange]);

  return (
    <div>
      <div
        ref={railRef}
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        // Sideways overscroll stays in the rail: at its end a swipe does not turn into the browser's "back"
        style={{ "--card": cardWidth } as CSSProperties}
        className={`flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scrollbar-hide pb-2 ${REST[rest].rail}`}
      >
        {items.map((item, index) => (
          <div
            key={keyOf(item)}
            data-index={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
            className={`w-[var(--card)] shrink-0 ${REST[rest].card}`}
          >
            {children(item, index)}
          </div>
        ))}
      </div>

      {/* Where in the row the thumb is. Only the colour changes, so nothing is laid out again. */}
      <div aria-hidden className="mt-7 flex justify-center gap-1.5">
        {items.map((item, index) => (
          <span
            key={keyOf(item)}
            className={`h-[3px] rounded-full transition-colors duration-200 ${
              index === active ? "w-6 bg-foreground" : "w-3 bg-foreground/15"
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default SnapRail;
