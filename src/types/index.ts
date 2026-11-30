export interface ProductSize {
  ml: number;
  price: number;
  stockQuantity: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  price: number;
  category: "men" | "women" | "unisex";
  image?: string;          // from card API (single)
  images: string[];        // from detail API (array)
  sizes: ProductSize[];
  description: string;
  notes: {
    top: string[];
    heart: string[];
    base: string[];
  };
  isNew: boolean;
  isFeatured: boolean;
  isActive?: boolean;
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  productIds: string[];
}

export interface CartItem {
  productId: string;
  name: string;
  image: string;
  size: number;
  price: number;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  size: number;
  quantity: number;
  price: number;
}

export interface DeliveryAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

/** How far a parcel has got, in the store's own vocabulary (the backend translates each courier's). */
export type ShipmentStatus =
  | "awaiting_pickup"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "delivery_failed"
  | "returning"
  | "returned"
  | "cancelled"
  | "exception";

/** What an order list knows about a delivery. Times are ISO-8601 instants. */
export interface ShipmentSummary {
  status: ShipmentStatus;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  statusDetail: string | null;
  expectedDelivery: string | null;
  lastUpdateAt: string | null;
}

export interface ShipmentEvent {
  status: ShipmentStatus;
  description: string;
  location: string | null;
  occurredAt: string;
}

/** A delivery with its full history, newest update first. */
export interface Shipment extends ShipmentSummary {
  /** "manual" when an admin typed the tracking details in; otherwise the platform the courier was booked through ("delhivery"). */
  source: string;
  events: ShipmentEvent[];
}

