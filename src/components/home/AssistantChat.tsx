import { useState, useRef, useEffect, useCallback } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, X, Plus, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { submitMessage, resetChat, closeChat } from "@/store/slices/assistantSlice";
import AssistantMessageList from "./AssistantMessageList";
import AssistantProductResults from "./AssistantProductResults";
import AssistantActionBar from "./AssistantActionBar";
import ConciergeAvatar from "./concierge/ConciergeAvatar";

/** Things to ask, offered as one-tap examples. */
const SUGGESTIONS = [
  "Something fresh for summer",
  "A warm oud for evenings",
  "Like Dior Sauvage",
  "A gift under ₹3000",
  "Long-lasting & unisex",
];

/**
 * Full-screen conversational concierge. Mounts as a fixed overlay the moment
 * the first message is sent. Owns its own scroll area (data-lenis-prevent so the
 * global Lenis smooth-scroll doesn't swallow the wheel and to lock the page behind).
 */
const AssistantChat = () => {
  const dispatch = useAppDispatch();
  const { messages, status, lastProductIds, pendingAction } = useAppSelector((s) => s.assistant);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wasNearBottom = useRef(true);
  const reduce = useReducedMotion();

  const send = (text: string) => {
    const t = text.trim();
    if (!t || status === "loading") return;
    setInput("");
    wasNearBottom.current = true; // their own send always scrolls to the reply
    dispatch(submitMessage(t));
  };

  // Track whether the user is near the bottom so new turns / results don't yank
  // them down if they scrolled up to re-read earlier messages.
  const handleScroll = () => {
    const el = scrollRef.current;
    if (el) wasNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  // Pin to the bottom for new turns (smooth) — only when already near the bottom.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && wasNearBottom.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, status, lastProductIds, pendingAction]);

  // As the assistant reply streams in word-by-word, keep it pinned — but only if
  // the user is already near the bottom (don't yank them if they scrolled up).
  const onStreamReveal = useCallback(() => {
    const el = scrollRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  // Focus the input when the concierge opens.
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(t);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 28 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      data-lenis-prevent
      className="fixed inset-0 z-[80] flex flex-col bg-background"
    >
      {/* Header */}
      <motion.header
        initial={reduce ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex items-center justify-between px-4 sm:px-6 md:px-10 h-16 border-b border-border"
      >
        <div className="flex items-center gap-3">
          <ConciergeAvatar size={36} />
          <div>
            <p className="font-display text-lg font-semibold leading-tight">BLANC Concierge</p>
            <p className="font-body text-xs text-muted-foreground">AI scent guide</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => dispatch(resetChat())}
            className="hidden h-10 items-center gap-2 rounded-full border border-border px-4 font-body text-[13px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground sm:flex"
          >
            <Plus size={16} strokeWidth={1.5} /> New chat
          </button>
          <button
            onClick={() => dispatch(closeChat())}
            aria-label="Close concierge"
            className="-mr-2 flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          >
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>
      </motion.header>

      {/* Scrollable conversation */}
      <div ref={scrollRef} onScroll={handleScroll} className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
        <div className="max-w-2xl mx-auto py-6 md:py-8">
          {messages.length === 0 && (
            <p className="max-w-md font-body leading-relaxed text-muted-foreground">
              Tell me a mood, a memory or a scent you love, and I'll suggest fragrances from our collection.
            </p>
          )}
          <AssistantMessageList onStreamReveal={onStreamReveal} />
          {/* While the concierge is "typing", hide the previous turn's product cards
              and action card — otherwise they dangle below the loading indicator.
              They re-render (fresh) under the new reply once it arrives. */}
          {status !== "loading" && (
            <>
              <AssistantProductResults />
              <AssistantActionBar />
            </>
          )}
        </div>
      </div>

      {/* Composer */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.14, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 border-t border-border px-4 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3"
      >
        <div className="max-w-2xl mx-auto">
          <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {SUGGESTIONS.map((s, i) => (
              <motion.button
                key={s}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.05, duration: 0.3 }}
                onClick={() => send(s)}
                disabled={status === "loading"}
                className="h-10 shrink-0 whitespace-nowrap rounded-full border border-border bg-background px-4 font-body text-[13px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
              >
                {s}
              </motion.button>
            ))}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="relative"
          >
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a scent, size, or gift…"
              disabled={status === "loading"}
              aria-label="Message the concierge"
              enterKeyHint="send"
              className="h-14 rounded-full border-border bg-background pl-6 pr-16 text-base focus-visible:border-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            <button
              type="submit"
              disabled={status === "loading" || !input.trim()}
              aria-label="Send"
              className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-30"
            >
              {status === "loading" ? <Loader2 size={18} strokeWidth={1.5} className="animate-spin" /> : <ArrowRight size={18} strokeWidth={1.5} />}
            </button>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AssistantChat;
