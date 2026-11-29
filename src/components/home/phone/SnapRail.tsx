import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

interface SnapRailProps<T> {
  items: T[];
  keyOf: (item: T) => string;
  /** What the rail is, for someone who cannot see it: "Collections". */
  label: string;
  /** How wide one card is, as CSS: "min(78vw, 340px)". */
  cardWidth: string;
  children: (item: T, index: number) => ReactNode;
  /** Told which card is in the middle, whenever that changes. */
  onActiveChange?: (index: number) => void;
}

const SPACERS =
  "before:shrink-0 before:content-[''] before:w-[calc((100%-var(--card))/2-1rem)] " +
  "after:shrink-0 after:content-[''] after:w-[calc((100%-var(--card))/2-1rem)]";

/**
 * A row of cards a thumb swipes through sideways, each stopping in the middle of the
 * screen.
 *
 * The scrolling and the stopping are the browser's own (a scroll container with snap
 * points), so they have the momentum and the bounce the rest of the phone has and run
 * off the script's thread. Script only watches which card is in the middle, to move the
 * marks under the rail.
 */
const SnapRail = <T,>({ items, keyOf, label, cardWidth, children, onActiveChange }: SnapRailProps<T>) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || typeof IntersectionObserver === "undefined") return;
    // A card counts as the one in the middle once most of it is inside the rail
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
        // Before the first card and after the last stands an empty piece as wide as what is
        // left of the rail beside a card (less the gap), so those two come to rest in the
        // middle like every other one. Empty pieces and not padding: padding at the far end
        // of a sideways scroller is left out by some browsers, older iPhones among them.
        // Sideways overscroll stays in the rail: at its end a swipe does not turn into the browser's "back".
        style={{ "--card": cardWidth } as CSSProperties}
        className={`flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scrollbar-hide pb-2 ${SPACERS}`}
      >
        {items.map((item, index) => (
          <div
            key={keyOf(item)}
            data-index={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
            className="w-[var(--card)] shrink-0 snap-center"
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
