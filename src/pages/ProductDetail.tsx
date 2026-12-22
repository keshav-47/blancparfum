import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown } from "lucide-react";
import apiClient from "@/api/apiClient";
import { fetchProductReviews } from "@/api/reviewApi";
import Layout from "@/components/layout/Layout";
import Nothing from "@/components/Nothing";
import ProductReviews from "@/components/reviews/ProductReviews";
import { Stars } from "@/components/reviews/Stars";
import SEO from "@/components/SEO";
import { ProductDetailSkeleton } from "@/components/skeletons/PageSkeletons";
import { Button } from "@/components/ui/button";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { firstSizeInStock, inStock, isSoldOut, rupees } from "@/lib/fragrance";
import { FETCH_FIRST, pictureOf } from "@/lib/images";
import { averageLabel, reviewCountLabel } from "@/lib/reviews";
import type { Product, ProductReviews as Reviews } from "@/types";

/** The fragrance's own picture, square: the page's width on a phone, half of it on anything wider. */
const PICTURE_WIDTHS = [480, 640, 828, 1080, 1440] as const;
const SQUARE = [1, 1] as const;
/** At this many bottles or fewer, a size says how many are left. */
const FEW = 5;
/** How long the button rests after adding, so that a double tap adds one bottle. */
const REST_MS = 600;

const ProductDetail = () => {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  // Not the same as "no such fragrance": the connection dropped, or the server was away for a moment
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // null while loading, and when the reviews could not be loaded: the page works without them
  const [reviews, setReviews] = useState<Reviews | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setFailed(false);
    apiClient.get<Product>(`/products/${id}`)
      .then((res) => setProduct(res.data))
      .catch((err) => { setProduct(null); setFailed(err?.response?.status !== 404); })
      .finally(() => setLoading(false));
  }, [id, attempt]);

  // The address may hold the perfume's name rather than its id, so the reviews wait for the perfume
  const productId = product?.id;
  useEffect(() => {
    setReviews(null);
    if (!productId) return;
    let left = false;
    fetchProductReviews(productId)
      .then((loaded) => { if (!left) setReviews(loaded); })
      .catch(() => { /* the page is shown without them */ });
    return () => { left = true; };
  }, [productId]);

  if (loading) {
    return (
      <Layout>
        <ProductDetailSkeleton />
      </Layout>
    );
  }

  if (failed) {
    return (
      <Layout>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12 lg:px-20">
          <Nothing says="This fragrance could not be loaded." offers="Try again" onAccept={() => setAttempt((n) => n + 1)} />
        </div>
      </Layout>
    );
  }

  if (!product) {
    return (
      <Layout>
        <div className="container mx-auto py-32 text-center">
          <h1 className="mb-4 font-display text-3xl">Product not found</h1>
          <Link to="/shop" className="font-body text-sm text-accent hover:underline">Return to shop</Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <SEO
        title={product.name}
        description={product.tagline || `${product.name} — Extrait de Parfum by BLANC PARFUM.${product.sizes?.[0] ? ` From ${rupees(product.sizes[0].price)}.` : ""}`}
        canonical={`/product/${product.slug || product.id}`}
        type="product"
        image={product.images[0]}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Product",
          "name": product.name,
          "description": `${product.name} — ${product.tagline}. Handcrafted Extrait de Parfum by BLANC PARFUM.`,
          "image": product.images,
          "brand": { "@type": "Brand", "name": "BLANC PARFUM" },
          "category": "Fragrances",
          ...(product.sizes?.length
            ? {
                "offers": {
                  "@type": "AggregateOffer",
                  "lowPrice": product.sizes[0].price,
                  "highPrice": product.sizes[product.sizes.length - 1].price,
                  "priceCurrency": "INR",
                  "availability": `https://schema.org/${isSoldOut(product) ? "OutOfStock" : "InStock"}`,
                  "offerCount": product.sizes.length,
                },
              }
            : {}),
          // Only once real customers have reviewed it: search engines show these stars
          ...(reviews && reviews.count > 0
            ? { "aggregateRating": { "@type": "AggregateRating", "ratingValue": reviews.average, "reviewCount": reviews.count } }
            : {}),
        }}
      />

      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:px-12 md:pb-24 md:pt-4 lg:px-20">
        <BackToShop />
        <div className="grid grid-cols-1 items-start md:mt-2 md:grid-cols-2 md:gap-x-12 lg:gap-x-[72px]">
          <Pictures product={product} />
          <Words product={product} reviews={reviews} />
        </div>
        <ProductReviews productId={product.id} reviews={reviews} />
      </div>
    </Layout>
  );
};