/** What a packed parcel weighs and measures: couriers price by both. */
export interface ParcelSize {
  weightKg: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

/** Whether couriers can be booked through Shiprocket right now, and what a booking starts from. */
/** One service the store books couriers through (Shiprocket, Delhivery), with its on/off switch. */
export interface CourierPlatform {
  /** "delhivery": what quotes and bookings name it by. */
  id: string;
  name: string;
  /** False while the server has no keys for it: it cannot be used, on or off. */
  configured: boolean;
  /** The admin's switch. Off: no new bookings through it; parcels already booked there are still followed. */
  enabled: boolean;
  /** True when it answered with the store's account just now. */
  connected: boolean;
  /** Why it is not connected, in words for the admin. */
  problem: string | null;
  pickupName: string | null;
  pickupCity: string | null;
  pickupPincode: string | null;
  /** False until the pickup address's phone is confirmed with the platform; null where it has no such check. */
  pickupPhoneVerified: boolean | null;
  /** Rupees in its wallet, which a booking is paid from; null when it does not say. */
  walletBalance: number | null;
  /** True when its tracking updates reach the store as they happen. */
  updatesArrive: boolean;
}

export interface CourierStatus extends ParcelSize {
  /** False while the server has no shipping platform to use. */
  configured: boolean;
  /** True when at least one platform that is switched on answered just now. */
  connected: boolean;
  /** Why none can be used, in words for the admin. */
  problem: string | null;
  /** Every platform the store knows, with its switch and what it said. */
  platforms: CourierPlatform[];
  /** True when the store books a courier by itself as soon as an order is paid. */
  booksByItself: boolean;
  /** Rupees it may spend on one parcel without asking; null for no limit. */
  booksByItselfUpTo: number | null;
  /** Why it did not book one for the order asked about, when it tried. */
  notBookedBecause: string | null;
}

/** The store's standing instruction about booking couriers by itself. */
export interface CourierAutomation {
  /** False while no shipping platform is set up on the server, when the instruction has no effect. */
  available: boolean;
  /** True when a courier is booked as soon as an order is paid. */
  enabled: boolean;
  /** Rupees the store may spend on one parcel without asking; null for no limit. */
  maxRate: number | null;
}

/** What one courier asks to carry a parcel. */
export interface CourierQuote {
  /** The platform it is booked through ("delhivery"). */
  platform: string;
  platformName: string;
  /** The platform's own name for the courier, sent back when booking it. */
  courierId: string;
  name: string;
  /** Rupees taken from the platform's wallet when this courier is booked: the freight and the platform's add-ons. */
  rate: number;
  /** The courier's own part of the rate. */
  freight: number;
  /** The platform's cover for the parcel's value, charged while the account has it on (always, on Shiprocket's free plan). */
  insurance: number;
  /** The platform's own WhatsApp updates to the buyer, charged while the account has them on (always, on Shiprocket's free plan). */
  whatsapp: number;
  days: number | null;
  /** True when it goes by road or rail, false when it flies. */
  surface: boolean;
  /** Out of 5, the platform's own. */
  rating: number | null;
}

/** The prices from every platform that is switched on, cheapest first. */
export interface CourierQuotes {
  quotes: CourierQuote[];
  /** One line for each platform that did not answer ("Delhivery: ..."). */
  problems: string[];
}

/** The courier booked for an order, as the admin sees it. */
export interface CourierBooking {
  /** The platform it was booked through ("delhivery"). */
  provider: string;
  providerName: string;
  /** The order number as the platform knows it. */
  reference: string;
  courierName: string;
  trackingNumber: string;
  quotedRate: number | null;
  /** The label to print and stick on the parcel; null until it has been made. */
  labelUrl: string | null;
  pickupRequested: boolean;
  /** ISO-8601 instant, when the courier named a time. */
  pickupScheduledFor: string | null;
  pickupNote: string | null;
  bookedAt: string | null;
  /** True when the store booked it by itself as the order was paid, false when an admin did. */
  automatic: boolean;
}

/** The outcome of booking a courier. */
export interface BookedCourier {
  shipment: Shipment;
  booking: CourierBooking | null;
  /** What did not get done although the courier is booked: a pickup not scheduled, a label not made. */
  warnings: string[];
}

export interface Order {
  id: string;
  date: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  fulfillmentType?: "delivery" | "in_store";
  items: OrderItem[];
  /** The items before a discount code. total = subtotal - discount. */
  subtotal?: number;
  discount?: number;
  couponCode?: string | null;
  total: number;
  /** A payment was received and has not been given back. */
  paid?: boolean;
  /** A gift is packed without prices, with the customer's note. */
  gift?: boolean;
  giftMessage?: string | null;
  /** Set once the payment has been refunded. refundedAt is an ISO-8601 instant. */
  refundedAmount?: number | null;
  refundedAt?: string | null;
  cancelReason?: string | null;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  /** Absent for in-store orders. */
  deliveryAddress?: DeliveryAddress | null;
  /** Absent until the order has tracking details. */
  shipment?: ShipmentSummary | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  /** True when the phone number is the customer's only way to sign in; it cannot be changed in the profile then. */
  phoneLocked?: boolean;
  avatar?: string | null;
  role?: "USER" | "ADMIN";
  addresses: Address[];
}

/** An order as its link shows it to whoever holds the link: no name, address or amount. */
export interface FollowedOrder {
  /** The short order number customers know from their emails. */
  reference: string;
  placedAt: string;
  status: Order["status"];
  fulfillmentType: "delivery" | "in_store";
  refunded: boolean;
  items: { name: string; size: number; quantity: number }[];
  /** Null until the order has tracking details. */
  shipment: Shipment | null;
}

// ──── WhatsApp, as the admin panel sees it ────

export type WhatsAppMessageStatus = "queued" | "sending" | "sent" | "delivered" | "read" | "failed" | "received";

export interface WhatsAppMessage {
  id: string;
  fromCustomer: boolean;
  /** ORDER_CONFIRMED and the like for an order update; CUSTOM, PROMOTION, REPLY, AUTO_REPLY or INCOMING otherwise. */
  kind: string;
  text: string;
  status: WhatsAppMessageStatus;
  /** Why a failed message failed, in plain words. */
  problem: string | null;
  hasAttachment: boolean;
  attachmentType: string | null;
  orderId: string | null;
  at: string;
}

export interface WhatsAppConversation {
  /** Digits with the country code, as WhatsApp writes a number. */
  phone: string;
  /** The same number the way people write it. */
  number: string;
  name: string | null;
  lastText: string;
  lastFromCustomer: boolean;
  lastAt: string;
  unread: number;
  /** Until when the store may answer in its own words; null once 24 hours have passed since the customer last wrote. */
  canAnswerUntil: string | null;
}

export interface WhatsAppThread {
  phone: string;
  number: string;
  name: string | null;
  hasAccount: boolean;
  /** False for a customer without an account, and for one who answered STOP to an offer. */
  getsOffers: boolean;
  /** True for a number that wants no messages at all. */
  askedToStop: boolean;
  canAnswerUntil: string | null;
  messages: WhatsAppMessage[];
}

/** What the order page shows about WhatsApp. */
export interface WhatsAppOrderChat {
  phone: string | null;
  number: string | null;
  askedToStop: boolean;
  canAnswerUntil: string | null;
  /** TEXT: a note goes out as written. TEMPLATE: inside the approved wording. Null: the store cannot write to this customer. */
  sendsAs: "TEXT" | "TEMPLATE" | null;
  whyNot: string | null;
  messages: WhatsAppMessage[];
}

/** What a promotional template needs filled in. */
export interface WhatsAppTemplateForm {
  name: string;
  language: string;
  /** True for the two templates the store submits itself. */
  storeOwn: boolean;
  text: string;
  blanks: number;
  header: "IMAGE" | "TEXT" | null;
  headerText: string | null;
  footer: string | null;
  linkButton: number | null;
  linkLabel: string | null;
  linkBase: string | null;
  codeButton: number | null;
  otherButtons: string[];
  whyNotUsable: string | null;
}

/** A picture the store handed to WhatsApp, ready to go with a message. */
export interface WhatsAppPicture {
  /** The id WhatsApp gave it, good for 30 days. */
  id: string;
  /** "image/jpeg" or "image/png". */
  type: string;
}

export interface WhatsAppPromotionRequest {
  name: string;
  templateName: string;
  language: string | null;
  audience: "EVERYONE" | "BUYERS";
  values: string[];
  /** The web address of the picture on top. An uploaded picture, named by pictureId, is the better way. */
  picture: string | null;
  pictureId: string | null;
  pictureType: string | null;
  heading: string | null;
  linkEnding: string | null;
  code: string | null;
}

export interface WhatsAppPromotionPreview {
  /** How many customers the promotion is meant for; `recipients` is how many of them it can reach today. */
  reachable: number;
  recipients: number;
  roomToday: number;
  dailyLimit: number;
  keptFreeForOrders: number;
  estimatedCost: number;
  sample: string;
  link: string | null;
}

export interface WhatsAppPromotion {
  id: string;
  name: string;
  templateName: string;
  audience: string;
  message: string;
  link: string | null;
  recipients: number;
  estimatedCost: number;
  sentAt: string;
  waiting: number;
  accepted: number;
  /** Includes the ones that were read. */
  delivered: number;
  read: number;
  failed: number;
}

export interface WhatsAppTemplateState {
  name: string;
  category: "UTILITY" | "MARKETING";
  text: string;
  button: string;
  /** NOT_CONNECTED, NOT_SUBMITTED, or WhatsApp's own word: PENDING, APPROVED, REJECTED, PAUSED, DISABLED. */
  state: string;
  note: string | null;
}

export interface WhatsAppSetupState {
  switchedOn: boolean;
  canSend: boolean;
  canReceive: boolean;
  /** The settings missing on the server, by the names they have in its .env file. */
  stillNeeded: string[];
  number: string | null;
  displayName: string | null;
  quality: string | null;
  problem: string | null;
  dailyLimit: number;
  keptFreeForOrders: number;
  writtenToToday: number;
  priceOfAnOrderMessage: number;
  priceOfAnOffer: number;
  templates: WhatsAppTemplateState[];
}

export interface DashboardStats {
  totalRevenue: number;
  processingOrders: number;
  shippedOrders: number;
  pendingCustomRequests: number;
}

export interface Address {
  id: string;
  label: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  isDefault: boolean;
}

/** A discount code as the admin panel shows it. Every limit is null when it was left empty. Times are ISO-8601 instants. */
export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  type: "percent" | "amount";
  /** A percentage, or rupees. */
  value: number;
  /** The most a percentage code takes off, in rupees. */
  maxDiscount: number | null;
  minOrderAmount: number | null;
  startsAt: string | null;
  endsAt: string | null;
  /** Paid orders in all. */
  usageLimit: number | null;
  /** Paid orders per customer. */
  perCustomerLimit: number | null;
  firstOrderOnly: boolean;
  active: boolean;
  timesUsed: number;
  /** Rupees taken off orders in all. */
  discountGiven: number;
  createdAt: string;
}

