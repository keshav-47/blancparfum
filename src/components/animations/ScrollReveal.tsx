import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: "up" | "down" | "left" | "right";
  distance?: number;
}

const directionMap = {
  up: (d: number) => ({ y: d, x: 0 }),
  down: (d: number) => ({ y: -d, x: 0 }),
  left: (d: number) => ({ x: d, y: 0 }),
  right: (d: number) => ({ x: -d, y: 0 }),
};

/** How far and how long a block travels on a phone: enough to be noticed, over before a thumb has moved on. */
const ON_A_PHONE = { distance: 12, duration: 0.35, longestDelay: 0.1 };

/**
 * Brings a block in the first time it is scrolled into view.
 *
 * On a phone the move is small, short and always upward: a page there is scrolled faster
 * than on a desk, and a block that takes most of a second to slide in from the side is
 * still on its way when the reader has passed it. Someone who asked for less motion gets
 * the block in place, unmoved.
 */
const ScrollReveal = ({ children, className, delay = 0, direction = "up", distance = 40 }: ScrollRevealProps) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.15 });
  const phone = useIsMobile();
  const reduce = useReducedMotion();

  if (reduce) {
    return <div ref={ref} className={className}>{children}</div>;
  }

  const from = phone ? directionMap.up(ON_A_PHONE.distance) : directionMap[direction](distance);

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, ...from }}
      animate={isInView ? { opacity: 1, x: 0, y: 0 } : {}}
      transition={{
        duration: phone ? ON_A_PHONE.duration : 0.7,
        delay: phone ? Math.min(delay, ON_A_PHONE.longestDelay) : delay,
        ease: phone ? [0.23, 1, 0.32, 1] : [0.21, 0.47, 0.32, 0.98],
      }}
    >
      {children}
    </motion.div>
  );
};

export default ScrollReveal;
