import { useState, useRef, useEffect } from "react";
import { Send, Sparkles } from "lucide-react";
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
import { pictureOf } from "@/lib/images";
import type { Product } from "@/types";

// Each card's SCATTERED offset from its grid slot (vw/vh so it stays responsive).
// At rest the cards sit at these offsets — spread around the centred concierge;
// as you scroll they animate to 0 (their real grid slot) and rotate flat.
// One row of cards (like the reference's "Featured Drops"), so the grid fits the
// pinned stage and clears the heading. Each scatters to a corner around the
// concierge at rest, then flies into its slot.
const SCATTER = [
  { x: "-33vw", y: "-30vh", rot: -13, scale: 1.16 },
  { x: "33vw",  y: "-33vh", rot: 12,  scale: 1.2 },
  { x: "-34vw", y: "27vh",  rot: 8,   scale: 1.04 },
  { x: "34vw",  y: "29vh",  rot: -9,  scale: 1.08 },
];

const CrossCard = ({
  card,
  scatter,
  progress,
  reduce,
}: {
  card: Product;
  scatter: (typeof SCATTER)[number];
  progress: MotionValue<number>;
  reduce: boolean;
}) => {
  // Scatter → slot over the first ~80% of the scroll, then hold in the grid.
  const r = reduce ? { x: ["0vw", "0vw"], y: ["0vh", "0vh"], rot: [0, 0], sc: [1, 1] } : {
    x: [scatter.x, "0vw"], y: [scatter.y, "0vh"], rot: [scatter.rot, 0], sc: [scatter.scale, 1],
  };
  const x = useTransform(progress, [0, 0.82], r.x);
  const y = useTransform(progress, [0, 0.82], r.y);
  const rotate = useTransform(progress, [0, 0.82], r.rot);
  const scale = useTransform(progress, [0, 0.82], r.sc);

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
          style={{ x, y, rotate, scale, transformPerspective: 1200 }}
          className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-secondary will-change-transform"
        >
          <img
            {...pictureOf(card.images?.[0] || card.image, [320, 480, 640, 828], [4, 5])}
            sizes="(min-width: 1600px) 380px, 24vw"
            alt={card.name}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
        </motion.div>
        <div ref={capRef} style={{ opacity: 0 }} className="mt-3 text-left">
          <h4 className="font-display text-sm md:text-base truncate">{card.name}</h4>
          {card.price ? <p className="text-[11px] font-body text-muted-foreground mt-0.5">From ₹{card.price.toLocaleString("en-IN")}</p> : null}
        </div>
      </Link>
      {/* Travels with the picture: the same box, moved the same way */}
      <motion.div
        style={{ x, y, rotate, scale, transformPerspective: 1200 }}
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
        <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden border-t border-border/60 flex flex-col items-center justify-center gap-7 md:gap-12 px-4 sm:px-6 md:px-12 lg:px-20">
          {/* Ambient wash */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-secondary/30 via-transparent to-secondary/20" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[55vw] h-[55vw] max-w-[640px] max-h-[640px] rounded-full bg-accent/10 blur-[140px]" />

          {/* "Signature Scents" heading — in flow, centred together with the grid */}
          <div ref={headingRef} style={{ opacity: 0 }} className="relative z-20 shrink-0 text-center">
            <p className="text-[10px] font-body font-medium uppercase tracking-[0.3em] text-accent mb-2">Featured</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold">Signature Scents</h2>
          </div>

          {/* Product cards — scattered around the concierge, assembling into a row */}
          <div className="relative z-10 w-full max-w-[1600px]">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {cards.map((card, i) => (
                <CrossCard key={card.id} card={card} scatter={SCATTER[i]} progress={progress} reduce={reduce} />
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
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/70 backdrop-blur px-4 py-1.5 mb-6">
                <Sparkles size={13} className="text-accent" />
                <span className="text-[10px] font-body font-medium uppercase tracking-[0.25em] text-foreground/70">AI Scent Concierge</span>
              </div>
              <h1 className="font-display text-4xl md:text-6xl lg:text-7xl font-semibold leading-[1.04] mb-5">
                Find your <span className="italic">signature</span>
              </h1>
              <p className="font-body text-muted-foreground mb-8 max-w-md mx-auto leading-relaxed">
                Tell me a mood, a memory, or a scent you love — I'll find the one for you from our collection.
              </p>
              <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="relative max-w-xl mx-auto">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g. a smoky oud for winter evenings"
                  disabled={status === "loading"}
                  aria-label="Describe the scent you want"
                  className="h-16 rounded-2xl pl-5 pr-16 text-base bg-background/80 backdrop-blur-md border-border focus-visible:ring-1 focus-visible:ring-accent"
                />
                <button
                  type="submit"
                  disabled={status === "loading" || !input.trim()}
                  aria-label="Send"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-xl bg-foreground text-background flex items-center justify-center transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
                >
                  <Send size={17} />
                </button>
              </form>
              <div className="flex flex-wrap justify-center items-center gap-2 mt-5">
                <span className="text-[10px] font-body uppercase tracking-[0.22em] text-muted-foreground/60 mr-1">Try</span>
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => send(ex)}
                    className="text-[11px] font-body uppercase tracking-[0.12em] px-4 py-2 rounded-full bg-background/70 backdrop-blur border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors"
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
