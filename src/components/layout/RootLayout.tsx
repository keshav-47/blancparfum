import { useState, useEffect } from "react";
import { useOutlet, useLocation, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion, type Variants } from "framer-motion";
import { ArrowUp } from "lucide-react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import AssistantChat from "@/components/home/AssistantChat";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { openChat, clearPendingAction, pushAssistantNote, continueChat } from "@/store/slices/assistantSlice";

/**
 * Persistent shell for all public routes. Navbar and Footer render once and
 * stay mounted, so the header is consistent across every page. Only the routed
 * content (the Outlet) cross-dissolves on navigation.
 *
 * Pure-opacity transition (no transform) so the fixed navbar isn't shifted by a
 * transform-based containing block.
 */
const pageVariants: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: 1, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } },
};

const RootLayout = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const outlet = useOutlet();
  const dispatch = useAppDispatch();
  const [showTop, setShowTop] = useState(false);
  const chatOpen = useAppSelector((s) => s.assistant.open);
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const reduce = useReducedMotion();

  // After a sign-in round-trip the Sign in button returns to "?concierge=open";
  // re-open the chat (the conversation is still in Redux — no reload happened).
  // Now that they're signed in, drop the stale "sign in" action button and greet
  // them so they can pick the flow back up. Strip the flag so it doesn't re-fire.
  useEffect(() => {
    if (searchParams.get("concierge") !== "open") return;
    dispatch(openChat());
    // Greet + re-drive the flow only when signed in (after the sign-in round-trip
    // auth is already set before we navigate here). Always strip the flag so it
    // can't re-open the chat on later navigations (incl. for a guest who backed
    // out of sign-in).
    if (isAuthenticated) {
      dispatch(clearPendingAction());
      dispatch(pushAssistantNote("You're signed in — welcome to BLANC PARFUM. ✨"));
      dispatch(continueChat());
    }
    const next = new URLSearchParams(searchParams);
    next.delete("concierge");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, dispatch, isAuthenticated]);
  // Image-led hero pages start at the top so the floating header overlays the
  // hero image. Content-led pages keep top room to clear the header.
  const hasFullBleedHero =
    location.pathname === "/" ||
    location.pathname === "/shop" ||
    location.pathname === "/about" ||
    location.pathname.startsWith("/collection/");

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Shared "floating 3D" surface for the corner buttons (raised, lifts + flips
  // to a dark fill on hover — like the "View all fragrances" button).
  const floatBtn =
    "group bg-white text-foreground border border-border ring-1 ring-inset ring-white/60 shadow-[0_10px_26px_-8px_rgba(0,0,0,0.3),0_3px_8px_-3px_rgba(0,0,0,0.14)] hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.38)] hover:bg-foreground hover:text-background hover:border-foreground hover:ring-0 active:scale-95 transition-[transform,box-shadow,background-color,color,border-color] duration-300";

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <Navbar />
      <main className={`flex-1 ${hasFullBleedHero ? "" : "pt-24"}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />

      {/* Back-to-top + concierge launcher — same light theme, appear together: side by side on a
          desktop, one above the other at the edge of a phone, clear of what is centred on the page */}
      <AnimatePresence>
        {showTop && !chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
            className="fixed bottom-5 right-4 z-[70] flex flex-col items-center gap-3 md:bottom-6 md:right-6 md:flex-row"
          >
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Back to top"
              className={`w-12 h-12 rounded-full flex items-center justify-center ${floatBtn}`}
            >
              <ArrowUp size={18} strokeWidth={2} />
            </button>
            <span className="relative inline-flex">
              {/* Soft gold "ping" halo so the launcher hints it's alive */}
              {!reduce && <span aria-hidden className="animate-halo absolute inset-0 rounded-full bg-accent/30" />}
              {/* On a phone: a circle the size of the one above it, with the mark in its middle, so
                  the two stand as a pair. (It used to keep the padding of the pill it is on a wider
                  screen: eight pixels wider than the arrow's circle, its mark off to one side.)
                  From a tablet's width up there is room for the words, and it is a pill beside the arrow. */}
              <button
                onClick={() => dispatch(openChat())}
                aria-label="Ask the scent concierge"
                className={`relative flex h-12 w-12 items-center justify-center rounded-full md:w-auto md:justify-start md:gap-2.5 md:pl-3 md:pr-5 ${floatBtn}`}
              >
                <img src="/brand-mark-96.png" alt="BLANC" width={93} height={96} className="h-6 w-6 md:h-7 md:w-7 object-contain transition duration-300 group-hover:brightness-0 group-hover:invert" />
                <span className="hidden md:inline text-[11px] font-body font-medium uppercase tracking-[0.18em]">Ask concierge</span>
              </button>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-screen concierge chat (global, any page) */}
      <AnimatePresence>{chatOpen && <AssistantChat key="global-chat" />}</AnimatePresence>
    </div>
  );
};

export default RootLayout;
