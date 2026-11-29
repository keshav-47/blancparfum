import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef } from "react";
import { useIsMobile } from "@/hooks/use-mobile";

interface TextRevealProps {
  children: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  delay?: number;
  by?: "word" | "line";
}

/**
 * A heading that rises into place the first time it is scrolled into view: word by word
 * on a desktop.
 *
 * On a phone it comes in as one piece. Word by word means a moving box per word, each
 * behind its own clipping edge, and a heading that is still assembling itself while a
 * thumb scrolls past it. Someone who asked for less motion gets the heading as it is.
 */
const TextReveal = ({ children, className, as: Tag = "h2", delay = 0, by = "word" }: TextRevealProps) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.5 });
  const phone = useIsMobile();
  const reduce = useReducedMotion();

  if (reduce) {
    return <Tag ref={ref} className={className}>{children}</Tag>;
  }

  if (phone) {
    return (
      <Tag ref={ref} className={className}>
        <motion.span
          className="block"
          initial={{ opacity: 0, y: 12 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.35, delay: Math.min(delay, 0.1), ease: [0.23, 1, 0.32, 1] }}
        >
          {children}
        </motion.span>
      </Tag>
    );
  }

  if (by === "line") {
    return (
      <Tag ref={ref} className={className}>
        <motion.span
          className="block"
          initial={{ clipPath: "inset(0 0 100% 0)", opacity: 0 }}
          animate={isInView ? { clipPath: "inset(0 0 0% 0)", opacity: 1 } : {}}
          transition={{ duration: 0.8, delay, ease: [0.77, 0, 0.175, 1] }}
        >
          {children}
        </motion.span>
      </Tag>
    );
  }

  const words = children.split(" ");

  return (
    <Tag ref={ref} className={className}>
      {words.map((word, i) => (
        <span key={i} className="inline-block overflow-hidden mr-[0.25em]">
          <motion.span
            className="inline-block"
            initial={{ y: "100%", opacity: 0 }}
            animate={isInView ? { y: "0%", opacity: 1 } : {}}
            transition={{
              duration: 0.5,
              delay: delay + i * 0.06,
              ease: [0.21, 0.47, 0.32, 0.98],
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
};

export default TextReveal;
