import * as React from "react";

const MOBILE_BREAKPOINT = 768;
const PHONE_WIDTH = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

/**
 * True on a screen narrower than a tablet's: where the home page shows its phone
 * layouts instead of the pinned, scroll-scrubbed ones.
 *
 * Known from the first render on. It used to start as `false` and correct itself a
 * moment later, so a phone first drew (and fetched the pictures for) the desktop
 * layout and then swapped it out.
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(
    () => typeof window !== "undefined" && window.matchMedia(PHONE_WIDTH).matches,
  );

  React.useEffect(() => {
    const mql = window.matchMedia(PHONE_WIDTH);
    const onChange = () => setIsMobile(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}
