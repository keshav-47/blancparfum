import apiClient from "@/api/apiClient";
import type {
  FollowedOrder,
  WhatsAppConversation,
  WhatsAppMessage,
  WhatsAppOrderChat,
  WhatsAppPicture,
  WhatsAppPromotion,
  WhatsAppPromotionPreview,
  WhatsAppPromotionRequest,
  WhatsAppSetupState,
  WhatsAppTemplateForm,
  WhatsAppThread,
} from "@/types";

/** An order as its link shows it. Needs no sign-in: the link is in the WhatsApp messages about the order. */
export const fetchFollowedOrder = async (orderId: string): Promise<FollowedOrder> => {
  const res = await apiClient.get<FollowedOrder>(`/track/${encodeURIComponent(orderId)}`);
  return res.data;
};

// ──── Admin: conversations ────

export const fetchUnreadCount = async (): Promise<number> => {
  const res = await apiClient.get<{ count: number }>("/admin/whatsapp/unread");
  return res.data.count;
};

export const fetchConversations = async (): Promise<WhatsAppConversation[]> => {
  const res = await apiClient.get<WhatsAppConversation[]>("/admin/whatsapp/conversations");
  return res.data;
};

/** Opening a conversation marks the customer's messages in it as read. */
export const openConversation = async (phone: string): Promise<WhatsAppThread> => {
  const res = await apiClient.get<WhatsAppThread>(`/admin/whatsapp/conversations/${phone}`);
  return res.data;
};

/** A reply in the store's own words, a picture, or both. */
export const sendReply = async (phone: string, text: string, picture?: WhatsAppPicture | null): Promise<WhatsAppMessage> => {
  const res = await apiClient.post<WhatsAppMessage>(`/admin/whatsapp/conversations/${phone}/reply`, withPicture(text, picture));
  return res.data;
};

/**
 * Hands a picture to WhatsApp, which then knows it by the id returned. Nothing reaches a
 * customer yet: the id goes along with the message that is sent next.
 */
export const uploadPicture = async (picture: Blob): Promise<WhatsAppPicture> => {
  const form = new FormData();
  form.append("file", picture, picture.type === "image/png" ? "picture.png" : "picture.jpg");
  const res = await apiClient.post<WhatsAppPicture>("/admin/whatsapp/pictures", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });
  return res.data;
};

const withPicture = (text: string, picture?: WhatsAppPicture | null) => ({
  text,
  pictureId: picture?.id ?? null,
  pictureType: picture?.type ?? null,
});

/**
 * A picture or file from a conversation, the customer's or the store's own. WhatsApp only
 * hands it to the store, so it comes through the store's server; the address returned
 * works until the page is closed.
 */
export const fetchAttachment = async (messageId: string): Promise<{ url: string; type: string }> => {
  const res = await apiClient.get<Blob>(`/admin/whatsapp/messages/${messageId}/attachment`, {
    responseType: "blob",
    timeout: 30000,
  });
  return { url: URL.createObjectURL(res.data), type: res.data.type };
};

// ──── Admin: one order ────

export const fetchOrderChat = async (orderId: string): Promise<WhatsAppOrderChat> => {
  const res = await apiClient.get<WhatsAppOrderChat>(`/admin/whatsapp/orders/${orderId}`);
  return res.data;
};

export const writeAboutOrder = async (orderId: string, text: string, picture?: WhatsAppPicture | null): Promise<WhatsAppMessage> => {
  const res = await apiClient.post<WhatsAppMessage>(`/admin/whatsapp/orders/${orderId}/message`, withPicture(text, picture));
  return res.data;
};

// ──── Admin: promotions ────

export const fetchPromotionTemplates = async (): Promise<WhatsAppTemplateForm[]> => {
  const res = await apiClient.get<WhatsAppTemplateForm[]>("/admin/whatsapp/promotions/templates");
  return res.data;
};

/** What sending would do: how many customers, what it costs, how the message reads. Sends nothing. */
export const previewPromotion = async (request: WhatsAppPromotionRequest): Promise<WhatsAppPromotionPreview> => {
  const res = await apiClient.post<WhatsAppPromotionPreview>("/admin/whatsapp/promotions/preview", request);
  return res.data;
};

export const sendPromotion = async (request: WhatsAppPromotionRequest): Promise<WhatsAppPromotion> => {
  // Writing a few hundred messages down takes longer than an ordinary request
  const res = await apiClient.post<WhatsAppPromotion>("/admin/whatsapp/promotions", request, { timeout: 60000 });
  return res.data;
};

export const fetchPromotions = async (): Promise<WhatsAppPromotion[]> => {
  const res = await apiClient.get<WhatsAppPromotion[]>("/admin/whatsapp/promotions");
  return res.data;
};

// ──── Admin: the connection ────

export const fetchWhatsAppSetup = async (): Promise<WhatsAppSetupState> => {
  // The server asks WhatsApp about the number and its templates before it answers
  const res = await apiClient.get<WhatsAppSetupState>("/admin/whatsapp/setup", { timeout: 30000 });
  return res.data;
};

export const submitMissingTemplates = async (): Promise<{ name: string; accepted: boolean; problem: string | null }[]> => {
  const res = await apiClient.post<{ name: string; accepted: boolean; problem: string | null }[]>(
    "/admin/whatsapp/setup/templates", undefined, { timeout: 60000 });
  return res.data;
};

export { serverMessage } from "@/api/errors";
