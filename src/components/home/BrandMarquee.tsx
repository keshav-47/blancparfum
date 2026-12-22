const phrases = [
  "Handcrafted in India",
  "Extrait de Parfum",
  "Rare Ingredients",
  "Small Batch",
  "Free Shipping",
  "Luxury Niche Perfumery",
  "Since 2024",
];

const fadeMask =
  "linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)";

// The strip moves by half its own length and starts over. For that not to show, it holds the
// words an even number of times, and half of it is wider than any window.
const BrandMarquee = () => (
  <section
    className="border-y border-border/50 py-4 overflow-hidden bg-secondary/30"
    style={{ maskImage: fadeMask, WebkitMaskImage: fadeMask }}
  >
    <div className="flex w-max animate-marquee whitespace-nowrap hover:[animation-play-state:paused] motion-reduce:animate-none">
      {[...phrases, ...phrases, ...phrases, ...phrases].map((p, i) => (
        <span
          key={i}
          className="mr-8 inline-flex items-center gap-8 font-body text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground sm:mr-12 sm:gap-12"
        >
          {p}
          <span className="h-1 w-1 rounded-full bg-foreground/25" />
        </span>
      ))}
    </div>
  </section>
);

export default BrandMarquee;
