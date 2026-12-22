import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "@/api/apiClient";
import { Product, ProductSize, Collection } from "@/types";

interface ProductsState {
  items: Product[];
  collections: Collection[];
  /** Whether the server has answered: a shop without collections has an empty list for good. */
  productsLoaded: boolean;
  collectionsLoaded: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: ProductsState = {
  items: [],
  collections: [],
  productsLoaded: false,
  collectionsLoaded: false,
  loading: false,
  error: null,
};

// Card response from lightweight API
interface ProductCardAPI {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  price: number;
  /** Smallest first. Absent from an answer the browser kept from before the server sent them. */
  sizes?: ProductSize[];
  category: "men" | "women" | "unisex";
  image: string | null;
  isNew: boolean;
  isFeatured: boolean;
}

export const fetchProducts = createAsyncThunk("products/fetchAll", async (_, { rejectWithValue }) => {
  try {
    const response = await apiClient.get<ProductCardAPI[]>("/products");
    // Normalize card response to Product shape
    return response.data.map((card): Product => ({
      ...card,
      tagline: card.tagline || "",
      images: card.image ? [card.image] : [],
      sizes: card.sizes ?? [],
      description: "",
      notes: { top: [], heart: [], base: [] },
    }));
  } catch {
    return rejectWithValue("Failed to fetch products");
  }
});

export const fetchCollections = createAsyncThunk("products/fetchCollections", async (_, { rejectWithValue }) => {
  try {
    const response = await apiClient.get<Collection[]>("/collections");
    return response.data;
  } catch {
    return rejectWithValue("Failed to fetch collections");
  }
});

const productsSlice = createSlice({
  name: "products",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.productsLoaded = true;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchCollections.pending, (state) => { state.error = null; })
      .addCase(fetchCollections.fulfilled, (state, action) => {
        state.collections = action.payload;
        state.collectionsLoaded = true;
      })
      .addCase(fetchCollections.rejected, (state, action) => { state.error = action.payload as string; });
  },
});

export default productsSlice.reducer;
