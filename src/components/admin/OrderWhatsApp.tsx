import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import MessageBubble from "@/components/admin/whatsapp/MessageBubble";
import PicturePicker, { type PickedPicture } from "@/components/admin/whatsapp/PicturePicker";
import { fetchOrderChat, serverMessage, writeAboutOrder } from "@/api/whatsappApi";
import { timeLeftToAnswer } from "@/lib/whatsapp";
import { useToast } from "@/hooks/use-toast";
import type { Order, WhatsAppOrderChat } from "@/types";

const heading = "text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-body font-medium";
const hint = "text-[11px] text-muted-foreground font-body leading-relaxed";

/** A note inside the approved wording has to fit WhatsApp's limit for the whole message. */
const LONGEST_AS_TEXT = 1000;
const LONGEST_IN_A_TEMPLATE = 600;
const SHOWN_AT_FIRST = 4;

/** What the customer of one order has been told on WhatsApp, and a box to write to them about it. */
const OrderWhatsApp = ({ order }: { order: Order }) => {
  const { toast } = useToast();

  // undefined while loading, null when it could not be loaded
  const [chat, setChat] = useState<WhatsAppOrderChat | null | undefined>(undefined);
  const [note, setNote] = useState("");
  const [picture, setPicture] = useState<PickedPicture | null>(null);
  const [sending, setSending] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => {
    fetchOrderChat(order.id).then(setChat).catch(() => setChat((known) => known ?? null));
  }, [order.id]);

  // Reloads when the order moves on: shipping or cancelling it sends the customer a message
  useEffect(() => {
    load();
  }, [load, order.status, order.shipment?.status]);

  const send = async () => {
    const text = note.trim();
    // Inside the approved wording the note fills a blank, so it cannot be left empty even with a picture
    if (!text && !(picture && chat?.sendsAs === "TEXT")) return;
    setSending(true);
    try {
      const sent = await writeAboutOrder(order.id, text, picture);
      setChat((known) => (known ? { ...known, messages: [...known.messages, sent] } : known));
      setNote("");
      setPicture(null);
      toast({ title: "On its way to the customer" });
      // A moment later WhatsApp has said whether it took the message
      window.setTimeout(load, 2500);
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The message could not be sent. Please try again.", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  if (chat === undefined) return null;

  const messages = chat?.messages ?? [];
  const shown = showAll ? messages : messages.slice(-SHOWN_AT_FIRST);
  const timeLeft = chat ? timeLeftToAnswer(chat.canAnswerUntil) : null;
  const longest = chat?.sendsAs === "TEMPLATE" ? LONGEST_IN_A_TEMPLATE : LONGEST_AS_TEXT;

  return (
    <div className="rounded-xl border border-border p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className={`${heading} flex items-center gap-2`}>
          <MessageCircle size={14} /> WhatsApp
        </h3>
        {chat?.phone && (
          <Link to={`/admin/whatsapp?phone=${chat.phone}`} className="text-[11px] font-body text-muted-foreground underline hover:text-foreground">
            {chat.number}
          </Link>
        )}
      </div>

      {chat === null ? (
        <p className="text-sm text-muted-foreground font-body">The WhatsApp messages for this order could not be loaded.</p>
      ) : (
        <>
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground font-body">Nothing has been sent to this customer on WhatsApp yet.</p>
          ) : (
            <div className="space-y-2.5">
              {messages.length > shown.length && (
                <button type="button" onClick={() => setShowAll(true)} className="text-[11px] font-body text-muted-foreground underline hover:text-foreground">
                  Show {messages.length - shown.length} earlier
                </button>
              )}
              {shown.map((message) => <MessageBubble key={message.id} message={message} />)}
            </div>
          )}

          <div className="mt-4 border-t border-border pt-4">
            {chat.sendsAs ? (
              <>
                <div className="flex items-end gap-2">
                  <PicturePicker picture={picture} onChange={setPicture} disabled={sending} label="Add a picture to this message" />
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, longest))}
                    rows={2}
                    placeholder="Write to the customer about this order"
                    aria-label="Message about this order"
                    className="min-h-0 flex-1 resize-none font-body text-sm placeholder:text-muted-foreground/50"
                  />
                  <Button onClick={send} disabled={sending || (!note.trim() && !(picture && chat.sendsAs === "TEXT"))} className="h-10 gap-2 rounded-full px-5 text-[11px] uppercase tracking-[0.13em] font-body font-medium">
                    <Send size={13} /> {sending ? "Sending" : "Send"}
                  </Button>
                </div>
                <p className={`${hint} mt-1.5`}>
                  {chat.sendsAs === "TEXT"
                    ? `Goes out as you write it, free of charge: this customer wrote to the store within the last 24 hours${timeLeft ? ` (${timeLeft} left)` : ""}.`
                    : `Goes out inside the approved wording: "Hello ${order.customerName?.split(" ")[0] || "there"}, here is a message from BLANC PARFUM about your order #${order.id.substring(0, 8).toUpperCase()}: … You can reply to this message if you need anything." Keep it to one paragraph.`}
                </p>
                {picture && chat.sendsAs === "TEMPLATE" && (
                  <p className={`${hint} mt-1`}>
                    The picture goes on top of that wording, so write the note too. WhatsApp must have approved the wording with a picture (WhatsApp, then Setup).
                  </p>
                )}
              </>
            ) : (
              <p className={hint}>{chat.whyNot}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default OrderWhatsApp;
