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
  source: string;
  events: ShipmentEvent[];
}

export interface Order {
  id: string;
  date: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  fulfillmentType?: "delivery" | "in_store";
  items: OrderItem[];
  total: number;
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
