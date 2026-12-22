import { useCallback } from "react";
import { toast } from "@/hooks/use-toast";
import { useAppDispatch } from "@/store/hooks";
import { addItemToCart } from "@/store/slices/cartSlice";
import type { Product, ProductSize } from "@/types";

/**
 * Puts one bottle of a fragrance in the cart and says so, or says why it could not.
 * Answers whether it is in the cart.
 */
export const useAddToCart = () => {
  const dispatch = useAppDispatch();

  return useCallback(async (product: Product, size: ProductSize): Promise<boolean> => {
    try {
      await dispatch(addItemToCart({
        productId: product.id,
        name: product.name,
        image: product.images?.[0] || product.image || "",
        size: size.ml,
        price: size.price,
        quantity: 1,
        inStock: size.stockQuantity,
      })).unwrap();
      toast({ title: "Added to cart", description: `${product.name}, ${size.ml} ml` });
      return true;
    } catch (reason: unknown) {
      toast({ title: typeof reason === "string" ? reason : "Could not add to cart", variant: "destructive" });
      return false;
    }
  }, [dispatch]);
};
