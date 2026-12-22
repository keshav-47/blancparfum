import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import apiClient, { isSessionGone } from "@/api/apiClient";
import type { CartItem } from "@/types";
import type { RootState } from "@/store";
import { logout, sessionEnded } from "./authSlice";

interface CartState {
  items: CartItem[];
  loading: boolean;
}

const initialState: CartState = {
  items: [],
  loading: false,
};

// Map server response item → local CartItem
interface ServerCartItem {
  productId: string;
  name: string;
  image: string | null;
  size: number;
  price: number;
  quantity: number;
}

const mapServerItem = (s: ServerCartItem): CartItem => ({
  productId: s.productId,
  name: s.name,
  image: s.image ?? "",
  size: s.size,
  price: s.price,
  quantity: s.quantity,
});

// ──── Async thunks ────

export const fetchServerCart = createAsyncThunk(
  "cart/fetchServer",
  async (_, { getState }) => {
    const { auth } = getState() as RootState;
    if (!auth.isAuthenticated) return null;
    const res = await apiClient.get<{ items: ServerCartItem[] }>("/cart");
    return res.data.items.map(mapServerItem);
  }
);

/** The server's own limit, held to for a visitor's cart as well: it is refused at the checkout otherwise. */
const MOST_OF_ONE = 10;
const TOO_MANY = `Maximum ${MOST_OF_ONE} units per item allowed`;

// When a signed-in customer's change does not reach the server, it is kept in this browser
// only if their session is over: they go on as a visitor, and the next sign-in sends the cart.
// After any other failure the order would be made without the change, so it has to fail in
// sight of the customer.

/** What the server gave as its reason for refusing: too many, not enough in stock. */
const refusal = (err: unknown): string | undefined => {
  const response = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
  return response?.status === 400 ? response.data?.message : undefined;
};

/**
 * Puts more of a fragrance in the cart, on top of what is there. For a signed-in customer
 * the server does the counting ("/cart/items/add"): this browser's copy of the cart may
 * not know what was added on another device. (`updateItemQuantity` sets the quantity.)
 */
export const addItemToCart = createAsyncThunk(
  "cart/addItem",
  async ({ inStock, ...item }: CartItem & { inStock?: number }, { dispatch, getState, rejectWithValue }) => {
    const { auth, cart } = getState() as RootState;
    if (auth.isAuthenticated) {
      try {
        const res = await apiClient.post<{ items: ServerCartItem[] }>("/cart/items/add", {
          productId: item.productId,
          sizeMl: item.size,
          quantity: item.quantity,
        });
        return { serverItems: res.data.items.map(mapServerItem), local: null };
      } catch (err: unknown) {
        if (!isSessionGone(err)) return rejectWithValue(refusal(err));
        dispatch(sessionEnded());
      }
    }
    const already = cart.items.find((i) => i.productId === item.productId && i.size === item.size)?.quantity ?? 0;
    const most = Math.min(MOST_OF_ONE, inStock ?? MOST_OF_ONE);
    if (already + item.quantity > most) {
      return rejectWithValue(most < MOST_OF_ONE ? `Only ${most} of this size in stock` : TOO_MANY);
    }
    return { serverItems: null, local: item };
  }
);

export const removeItemFromCart = createAsyncThunk(
  "cart/removeItem",
  async (payload: { productId: string; size: number }, { dispatch, getState, rejectWithValue }) => {
    const { auth } = getState() as RootState;
    if (auth.isAuthenticated) {
      try {
        const res = await apiClient.delete<{ items: ServerCartItem[] }>(
          `/cart/items/${payload.productId}/${payload.size}`
        );
        return { serverItems: res.data.items.map(mapServerItem), local: null };
      } catch (err: unknown) {
        if (!isSessionGone(err)) return rejectWithValue(refusal(err));
        dispatch(sessionEnded());
      }
    }
    return { serverItems: null, local: payload };
  }
);

export const updateItemQuantity = createAsyncThunk(
  "cart/updateQuantity",
  async (
    payload: { productId: string; size: number; quantity: number },
    { dispatch, getState, rejectWithValue }
  ) => {
    const { auth } = getState() as RootState;
    const qty = Math.max(1, payload.quantity);
    if (qty > MOST_OF_ONE) return rejectWithValue(TOO_MANY);
    if (auth.isAuthenticated) {
      try {
        const res = await apiClient.post<{ items: ServerCartItem[] }>("/cart/items", {
          productId: payload.productId,
          sizeMl: payload.size,
          quantity: qty,
        });
        return { serverItems: res.data.items.map(mapServerItem), local: null };
      } catch (err: unknown) {
        if (!isSessionGone(err)) return rejectWithValue(refusal(err));
        dispatch(sessionEnded());
      }
    }
    return { serverItems: null, local: { ...payload, quantity: qty } };
  }
);

// ──── Slice ────

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    clearCart: (state) => {
      state.items = [];
    },
    replaceCart: (state, action: PayloadAction<CartItem[]>) => {
      state.items = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch server cart
      .addCase(fetchServerCart.pending, (state) => { state.loading = true; })
      .addCase(fetchServerCart.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) state.items = action.payload;
      })
      .addCase(fetchServerCart.rejected, (state) => { state.loading = false; })
      // Add item
      .addCase(addItemToCart.fulfilled, (state, action) => {
        if (action.payload.serverItems) {
          state.items = action.payload.serverItems;
        } else if (action.payload.local) {
          const item = action.payload.local;
          const existing = state.items.find(
            (i) => i.productId === item.productId && i.size === item.size
          );
          if (existing) {
            existing.quantity += item.quantity;
          } else {
            state.items.push(item);
          }
        }
      })
      // Remove item
      .addCase(removeItemFromCart.fulfilled, (state, action) => {
        if (action.payload.serverItems) {
          state.items = action.payload.serverItems;
        } else if (action.payload.local) {
          const { productId, size } = action.payload.local;
          state.items = state.items.filter(
            (i) => !(i.productId === productId && i.size === size)
          );
        }
      })
      // Update quantity
      .addCase(updateItemQuantity.fulfilled, (state, action) => {
        if (action.payload.serverItems) {
          state.items = action.payload.serverItems;
        } else if (action.payload.local) {
          const { productId, size, quantity } = action.payload.local;
          const item = state.items.find(
            (i) => i.productId === productId && i.size === size
          );
          if (item) item.quantity = quantity;
        }
      })
      // Clear cart on logout
      .addCase(logout, (state) => {
        state.items = [];
      });
  },
});

export const { clearCart } = cartSlice.actions;
export default cartSlice.reducer;
