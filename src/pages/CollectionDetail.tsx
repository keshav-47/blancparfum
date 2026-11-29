import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, type Variants } from "framer-motion";
import { ArrowLeft, ArrowRight, ShoppingBag } from "lucide-react";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { fetchProducts, fetchCollections } from "@/store/slices/productsSlice";
import { addItemToCart } from "@/store/slices/cartSlice";
import { toast } from "@/hooks/use-toast";
import { CollectionDetailSkeleton } from "@/components/skeletons/PageSkeletons";
import { BANNER_WIDTHS, CARD_SHAPE, CARD_SIZES, CARD_WIDTHS, FETCH_FIRST, pictureOf } from "@/lib/images";
import type { Product } from "@/types";

const containerVariants: Variants = {
  hidden: {},
  show: {},
};

/** Only the cards that can be on screen when the page opens come in one after the other (as in the shop). */
const STAGGERED = 6;

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, delay: Math.min(index, STAGGERED) * 0.03, ease: [0.23, 1, 0.32, 1] },
  }),
};

const CollectionDetail = () => {
  const { slug } = useParams();
  const dispatch = useAppDispatch();
  const { items: products, collections, loading } = useAppSelector((s) => s.products);

  useEffect(() => {
    if (!products.length) dispatch(fetchProducts());
    if (!collections.length) dispatch(fetchCollections());
  }, [dispatch, products.length, collections.length]);

  const collection = collections.find((c) => c.slug === slug || c.id === slug);

  // Data still arriving — show the matching skeleton instead of flashing "not found".
  if (!collection && (loading || collections.length === 0)) {
    return (
      <Layout>
        <CollectionDetailSkeleton />
      </Layout>
    );
  }

  if (!collection) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 pt-24">
          <h2 className="font-display text-3xl mb-4">Collection not found</h2>
          <Link to="/" className="text-accent hover:underline font-body text-sm">Return home</Link>
        </div>
      </Layout>
    );
  }

  const collectionProducts = products.filter((p) =>
    collection.productIds.includes(p.id)
  );

  // Other collections for "Explore More"
  const otherCollections = collections.filter((c) => c.id !== collection.id).slice(0, 3);

  const handleQuickAdd = async (product: Product) => {
    if (!product.sizes?.[0] && !product.price) return;
    try {
      await dispatch(addItemToCart({
        productId: product.id,
        name: product.name,
        image: product.images?.[0] || product.image || "",
        size: product.sizes?.[0]?.ml ?? 30,
        price: product.sizes?.[0]?.price ?? product.price,
        quantity: 1,
      })).unwrap();
      toast({ title: `${product.name} added to cart` });
    } catch {
      toast({ title: "Failed to add", variant: "destructive" });
    }
  };

  return (
    <Layout>
      <SEO
        title={collection.name}
        description={`${collection.name} — ${collection.description}. Shop the curated collection by BLANC PARFUM.`}
        canonical={`/collection/${collection.slug}`}
        image={collection.image}
      />

      {/* Hero */}
      <section className="relative h-[50vh] md:h-[60vh] w-full overflow-hidden">
        <img
          {...pictureOf(collection.image, BANNER_WIDTHS)}
          sizes="100vw"
          alt={collection.name}
          {...FETCH_FIRST}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/10" />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20 pb-12 md:pb-16 w-full">
            <Link
              to="/"
              className="group inline-flex items-center gap-2 text-white/50 hover:text-white text-[11px] font-body font-medium uppercase tracking-[0.15em] mb-6 transition-colors"
            >
              <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-0.5" /> Home
            </Link>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
            >
              <p className="text-[10px] font-body font-medium uppercase tracking-[0.3em] text-white/40 mb-3">
                Collection
              </p>
              <h1 className="font-display text-4xl md:text-5xl lg:text-6xl text-white mb-3">
                {collection.name}
              </h1>
              <p className="font-body text-sm md:text-base text-white/60 max-w-xl leading-relaxed">
                {collection.description}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20 py-10 sm:py-16 md:py-24">
        <div className="flex items-end justify-between mb-7 sm:mb-12">
          <p className="text-[11px] font-body font-medium text-muted-foreground uppercase tracking-[0.15em]">
            {collectionProducts.length} fragrance{collectionProducts.length !== 1 ? "s" : ""}
          </p>
        </div>

        {collectionProducts.length === 0 ? (
          <p className="text-center text-muted-foreground py-20 font-body">
            No products in this collection yet.
          </p>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-9 sm:gap-x-6 sm:gap-y-14 md:gap-x-8 md:gap-y-16"
          >
            {collectionProducts.map((product, index) => (
              <motion.div key={product.id} variants={cardVariants} custom={index}>
                <div className="group">
                  <div className="relative mb-3 sm:mb-5">
                    <Link to={`/product/${product.slug || product.id}`} className="relative block aspect-[3/4] overflow-hidden bg-secondary rounded-lg">
                      <motion.img
                        {...pictureOf(product.images?.[0] || product.image, CARD_WIDTHS, CARD_SHAPE)}
                        sizes={CARD_SIZES}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        whileHover={{ scale: 1.04 }}
                        transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
                      />
                      {product.isNew && (
                        <span className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 text-[10px] font-body font-medium uppercase tracking-[0.15em] bg-white/95 text-foreground px-2.5 py-1 rounded-full border border-foreground/20">
                          New
                        </span>
                      )}
                    </Link>
                    {/* Quick add. Where a pointer can hover it is a pill that rises into the picture on
                        hover. A touch screen has no hover, so there it used to be out of reach; it is
                        a round button in the picture's corner instead, always there. */}
                    <button
                      onClick={() => handleQuickAdd(product)}
                      aria-label={`Add ${product.name} to the cart`}
                      className="absolute bottom-2.5 right-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background shadow-lg transition-transform duration-150 ease-out active:scale-95 [@media(hover:hover)_and_(pointer:fine)]:hidden"
                    >
                      <ShoppingBag size={15} strokeWidth={2} />
                    </button>
                    <button
                      onClick={() => handleQuickAdd(product)}
                      className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 translate-y-4 items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-[10px] font-body font-medium uppercase tracking-[0.15em] text-background opacity-0 shadow-lg transition-[transform,opacity] duration-300 hover:bg-foreground/90 group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:flex"
                    >
                      <ShoppingBag size={12} strokeWidth={2} /> Quick Add
                    </button>
                  </div>
                  <Link to={`/product/${product.slug || product.id}`} className="block text-center space-y-1 sm:space-y-1.5">
                    <h3 className="font-display text-[17px] leading-tight sm:text-xl sm:tracking-wider text-balance">{product.name}</h3>
                    <p className="text-[10px] sm:text-[11px] font-body text-muted-foreground uppercase tracking-[0.15em] line-clamp-2">
                      {product.tagline}
                    </p>
                    <p className="text-[13px] sm:text-sm font-body text-foreground/70">
                      From {"\u20B9"}{(product.sizes?.[0]?.price ?? product.price).toLocaleString("en-IN")}
                    </p>
                  </Link>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

      {/* Explore More Collections */}
      {otherCollections.length > 0 && (
        <section className="bg-secondary/30 py-16 md:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20">
            <div className="text-center mb-12">
              <p className="text-[10px] font-body font-medium uppercase tracking-[0.3em] text-accent mb-3">Discover</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold">Explore More Collections</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
              {otherCollections.map((col) => (
                <motion.div
                  key={col.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                >
                  <Link to={`/collection/${col.slug || col.id}`} className="group block relative aspect-[3/4] overflow-hidden rounded-lg">
                    <img
                      {...pictureOf(col.image, [320, 480, 640, 828], CARD_SHAPE)}
                      sizes="(min-width: 768px) 30vw, 92vw"
                      alt={col.name}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                      <h3 className="font-display text-2xl md:text-3xl text-white mb-1.5">{col.name}</h3>
                      <p className="text-[11px] font-body text-white/60 uppercase tracking-[0.15em] mb-3">{col.description}</p>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-body font-medium uppercase tracking-[0.2em] text-white/80 group-hover:text-white transition-colors">
                        Explore <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}
    </Layout>
  );
};

export default CollectionDetail;