/** Goes back to the list as it was left, for someone who came from it; to the shop's first page for anyone else. */
const BackToShop = () => {
  const navigate = useNavigate();
  const cameFromTheShop = (useLocation().state as { fromTheShop?: boolean } | null)?.fromTheShop;

  const goBack = (e: MouseEvent) => {
    // With a key held down it is a link like any other: a new tab, a new window
    if (!cameFromTheShop || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(-1);
  };

  return (
    <Link to="/shop" onClick={goBack} className="inline-flex h-11 items-center gap-2 font-body text-sm text-muted-foreground transition-colors hover:text-foreground">
      <ArrowLeft size={16} strokeWidth={1.5} /> Back to shop
    </Link>
  );
};

const Pictures = ({ product }: { product: Product }) => {
  const [shown, setShown] = useState(0);
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-xl bg-secondary">
        <img
          {...pictureOf(product.images[shown], PICTURE_WIDTHS, SQUARE)}
          sizes="(min-width: 1280px) 524px, (min-width: 768px) 43vw, 92vw"
          alt={product.name}
          {...FETCH_FIRST}
          className="h-full w-full object-cover"
        />
      </div>
      {product.images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide">
          {product.images.map((image, i) => (
            <button
              key={image}
              type="button"
              onClick={() => setShown(i)}
              aria-label={`Picture ${i + 1} of ${product.images.length}`}
              aria-pressed={i === shown}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-secondary transition-colors ${i === shown ? "border-foreground" : "border-transparent"}`}
            >
              <img {...pictureOf(image, [160, 240], SQUARE)} sizes="64px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const Words = ({ product, reviews }: { product: Product; reviews: Reviews | null }) => {
  const addToCart = useAddToCart();
  const [adding, setAdding] = useState(false);
  const [ml, setMl] = useState(() => (firstSizeInStock(product) ?? product.sizes?.[0])?.ml);
  const size = product.sizes?.find((s) => s.ml === ml);
  const canBuy = !!size && inStock(size);
  const notes = [product.notes?.top, product.notes?.heart, product.notes?.base].flatMap((some) => some ?? []).join(", ");

  const add = async () => {
    if (!size || adding) return;
    setAdding(true);
    await addToCart(product, size);
    window.setTimeout(() => setAdding(false), REST_MS);
  };
  // Without a step of its own in the browser's history: "Back to shop" would go back to this page
  const goToReviews = (e: MouseEvent) => {
    e.preventDefault();
    document.getElementById("reviews")?.scrollIntoView();
  };

  return (
    <div className="pt-[22px] md:max-w-[460px] md:pt-6">
      <h1 className="font-display text-4xl font-semibold leading-tight md:text-5xl">{product.name}</h1>
      {product.tagline && <p className="mt-1 font-body text-muted-foreground">{product.tagline}</p>}
      {reviews && reviews.count > 0 && (
        <a href="#reviews" onClick={goToReviews} className="mt-1 inline-flex h-10 items-center gap-2 font-body text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <Stars rating={reviews.average} />
          {averageLabel(reviews.average)} · {reviewCountLabel(reviews.count)}
        </a>
      )}

      <div role="group" aria-label="Size" className="mt-5 flex flex-wrap gap-2">
        {product.sizes?.map((s) => (
          <button
            key={s.ml}
            type="button"
            onClick={() => setMl(s.ml)}
            disabled={!inStock(s)}
            aria-pressed={s.ml === ml}
            className={`h-11 rounded-full px-5 font-body text-sm transition-colors duration-200 disabled:cursor-not-allowed disabled:text-muted-foreground/60 disabled:line-through ${
              s.ml === ml && inStock(s) ? "bg-foreground text-background" : "bg-secondary text-foreground"
            }`}
          >
            {s.ml} ml
          </button>
        ))}
      </div>
      {size && canBuy && size.stockQuantity <= FEW && (
        <p className="mt-3 font-body text-[13px] text-muted-foreground">Only {size.stockQuantity} left in stock</p>
      )}
      <Button
        onClick={add}
        disabled={!canBuy}
        aria-busy={adding}
        className="mt-5 h-14 w-full rounded-full font-body text-[11px] font-medium uppercase tracking-[0.15em]"
      >
        {canBuy ? `Add to cart — ${rupees(size.price)}` : "Sold out"}
      </Button>

      {product.description && <p className="mt-8 whitespace-pre-line font-body leading-[1.7] text-foreground/75">{product.description}</p>}
      <div className="mt-6 border-t border-border">
        {notes && <Row title="Notes">{notes}</Row>}
        <Row title="Ingredients">
          Alcohol Denat., Parfum (Fragrance), Aqua (Water), Limonene, Linalool, Coumarin, Citronellol, Geraniol.
        </Row>
        <Row title="Delivery and returns">
          Dispatched in 2–4 business days, delivered 5–10 business days after that. Sealed bottles can be returned within 7 days.
        </Row>
      </div>
    </div>
  );
};

/** A line that opens on a tap. The browser's own disclosure, so that a search in the page finds what is inside. */
const Row = ({ title, children }: { title: string; children: ReactNode }) => (
  <details className="group border-b border-border font-body">
    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
      {title}
      <ChevronDown size={18} strokeWidth={1.5} aria-hidden className="text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
    </summary>
    <p className="pb-5 text-sm leading-[1.7] text-foreground/75">{children}</p>
  </details>
);

export default ProductDetail;
