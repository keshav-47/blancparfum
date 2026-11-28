import { useEffect, useState } from "react";
import { AlertCircle, Check, CheckCheck, Clock, Paperclip } from "lucide-react";
import { fetchAttachment } from "@/api/whatsappApi";
import { messageKindLabel, messageStatusLabel, messageTime } from "@/lib/whatsapp";
import type { WhatsAppMessage } from "@/types";

const StatusMark = ({ status }: { status: WhatsAppMessage["status"] }) => {
  if (status === "queued" || status === "sending") return <Clock size={11} aria-hidden />;
  if (status === "sent") return <Check size={12} aria-hidden />;
  if (status === "delivered") return <CheckCheck size={12} aria-hidden />;
  if (status === "read") return <CheckCheck size={12} className="text-sky-400" aria-hidden />;
  return null;
};

/** One message in a conversation: the customer's on the left, the store's on the right with how far it got. */
const MessageBubble = ({ message }: { message: WhatsAppMessage }) => {
  const fromStore = !message.fromCustomer;
  const failed = message.status === "failed";
  const kind = messageKindLabel(message.kind);

  // A picture is fetched only when someone asks to see it
  const [attachment, setAttachment] = useState<{ url: string; type: string } | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

  useEffect(() => () => { if (attachment) URL.revokeObjectURL(attachment.url); }, [attachment]);

  const showAttachment = async () => {
    setFetching(true);
    setFetchFailed(false);
    try {
      setAttachment(await fetchAttachment(message.id));
    } catch {
      setFetchFailed(true);
    } finally {
      setFetching(false);
    }
  };

  const bubble = failed
    ? "border border-destructive/40 bg-destructive/5 text-foreground rounded-br-md"
    : fromStore
      ? "bg-foreground text-background rounded-br-md"
      : "bg-secondary text-foreground rounded-bl-md";

  return (
    <div className={`flex ${fromStore ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 font-body ${bubble}`}>
        {kind && <p className="mb-1 text-[10px] uppercase tracking-[0.12em] opacity-60">{kind}</p>}
        <p className="whitespace-pre-line break-words text-sm leading-relaxed">{message.text}</p>

        {message.hasAttachment && (
          <div className="mt-2">
            {attachment ? (
              attachment.type.startsWith("image/") ? (
                <a href={attachment.url} target="_blank" rel="noopener noreferrer">
                  <img src={attachment.url} alt={fromStore ? "Sent by the store" : "Sent by the customer"} className="max-h-72 rounded-lg bg-white" />
                </a>
              ) : attachment.type.startsWith("audio/") ? (
                <audio controls src={attachment.url} className="max-w-full" />
              ) : attachment.type.startsWith("video/") ? (
                <video controls src={attachment.url} className="max-h-72 rounded-lg" />
              ) : (
                <a href={attachment.url} download className="inline-flex items-center gap-1.5 text-[12px] underline">
                  <Paperclip size={12} /> Save the file
                </a>
              )
            ) : (
              <button
                type="button"
                onClick={showAttachment}
                disabled={fetching}
                className="inline-flex items-center gap-1.5 text-[12px] underline disabled:opacity-60"
              >
                <Paperclip size={12} /> {fetching ? "Fetching…" : message.attachmentType?.startsWith("image/") ? "Show the picture" : fromStore ? "Open what was sent" : "Open what they sent"}
              </button>
            )}
            {fetchFailed && (
              <p className="mt-1 text-[11px] opacity-80">Could not fetch it. WhatsApp keeps pictures and files for 30 days.</p>
            )}
          </div>
        )}

        <p className={`mt-1 flex items-center gap-1 text-[10px] opacity-60 ${fromStore ? "justify-end" : ""}`}>
          {messageTime(message.at)}
          {fromStore && !failed && (
            <>
              <StatusMark status={message.status} />
              <span className="sr-only">{messageStatusLabel[message.status]}</span>
            </>
          )}
        </p>

        {failed && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-destructive">
            <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
            <span className="min-w-0 break-words">Not delivered. {message.problem}</span>
          </p>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
