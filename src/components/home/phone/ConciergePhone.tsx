import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Send, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CONCIERGE_EXAMPLES } from "@/components/home/conciergeExamples";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { submitMessage } from "@/store/slices/assistantSlice";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import { pictureOf } from "@/lib/images";

const CARD_SHAPE = [4, 5] as const;
/** Half a phone's width, from an ordinary screen to a sharp one. */
const CARD_WIDTHS = [240, 320, 480, 640] as const;
const SIGNATURE_COUNT = 4;

/**
 * Where each of the four cards comes from as the page brings it into view: a little
 * towards the side it sits on, slightly tilted, an echo of the desktop page's scattered
 * cards. Little enough that a card and its name stay on the screen the whole way. (See
 * `.settle-in` in index.css: the browser ties the glide to the scroll position itself.)
 */
const FROM: Record<string, string>[] = [
  { "--from-x": "-6vw", "--from-rot": "-4deg" },
  { "--from-x": "6vw", "--from-rot": "4deg" },
  { "--from-x": "-6vw", "--from-rot": "3deg" },
  { "--from-x": "6vw", "--from-rot": "-3deg" },
];

/**
 * The scent concierge and the signature scents on a phone: one after the other, in the
 * page's own flow.
 *
 * The desktop page pins this part of the page and scrubs cards across it with the
 * scroll wheel. On a phone that held the page still under the thumb for a screen and a
 * half, moved by script a step behind the finger, with six panes of blurred glass
 * recomputed over the moving cards in every frame. Here the question box simply sits
 * above the four scents, and the only motion is the cards settling into their places.
 */
const ConciergePhone = () => {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.assistant.status);
  const products = useAppSelector((s) => s.products.items);
  const [input, setInput] = useState("");
  const busy = status === "loading";

  const send = (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setInput("");
    dispatch(submitMessage(question));
  };

  const signature = products.filter((p) => p.images?.[0] || p.image).slice(0, SIGNATURE_COUNT);

  return (
    <>
      <section className="relative overflow-hidden border-t border-border/60 px-5 pb-14 pt-16">
        {/* A warm glow behind the question, drawn as a gradient: no blur filter to compute */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_45%_at_50%_32%,hsl(var(--accent)/0.11),transparent_72%)]"
        />
        <div className="relative mx-auto max-w-md text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-1.5">
            <Sparkles size={13} className="text-accent" />
            <span className="text-[10px] font-body font-medium uppercase tracking-[0.25em] text-foreground/70">AI Scent Concierge</span>
          </div>
          <h2 className="mb-4 font-display text-[2.6rem] font-semibold leading-[1.04]">
            Find your <span className="italic">signature</span>
          </h2>
          <p className="mx-auto mb-7 max-w-xs font-body leading-relaxed text-muted-foreground">
            Tell me a mood, a memory, or a scent you love — I'll find the one for you from our collection.
          </p>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="relative">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. a smoky oud for winter"
              disabled={busy}
              aria-label="Describe the scent you want"
              enterKeyHint="send"
              // 16px text: anything smaller makes an iPhone zoom the page when the box is tapped
              className="h-14 rounded-2xl border-border bg-background pl-5 pr-16 text-base focus-visible:ring-1 focus-visible:ring-accent"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl bg-foreground text-background transition-transform duration-150 ease-out active:scale-95 disabled:opacity-40"
            >
              <Send size={17} />
            </button>
          </form>

          {/* One row that is swiped sideways: stacked, the four questions pushed the scents a third of a screen down */}
          <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto overscroll-x-contain scrollbar-hide px-5">
            {CONCIERGE_EXAMPLES.map((example) => (
              <button
                key={example}
                onClick={() => send(example)}
                className="shrink-0 whitespace-nowrap rounded-full border border-border bg-background px-4 py-2.5 text-[11px] font-body uppercase tracking-[0.12em] text-muted-foreground transition-transform duration-150 ease-out active:scale-[0.97] active:text-foreground"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </section>

      {signature.length > 0 && (
        <section className="px-4 pb-16">
          <div className="mb-8 text-center">
            <p className="mb-2 text-[10px] font-body font-medium uppercase tracking-[0.3em] text-accent">Featured</p>
            <h2 className="font-display text-4xl font-semibold">Signature Scents</h2>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8">
            {signature.map((product, index) => (
              <div key={product.id} className="settle-in relative" style={FROM[index] as CSSProperties}>
                <Link
                  to={`/product/${product.slug || product.id}`}
                  className="block transition-transform duration-150 ease-out active:scale-[0.98]"
                >
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-secondary">
                    <img
                      {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
                      sizes="46vw"
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold leading-tight">{product.name}</h3>
                  {product.price > 0 && (
                    <p className="mt-1 text-xs font-body text-muted-foreground">From ₹{product.price.toLocaleString("en-IN")}</p>
                  )}
                </Link>
                <AddToCartShortcut product={product} picture="aspect-[4/5]" />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};

export default ConciergePhone;
