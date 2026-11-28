import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import MessageBubble from "@/components/admin/whatsapp/MessageBubble";
import PicturePicker, { type PickedPicture } from "@/components/admin/whatsapp/PicturePicker";
import { fetchConversations, openConversation, sendReply, serverMessage } from "@/api/whatsappApi";
import { messageTime, timeLeftToAnswer } from "@/lib/whatsapp";
import { useToast } from "@/hooks/use-toast";
import type { WhatsAppConversation, WhatsAppThread } from "@/types";

const LIST_EVERY_MS = 20_000;
const THREAD_EVERY_MS = 10_000;
const LONGEST_REPLY = 1000;

interface Props {
  /** The conversation to show, as digits with the country code; null for the list alone. */
  phone: string | null;
  onOpen: (phone: string | null) => void;
  /** Called when the count of unread messages may have changed. */
  onRead: () => void;
}

/** What customers wrote to the store's WhatsApp number, and the place to answer them. */
const Inbox = ({ phone, onOpen, onRead }: Props) => {
  const { toast } = useToast();

  // undefined while loading for the first time
  const [conversations, setConversations] = useState<WhatsAppConversation[] | undefined>(undefined);
  const [thread, setThread] = useState<WhatsAppThread | null>(null);
  const [threadFailed, setThreadFailed] = useState(false);
  const [reply, setReply] = useState("");
  const [picture, setPicture] = useState<PickedPicture | null>(null);
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => {
    fetchConversations().then(setConversations).catch(() => setConversations((known) => known ?? []));
  }, []);

  useEffect(() => {
    loadList();
    const timer = window.setInterval(loadList, LIST_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [loadList]);

  // The open conversation is read again every few seconds: a customer who is answered tends to answer back
  useEffect(() => {
    setThread(null);
    setThreadFailed(false);
    setReply("");
    setPicture(null);
    if (!phone) return;

    let cancelled = false;
    const load = (first: boolean) => {
      openConversation(phone)
        .then((opened) => {
          if (cancelled) return;
          setThread(opened);
          if (first) { loadList(); onRead(); }
        })
        .catch(() => { if (!cancelled && first) setThreadFailed(true); });
    };
    load(true);
    const timer = window.setInterval(() => load(false), THREAD_EVERY_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [phone, loadList, onRead]);

  const messageCount = thread?.messages.length ?? 0;
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: "end" });
  }, [messageCount, phone]);

  const send = async () => {
    const text = reply.trim();
    if (!thread || (!text && !picture)) return;
    setSending(true);
    try {
      const sent = await sendReply(thread.phone, text, picture);
      setThread((open) => (open && open.phone === thread.phone ? { ...open, messages: [...open.messages, sent] } : open));
      setReply("");
      setPicture(null);
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The reply could not be sent. Please try again.", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const timeLeft = thread ? timeLeftToAnswer(thread.canAnswerUntil) : null;

  const list = (
    <div className={`${phone ? "hidden md:block" : ""} md:border-r md:border-border overflow-y-auto`} data-lenis-prevent>
      {conversations === undefined ? (
        <p className="p-5 text-sm text-muted-foreground font-body">Loading…</p>
      ) : conversations.length === 0 ? (
        <div className="p-6 text-center">
          <MessageCircle size={22} strokeWidth={1.5} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm font-body">No conversations yet.</p>
          <p className="mt-1 text-[12px] text-muted-foreground font-body leading-relaxed">
            When a customer replies to one of your messages or writes to the store's number, it shows here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {conversations.map((conversation) => (
            <li key={conversation.phone}>
              <button
                type="button"
                onClick={() => onOpen(conversation.phone)}
                aria-current={conversation.phone === phone ? "true" : undefined}
                className={`w-full px-4 py-3.5 text-left transition-colors hover:bg-secondary/50 ${conversation.phone === phone ? "bg-secondary" : ""}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`min-w-0 truncate text-sm font-body ${conversation.unread > 0 ? "font-semibold" : "font-medium"}`}>
                    {conversation.name || conversation.number}
                  </p>
                  <p className="flex-shrink-0 text-[10px] text-muted-foreground font-body">{messageTime(conversation.lastAt)}</p>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className={`min-w-0 truncate text-[12px] font-body ${conversation.unread > 0 ? "text-foreground" : "text-muted-foreground"}`}>
                    {conversation.lastFromCustomer ? "" : "You: "}{conversation.lastText}
                  </p>
                  {conversation.unread > 0 && (
                    <span className="flex-shrink-0 rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-body font-medium leading-none text-background">
                      {conversation.unread}
                    </span>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const open = !phone ? (
    <div className="hidden md:flex items-center justify-center p-8 text-sm text-muted-foreground font-body">
      Choose a conversation to read it.
    </div>
  ) : threadFailed ? (
    <div className="flex flex-col items-center justify-center gap-3 p-8">
      <p className="text-sm text-muted-foreground font-body">This conversation could not be loaded.</p>
      <Button variant="outline" size="sm" onClick={() => onOpen(null)}>Back to the list</Button>
    </div>
  ) : !thread ? (
    <div className="flex items-center justify-center p-8 text-sm text-muted-foreground font-body">Loading…</div>
  ) : (
    <div className="flex min-h-0 flex-col">
      <div className="flex items-start gap-3 border-b border-border px-4 py-3">
        <button
          type="button"
          onClick={() => onOpen(null)}
          aria-label="Back to all conversations"
          className="mt-0.5 text-muted-foreground hover:text-foreground md:hidden"
        >
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-body font-medium">{thread.name || thread.number}</p>
          <p className="text-[11px] text-muted-foreground font-body">
            {[
              thread.name ? thread.number : null,
              thread.hasAccount ? "Has an account" : "No account",
              thread.askedToStop
                ? "Answered STOP: no messages unless they write first"
                : thread.hasAccount && !thread.getsOffers ? "Answered STOP to offers" : null,
            ].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-4" data-lenis-prevent>
        {thread.messages.map((message) => <MessageBubble key={message.id} message={message} />)}
        <div ref={bottom} />
      </div>

      <div className="border-t border-border p-3">
        {timeLeft ? (
          <>
            <div className="flex items-end gap-2">
              <PicturePicker picture={picture} onChange={setPicture} disabled={sending} label="Add a picture to your reply" />
              <Textarea
                value={reply}
                onChange={(e) => setReply(e.target.value.slice(0, LONGEST_REPLY))}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }}
                rows={2}
                placeholder={picture ? "Add a line under the picture, or send it as it is" : "Write a reply"}
                aria-label="Your reply"
                className="min-h-0 flex-1 resize-none font-body text-sm placeholder:text-muted-foreground/50"
              />
              <Button onClick={send} disabled={sending || (!reply.trim() && !picture)} className="h-10 gap-2 rounded-full px-5 text-[11px] uppercase tracking-[0.13em] font-body font-medium">
                <Send size={13} /> {sending ? "Sending" : "Send"}
              </Button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground font-body">
              Free to send. You can answer in your own words for another {timeLeft}; the time starts again whenever they write.
            </p>
          </>
        ) : (
          <p className="text-[12px] text-muted-foreground font-body leading-relaxed">
            More than 24 hours have passed since this customer last wrote, and WhatsApp only delivers a free reply within that time.
            To write to them about an order, open the order and use its WhatsApp box.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="grid h-[70vh] min-h-[420px] grid-cols-1 overflow-hidden rounded-xl border border-border md:grid-cols-[300px_minmax(0,1fr)]">
      {list}
      <div className={`${phone ? "grid" : "hidden md:grid"} min-h-0 grid-rows-1`}>{open}</div>
    </div>
  );
};

export default Inbox;