/** What a code would take off the signed-in customer's cart as it is now. */
export interface CouponPreview {
  code: string;
  description: string | null;
  subtotal: number;
  discount: number;
  total: number;
}

/** A review as the storefront shows it. */
export interface PublicReview {
  reviewerName: string;
  rating: number;
  body: string | null;
  writtenAt: string;
}

export interface ProductReviews {
  /** 0 while there are no published reviews. */
  average: number;
  count: number;
  reviews: PublicReview[];
}

export type ReviewStatus = "pending" | "published" | "hidden";

/** A perfume the signed-in customer may review because it was delivered to them. rating and status are null until they write one. */
export interface MyReview {
  productId: string;
  productName: string;
  rating: number | null;
  body: string | null;
  status: ReviewStatus | null;
}

export interface AdminReview {
  id: string;
  productId: string;
  productName: string;
  customerName: string | null;
  customerEmail: string | null;
  /** The name the storefront shows, such as "Asha R." */
  reviewerName: string;
  rating: number;
  body: string | null;
  status: ReviewStatus;
  writtenAt: string;
}

export interface CustomRequest {
  id: string;
  date: string;
  status: "pending" | "in_progress" | "completed" | "cancelled";
  scentFamilies: string[];
  preferredNotes?: string[];
  occasion: string;
  intensity: "light" | "moderate" | "strong";
  message?: string;
  notes?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
}
