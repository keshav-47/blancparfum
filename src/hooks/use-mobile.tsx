import * as React from "react";

const MOBILE_BREAKPOINT = 768;
const PHONE_WIDTH = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

/**
 * Whether the screen fits a media query, now and after it changes. Known from the first
 * render on: a layout that corrects itself a moment later is drawn (and its pictures
 * fetched) twice.
 */
export function useMedia(query: string) {
  const [fits, setFits] = React.useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);

  React.useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setFits(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return fits;
}

/**
 * True on a screen narrower than a tablet's: where the home page shows its phone
 * layouts instead of the pinned, scroll-scrubbed ones.
 */
export const useIsMobile = () => useMedia(PHONE_WIDTH);
