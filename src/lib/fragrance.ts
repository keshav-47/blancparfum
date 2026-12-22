import type { Product, ProductSize } from "@/types";

/** Where a fragrance's own page is. */
export const pageOf = (product: Pick<Product, "id" | "slug">) => `/product/${product.slug || product.id}`;

export const inStock = (size: ProductSize) => size.stockQuantity == null || size.stockQuantity > 0;

/** The size a one-tap "add to cart" takes, and the one a fragrance's page opens on: the smallest that can be bought. */
export const firstSizeInStock = (product: Pick<Product, "sizes">): ProductSize | undefined => product.sizes?.find(inStock);

/** Only when the sizes are known: a list that came without them says nothing about the stock. */
export const isSoldOut = (product: Pick<Product, "sizes">) => !!product.sizes?.length && !firstSizeInStock(product);

export const rupees = (amount: number) => `\u20B9${amount.toLocaleString("en-IN")}`;

/** True when every word typed is in the fragrance's name or tagline, or says who it is for ("men" is not "women"). */
export const matches = (product: Pick<Product, "name" | "tagline" | "category">, typed: string) => {
  const about = `${product.name} ${product.tagline}`.toLowerCase();
  return typed.toLowerCase().split(/\s+/).every((word) => about.includes(word) || product.category.startsWith(word));
};

/** Told to a fragrance's page by the shop's cards, so that its "Back to shop" can go back there instead of starting over. */
export const FROM_THE_SHOP = { fromTheShop: true } as const;
