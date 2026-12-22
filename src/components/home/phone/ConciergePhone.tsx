import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CONCIERGE_EXAMPLES } from "@/components/home/conciergeExamples";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { submitMessage } from "@/store/slices/assistantSlice";
import AddToCartShortcut from "@/components/AddToCartShortcut";
import { rupees } from "@/lib/fragrance";
import { CARD_SHAPE, pictureOf } from "@/lib/images";

/** Half a phone's width, from an ordinary screen to a sharp one. */
const CARD_WIDTHS = [240, 320, 480, 640] as const;
const SIGNATURE_COUNT = 4;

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
      <section className="overflow-hidden px-4 pb-16 pt-16">
        <div className="mx-auto max-w-md">
          <h2 className="title-section">Find your signature scent</h2>
          <p className="mb-6 mt-2 font-body leading-relaxed text-muted-foreground">
            Describe a mood, a memory or a scent you love, and our AI concierge will suggest fragrances from the collection.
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
              className="h-14 rounded-full border-border bg-background pl-5 pr-16 text-base focus-visible:border-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-30"
            >
              <ArrowRight size={18} strokeWidth={1.5} />
            </button>
          </form>

          {/* One row that is swiped sideways: stacked, the four questions pushed the scents a third of a screen down */}
          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto overscroll-x-contain scrollbar-hide px-4">
            {CONCIERGE_EXAMPLES.map((example) => (
              <button
                key={example}
                onClick={() => send(example)}
                className="h-10 shrink-0 whitespace-nowrap rounded-full border border-border bg-background px-4 font-body text-[13px] text-muted-foreground active:text-foreground"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </section>

      {signature.length > 0 && (
        <section className="px-4 pb-16">
          <h2 className="title-section mb-6">Signature Scents</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8">
            {signature.map((product) => (
              <div key={product.id} className="settle-in relative">
                <Link
                  to={`/product/${product.slug || product.id}`}
                  className="block transition-transform duration-150 ease-out active:scale-[0.98]"
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-secondary">
                    <img
                      {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
                      sizes="46vw"
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>
                  <h3 className="mt-3 font-display text-[19px] font-medium leading-tight">{product.name}</h3>
                  {product.price > 0 && (
                    <p className="mt-1 font-body text-[13px] text-muted-foreground">From {rupees(product.price)}</p>
                  )}
                </Link>
                <AddToCartShortcut product={product} picture="aspect-[3/4]" />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};

export default ConciergePhone;
