import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { heroSlides as slides, shopAddressFor, SLIDE_MS } from "@/components/home/heroSlides";
import { FETCH_FIRST, pictureOf } from "@/lib/images";

/** The picture fills the window: from a tablet's width to a wide desktop's. */
const WIDTHS = [828, 1080, 1440, 1920] as const;

// Tablets and desktops only: a phone shows HeroSwipe instead (see pages/Index.tsx).
const HeroCarousel = () => {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);

  // Scroll-linked parallax as the hero scrolls out of view.
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const imageScale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [1, 1.2]);
  const imageY = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["0%", "8%"]);
  const contentY = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["0%", "-45%"]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.5], reduce ? [1, 1] : [1, 0]);

  useEffect(() => {
    const timer = setInterval(() => setCurrent((c) => (c + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <section ref={sectionRef} className="relative h-screen w-full overflow-hidden bg-foreground">
      {/* Background image — scroll parallax wrapper (scale provides overscan so the drift never reveals an edge) */}
      <motion.div style={{ scale: imageScale, y: imageY }} className="absolute inset-0 will-change-transform">
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.4, ease: [0.25, 0.1, 0.25, 1] }}
            className="absolute inset-0"
          >
            <img
              {...pictureOf(slides[current].image, WIDTHS)}
              sizes="100vw"
              alt={slides[current].title}
              {...(current === 0 ? FETCH_FIRST : null)}
              decoding="async"
              className="w-full h-full object-cover"
            />
          </motion.div>
        </AnimatePresence>
      </motion.div>
      {/* Dark only where the words are, so the picture keeps its colour */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />

      {/* Content - bottom left aligned, drifts up + fades on scroll */}
      <motion.div style={{ y: contentY, opacity: contentOpacity }} className="absolute inset-0 flex items-end">
        <div className="page-width pb-28">
          <AnimatePresence mode="wait">
            <motion.div
              key={current}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
              className="max-w-xl"
            >
              {/* Headline — masked per-line rise */}
              <h1 className="font-display text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-semibold text-white leading-[0.95] mb-8 whitespace-pre-line break-words">
                {slides[current].title.split("\n").map((line, i) => (
                  <span key={i} className="block overflow-hidden">
                    <motion.span
                      className="block"
                      initial={{ y: "110%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 0.9, delay: 0.4 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {line}
                    </motion.span>
                  </span>
                ))}
              </h1>
              <Button size="pill" onClick={() => navigate(shopAddressFor(slides[current]))} className="bg-white text-foreground hover:bg-white/85">
                {slides[current].cta}
              </Button>
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Which slide is showing, and how long it has left: the same marks as on a phone */}
      <div className="absolute inset-x-0 bottom-8 z-10">
        <div className="page-width flex gap-2">
          {slides.map((slide, i) => (
            <button
              key={slide.label}
              onClick={() => setCurrent(i)}
              aria-label={`Show ${slide.label}`}
              aria-current={i === current}
              className="relative h-10 w-14"
            >
              <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 overflow-hidden rounded-full bg-white/35">
                {i === current && <span className="fill-across absolute inset-0 bg-white" style={{ animationDuration: `${SLIDE_MS}ms` }} />}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HeroCarousel;
