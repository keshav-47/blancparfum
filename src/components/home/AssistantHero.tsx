import { useState, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  motion,
  useScroll,
  useTransform,
  useMotionValueEvent,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import { Input } from "@/components/ui/input";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { submitMessage } from "@/store/slices/assistantSlice";
import { CONCIERGE_EXAMPLES as EXAMPLES } from "@/components/home/conciergeExamples";
import { rupees } from "@/lib/fragrance";
import { pictureOf } from "@/lib/images";
import type { Product } from "@/types";

/** Between two cards, in pixels: the grid's gap-6. */
const GAP = 24;
// Where each of the four cards lies at first, seen from the middle of the stage: one towards
// each corner, clear of the concierge between them. As the page is scrolled they glide from
// there into a row and turn upright.
const SCATTER = [
  { x: -42, y: -27, rot: -6 },
  { x: 42, y: -25, rot: 6 },
  { x: -41, y: 27, rot: 5 },
  { x: 41, y: 28, rot: -5 },
];
const IN_PLACE = "calc(0vw + 0% + 0px)";

const CrossCard = ({
  card,
  index,
  progress,
  reduce,
}: {
  card: Product;
  index: number;
  progress: MotionValue<number>;
  reduce: boolean;
}) => {
  // Its place in the row, in cards from the middle, is taken back first: the corners are
  // measured from the middle of the stage, whatever the width of the window
  const scatter = SCATTER[index];
  const across = index - (SCATTER.length - 1) / 2;
  const from = reduce
    ? { x: IN_PLACE, y: "0vh", rotate: 0 }
    : { x: `calc(${scatter.x}vw + ${-across * 100}% + ${-across * GAP}px)`, y: `${scatter.y}vh`, rotate: scatter.rot };
  const x = useTransform(progress, [0, 0.82], [from.x, IN_PLACE]);
  const y = useTransform(progress, [0, 0.82], [from.y, "0vh"]);
  const rotate = useTransform(progress, [0, 0.82], [from.rotate, 0]);

  // Captions fade in only once the cards have (nearly) landed, and with them the cart
  // shortcut, which is not there to be reached before that: the concierge lies over the cards.
  const capRef = useRef<HTMLDivElement>(null);
  const shortcutRef = useRef<HTMLDivElement>(null);
  const capOpacity = useTransform(progress, [0.6, 0.86], [0, 1]);
  useMotionValueEvent(capOpacity, "change", (v) => {
    if (capRef.current) capRef.current.style.opacity = v.toFixed(3);
    if (shortcutRef.current) {
      shortcutRef.current.style.opacity = v.toFixed(3);
      shortcutRef.current.style.visibility = v > 0 ? "visible" : "hidden";
    }
  });

  return (
    <div className="relative">
      <Link to={`/product/${card.slug || card.id}`} className="group block">
        <motion.div
          style={{ x, y, rotate }}
          className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-secondary will-change-transform"
        >
          <img
            {...pictureOf(card.images?.[0] || card.image, [320, 480, 640, 828], [4, 5])}
            sizes="(min-width: 1280px) 262px, 20vw"
            alt={card.name}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </motion.div>
        <div ref={capRef} style={{ opacity: 0 }} className="mt-3">
          <h3 className="font-display text-[22px] font-medium leading-tight">{card.name}</h3>
          {card.price > 0 && <p className="mt-1 font-body text-sm text-muted-foreground">From {rupees(card.price)}</p>}
        </div>
      </Link>
      {/* Travels with the picture: the same box, moved the same way */}
      <motion.div
        style={{ x, y, rotate }}
        className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/5]"
      >
        <div ref={shortcutRef} style={{ opacity: 0, visibility: "hidden" }} className="relative h-full">
          <AddToCartShortcut product={card} picture="h-full" />
        </div>
      </motion.div>
    </div>
  );
};

