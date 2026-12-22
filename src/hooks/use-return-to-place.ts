import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** How far down each visit to a page was scrolled, by its entry in the browser's history. */
const places = new Map<string, number>();

/**
 * Puts a visitor who comes back to a long list where they left it.
 *
 * Every page opens at its top (ScrollToTop in App.tsx), which is right for a page one
 * arrives at. On the way back from a fragrance it meant finding one's place among fifty
 * again, each time.
 *
 * @param ready whether the list is on the page, so that there is a place to go back to
 */
export const useReturnToPlace = (ready: boolean) => {
  const location = useLocation();
  const cameBack = useNavigationType() === "POP";
  // The address of this page's own latest visit. While the page fades out the address
  // is already the next page's; that one's scrolling is not ours to write down.
  const own = useRef(location);
  if (location.pathname === own.current.pathname) own.current = location;

  useEffect(() => {
    const note = () => {
      if (window.location.pathname === own.current.pathname) places.set(own.current.key, window.scrollY);
    };
    window.addEventListener("scroll", note, { passive: true });
    return () => window.removeEventListener("scroll", note);
  }, []);

  const returned = useRef(!cameBack);
  useLayoutEffect(() => {
    if (!ready || returned.current) return;
    returned.current = true;
    const place = places.get(own.current.key);
    if (place) window.scrollTo(0, place);
  }, [ready]);
};
