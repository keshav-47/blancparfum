import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { pictureOf, type Aspect } from "@/lib/images";

interface ImageRevealProps {
  src: string;
  alt: string;
  className?: string;
  direction?: "center" | "left" | "bottom";
  delay?: number;
  /** The shape of the box the picture fills, so it can be asked for already cut to it. */
  aspect?: Aspect;
  /** How wide the box is on screen, for the browser's choice of size. */
  sizes?: string;
}

const clipPaths = {
  center: { hidden: "inset(40% 40% 40% 40%)", visible: "inset(0% 0% 0% 0%)" },
  left: { hidden: "inset(0 100% 0 0)", visible: "inset(0 0% 0 0)" },
  bottom: { hidden: "inset(100% 0 0 0)", visible: "inset(0% 0 0 0)" },
};

const WIDTHS = [320, 480, 640, 828, 1080] as const;

/**
 * A picture that is uncovered the first time it is scrolled into view: wiped open on a
 * desktop.
 *
 * The wipe moves a clipping edge across the picture, which makes the browser redraw the
 * picture in every frame for over a second. A phone does that slowly and visibly, so
 * there the picture fades in and settles from slightly large: two things a phone's
 * graphics chip does without redrawing anything. Someone who asked for less motion gets
 * the picture as it is.
 */
const ImageReveal = ({ src, alt, className = "", direction = "center", delay = 0, aspect, sizes = "(min-width: 768px) 45vw, 92vw" }: ImageRevealProps) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const phone = useIsMobile();
  const reduce = useReducedMotion();
  const picture = pictureOf(src, WIDTHS, aspect);

  if (reduce) {
    return (
      <div ref={ref} className={`overflow-hidden ${className}`}>
        <img {...picture} sizes={sizes} alt={alt} className="w-full h-full object-cover" loading="lazy" decoding="async" />
      </div>
    );
  }

  if (phone) {
    return (
      <motion.div
        ref={ref}
        className={`overflow-hidden ${className}`}
        initial={{ opacity: 0 }}
        animate={isInView ? { opacity: 1 } : {}}
        transition={{ duration: 0.4, delay: Math.min(delay, 0.1), ease: [0.23, 1, 0.32, 1] }}
      >
        <motion.img
          {...picture}
          sizes={sizes}
          alt={alt}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          initial={{ scale: 1.06 }}
          animate={isInView ? { scale: 1 } : {}}
          transition={{ duration: 0.6, delay: Math.min(delay, 0.1), ease: [0.23, 1, 0.32, 1] }}
        />
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={ref}
      className={`overflow-hidden ${className}`}
      initial={{ clipPath: clipPaths[direction].hidden }}
      animate={isInView ? { clipPath: clipPaths[direction].visible } : {}}
      transition={{ duration: 1.2, delay, ease: [0.77, 0, 0.175, 1] }}
    >
      <motion.img
        {...picture}
        sizes={sizes}
        alt={alt}
        className="w-full h-full object-cover"
        loading="lazy"
        decoding="async"
        initial={{ scale: 1.2 }}
        animate={isInView ? { scale: 1 } : {}}
        transition={{ duration: 1.6, delay, ease: [0.33, 1, 0.68, 1] }}
      />
    </motion.div>
  );
};

export default ImageReveal;