const AssistantHero = () => {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.assistant.status);
  const products = useAppSelector((s) => s.products.items);
  const [input, setInput] = useState("");
  const trackRef = useRef<HTMLDivElement>(null);
  const conciergeRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();

  // RAW progress, no spring — a spring lags fast scrolls so late keyframes
  // (card landings, heading fade-in) could miss before the stage unpins.
  const { scrollYProgress: progress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });

  // Concierge: lifts + scales away as the cards assemble. Opacity is imperative
  // (an opacity MotionValue on a motion element collides with the page-transition
  // variant and crashes WAAPI); transforms are safe.
  const cScale = useTransform(progress, [0, 0.42], reduce ? [1, 1] : [1, 0.92]);
  const cY = useTransform(progress, [0, 0.42], reduce ? [0, 0] : [0, -48]);
  const cOpacity = useTransform(progress, [0.08, 0.42], [1, 0]);
  useMotionValueEvent(cOpacity, "change", (v) => {
    if (conciergeRef.current) {
      conciergeRef.current.style.opacity = v.toFixed(3);
      conciergeRef.current.style.pointerEvents = v < 0.2 ? "none" : "auto";
    }
  });
  // For someone who asked for less motion the cards stand in their row from the start, right
  // where the concierge is: they come in when it has gone
  const rowRef = useRef<HTMLDivElement>(null);
  const rowOpacity = useTransform(progress, [0.42, 0.6], reduce ? [0, 1] : [1, 1]);
  useMotionValueEvent(rowOpacity, "change", (v) => {
    if (rowRef.current) rowRef.current.style.opacity = v.toFixed(3);
  });
  // "Signature Scents" heading fades in as the grid forms.
  const hOpacity = useTransform(progress, [0.55, 0.85], [0, 1]);
  useMotionValueEvent(hOpacity, "change", (v) => {
    if (headingRef.current) headingRef.current.style.opacity = v.toFixed(3);
  });

  const send = (text: string) => {
    const t = text.trim();
    if (!t || status === "loading") return;
    setInput("");
    dispatch(submitMessage(t));
  };

  const cards = products.filter((p) => p.images?.[0] || p.image).slice(0, SCATTER.length);

  return (
    // Tablets and desktops only: a phone shows ConciergePhone instead (see pages/Index.tsx).
    <div ref={trackRef} className="relative" style={{ height: "220vh" }}>
        <div className="sticky top-16 flex h-[calc(100vh-4rem)] flex-col justify-center overflow-hidden border-t border-border/60">
          <div className="page-width relative z-10">
            <div ref={headingRef} style={{ opacity: 0 }}>
              <h2 className="title-section mb-7">Signature Scents</h2>
            </div>

            {/* The cards: towards the corners around the concierge at first, then a row */}
            <div ref={rowRef} style={{ opacity: reduce ? 0 : 1 }} className="grid grid-cols-4 gap-6">
              {cards.map((card, i) => (
                <CrossCard key={card.id} card={card} index={i} progress={progress} reduce={reduce} />
              ))}
            </div>
          </div>

            {/* Concierge — centred, fades + lifts as you scroll into the scents */}
            <motion.div
              ref={conciergeRef}
              style={{ scale: cScale, y: cY }}
              className="absolute inset-0 z-30 flex items-center justify-center px-4"
            >
            <div className="w-full max-w-2xl mx-auto text-center">
              <h2 className="font-display text-5xl font-semibold leading-tight lg:text-6xl">Find your signature scent</h2>
              <p className="mx-auto mb-8 mt-3 max-w-md font-body leading-relaxed text-muted-foreground">
                Describe a mood, a memory or a scent you love, and our AI concierge will suggest fragrances from the collection.
              </p>
              <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="relative max-w-xl mx-auto">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g. a smoky oud for winter evenings"
                  disabled={status === "loading"}
                  aria-label="Describe the scent you want"
                  className="h-14 rounded-full border-border bg-background pl-6 pr-16 text-base focus-visible:border-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
                />
                <button
                  type="submit"
                  disabled={status === "loading" || !input.trim()}
                  aria-label="Send"
                  className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-30"
                >
                  <ArrowRight size={18} strokeWidth={1.5} />
                </button>
              </form>
              <div className="flex flex-wrap justify-center items-center gap-2 mt-5">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => send(ex)}
                    className="h-10 rounded-full border border-border bg-background px-4 font-body text-[13px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
            </motion.div>
        </div>
      </div>
  );
};

export default AssistantHero;
