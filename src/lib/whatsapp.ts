import { differenceInMinutes, format, isToday, isValid, isYesterday, parseISO } from "date-fns";
import type { WhatsAppMessage, WhatsAppTemplateForm } from "@/types";

/** The inbox announces this on the window when a customer's message was read, and the sidebar counts again. */
export const UNREAD_MAY_HAVE_CHANGED = "bp:whatsapp-unread";

/** "+919876543210" or "919876543210" as "+91 98765 43210"; anything else as it came. */
export const numberForReading = (phone: string | null | undefined): string => {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  return phone ?? "";
};

/** When a message was sent, the way a chat shows it: "4:10 pm", "Yesterday, 4:10 pm", "2 Dec, 4:10 pm". */
export const messageTime = (iso: string): string => {
  const at = parseISO(iso);
  if (!isValid(at)) return "";
  const time = format(at, "h:mm a").toLowerCase();
  if (isToday(at)) return time;
  if (isYesterday(at)) return `Yesterday, ${time}`;
  return `${format(at, "d MMM")}, ${time}`;
};

/** What became of a message the store sent. */
export const messageStatusLabel: Record<WhatsAppMessage["status"], string> = {
  queued: "Waiting to be sent",
  sending: "Sending",
  sent: "Sent",
  delivered: "Delivered",
  read: "Read",
  failed: "Not delivered",
  received: "",
};

/** What kind of message this was, for the ones the store did not type itself. */
export const messageKindLabel = (kind: string): string | null => {
  if (kind === "PROMOTION") return "Offer";
  if (kind === "AUTO_REPLY") return "Automatic reply";
  if (kind === "CUSTOM") return "Note about an order";
  if (kind === "REPLY" || kind === "INCOMING") return null;
  return "Order update";
};

/**
 * How long the store may still answer in its own words, or null once WhatsApp's
 * 24 hours since the customer's last message have passed.
 */
export const timeLeftToAnswer = (canAnswerUntil: string | null, now: Date = new Date()): string | null => {
  if (!canAnswerUntil) return null;
  const until = parseISO(canAnswerUntil);
  if (!isValid(until)) return null;
  const minutes = differenceInMinutes(until, now);
  if (minutes <= 0) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "1 hour" : `${hours} hours`;
};

/** What each of the store's own templates is for. */
export const templatePurpose: Record<string, string> = {
  order_confirmed: "When the payment for a delivery order arrives",
  purchase_confirmed: "When the payment for an in-store purchase arrives",
  order_shipped: "When tracking details are added and the courier has the parcel",
  order_on_its_way: "When an order is marked shipped without tracking details",
  order_out_for_delivery: "When the parcel is out for delivery",
  order_delivered: "When the parcel is delivered",
  delivery_attempt_failed: "When the courier could not deliver and will try again",
  order_returning: "When the parcel is coming back to the store",
  order_cancelled: "When a paid order is cancelled without a refund",
  order_cancelled_refunded: "When a paid order is cancelled and refunded",
  order_refunded: "When an order is refunded and stays as it is",
  order_message: "For a note you write about an order, when the customer has not written in the last 24 hours",
  order_message_picture: "The same note with a picture on top",
  offer_with_code: "A promotion with a discount code and a button to the store",
  offer_with_code_picture: "The same promotion with a picture on top",
  store_news: "News without a code: a new perfume, something back in stock",
  store_news_picture: "The same news with a picture on top",
};

/** Three of the store's templates have a twin that opens with a picture and is otherwise word for word the same. */
const PICTURE_TWIN = "_picture";
export const isPictureTwin = (form: WhatsAppTemplateForm): boolean => form.storeOwn && form.name.endsWith(PICTURE_TWIN);
export const pictureTwinOf = (form: WhatsAppTemplateForm, all: WhatsAppTemplateForm[]): WhatsAppTemplateForm | null =>
  form.storeOwn ? all.find((other) => other.storeOwn && other.name === form.name + PICTURE_TWIN) ?? null : null;

/** A template's name the way a person would say it: "offer_with_code" as "Offer with code". */
export const templateTitle = (name: string): string => {
  const words = name.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * What the store's own promotional templates ask for, in the store's words. A template
 * made in WhatsApp Manager has no such labels; its blanks are shown by number.
 */
export const blankLabels = (form: WhatsAppTemplateForm): string[] => {
  const name = form.storeOwn && form.name.endsWith(PICTURE_TWIN) ? form.name.slice(0, -PICTURE_TWIN.length) : form.name;
  if (name === "offer_with_code") return ["Customer's first name", "Your message", "Discount code"];
  if (name === "store_news") return ["Customer's first name", "Your news"];
  return Array.from({ length: form.blanks }, (_, i) => `Blank {{${i + 1}}}`);
};

/** A template's text with what has been typed so far in place of its blanks. */
export const filledIn = (text: string, values: string[], firstName = "Asha"): string =>
  text.replace(/\{\{\s*(\d+)\s*}}/g, (blank, position) => {
    const value = values[Number(position) - 1]?.trim();
    return value ? value.split("{name}").join(firstName) : blank;
  });
