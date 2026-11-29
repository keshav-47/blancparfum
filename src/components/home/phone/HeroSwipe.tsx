import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { heroSlides, shopAddressFor, SLIDE_MS } from "@/components/home/heroSlides";
import { FETCH_FIRST, pictureOf } from "@/lib/images";

/** A phone held upright. The pictures are asked for already cut to it, so none of what arrives is cropped away. */
const UPRIGHT = [9, 16] as const;
/** From a small phone to a large, sharp one. */
const WIDTHS = [480, 640, 828, 1080] as const;

/**
 * The home page's opening pictures on a phone: swiped through with a thumb.
 *
 * Each slide follows the finger and carries on with the speed it was let go with; from
 * the last one a swipe leads on to the first. Left alone the slides change by
 * themselves, except while a finger rests on them, while they are scrolled out of
 * sight, and for someone who asked their phone for less motion.
 *
 * Nothing here is tied to the page's scroll position: the desktop layout's drifting
 * picture is worked out in script from it, and on a touch screen that always runs a
 * step behind the finger.
 */
const HeroSwipe = () => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [viewportRef, carousel] = useEmblaCarousel({ loop: true, duration: 28 });
  const [current, setCurrent] = useState(0);
  const [held, setHeld] = useState(false);
  const [inSight, setInSight] = useState(true);

  useEffect(() => {
    if (!carousel) return;
    const select = () => setCurrent(carousel.selectedScrollSnap());
    const press = () => setHeld(true);
    const release = () => setHeld(false);
    // "settle" as well as "pointerUp": however a touch ends, once the slides have come to rest nothing is holding them
    carousel.on("select", select).on("pointerDown", press).on("pointerUp", release).on("settle", release);
    return () => { carousel.off("select", select).off("pointerDown", press).off("pointerUp", release).off("settle", release); };
  }, [carousel]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(([entry]) => setInSight(entry.isIntersecting), { threshold: 0.35 });
    watcher.observe(section);
    return () => watcher.disconnect();
  }, []);

  const playing = !reduce && !held && inSight;

  // A slide's time starts over when the slide changes (so one swiped to by hand gets its
  // full time) and when the slides start playing again after a pause. The line that
  // shows the time left is redrawn from empty at the same moments: `turn` names each start.
  const [resumed, setResumed] = useState(0);
  useEffect(() => { if (playing) setResumed((times) => times + 1); }, [playing]);
  const turn = `${current}:${resumed}`;

  useEffect(() => {
    if (!carousel || !playing) return;
    const timer = window.setInterval(() => { if (!document.hidden) carousel.scrollNext(); }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [carousel, playing, turn]);

  return (
    // svh: the height of the screen with the browser's bars showing, so nothing of the first screen sits under them
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Featured"
      className="relative h-[100svh] min-h-[540px] w-full overflow-hidden bg-foreground"
    >
      <div ref={viewportRef} className="h-full overflow-hidden">
        {/* touch-pan-y: an up or down swipe stays the page's; a sideways one is the carousel's */}
        <div className="flex h-full touch-pan-y">
          {heroSlides.map((slide, index) => {
            const Title = index === 0 ? "h1" : "h2";
            return (
              <div
                key={slide.label}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${heroSlides.length}`}
                className="relative h-full min-w-0 shrink-0 grow-0 basis-full"
              >
                <img
                  {...pictureOf(slide.image, WIDTHS, UPRIGHT)}
                  sizes="100vw"
                  alt=""
                  // The first picture is what a visitor waits for; the others can come after it
                  loading={index === 0 ? "eager" : "lazy"}
                  {...(index === 0 ? FETCH_FIRST : null)}
                  decoding="async"
                  draggable={false}
                  className="absolute inset-0 h-full w-full select-none object-cover"
                />
                {/* Dark only where the words are, so the picture keeps its colour */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15" />

                <div className="absolute inset-x-0 bottom-0 px-5 pb-[5.5rem]">
                  <p className="mb-3 text-[11px] font-body font-medium uppercase tracking-[0.3em] text-white/70">
                    {slide.label}
                  </p>
                  <Title className="mb-7 whitespace-pre-line font-display text-[3.4rem] font-semibold leading-[0.95] text-white">
                    {slide.title}
                  </Title>
                  <button
                    onClick={() => navigate(shopAddressFor(slide))}
                    className="inline-flex h-12 items-center gap-3 rounded-full border border-white/50 bg-white/10 px-7 text-[11px] font-body font-medium uppercase tracking-[0.25em] text-white transition-transform duration-150 ease-out active:scale-[0.97]"
                  >
                    {slide.cta}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Which slide is showing, and how long it has left. Each mark is a thumb-sized button. */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex gap-2 px-5 pb-5">
        {heroSlides.map((slide, index) => (
          <button
            key={slide.label}
            onClick={() => carousel?.scrollTo(index)}
            aria-label={`Show ${slide.label}`}
            aria-current={index === current}
            className="relative h-11 w-14"
          >
            <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 overflow-hidden rounded-full bg-white/30">
              {index === current && (
                reduce
                  ? <span className="absolute inset-0 bg-white" />
                  : (
                    <span
                      key={turn}
                      className="fill-across absolute inset-0 bg-white"
                      style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: playing ? "running" : "paused" }}
                    />
                  )
              )}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};

export default HeroSwipe;
