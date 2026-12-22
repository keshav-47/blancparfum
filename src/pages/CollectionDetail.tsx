import { useCallback, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import FragranceGrid from "@/components/FragranceGrid";
import Layout from "@/components/layout/Layout";
import Nothing from "@/components/Nothing";
import SEO from "@/components/SEO";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { fetchProducts, fetchCollections } from "@/store/slices/productsSlice";
import { CollectionDetailSkeleton } from "@/components/skeletons/PageSkeletons";
import { BANNER_WIDTHS, CARD_SHAPE, FETCH_FIRST, pictureOf } from "@/lib/images";

const CollectionDetail = () => {
  const { slug } = useParams();
  const dispatch = useAppDispatch();
  const { items: products, collections, productsLoaded, collectionsLoaded, loading, error } = useAppSelector((s) => s.products);

  const load = useCallback(() => {
    if (!productsLoaded) dispatch(fetchProducts());
    if (!collectionsLoaded) dispatch(fetchCollections());
  }, [dispatch, productsLoaded, collectionsLoaded]);
  useEffect(load, [load]);

  const collection = collections.find((c) => c.slug === slug || c.id === slug);

  const incomplete = !productsLoaded || !collectionsLoaded;

  // Data still arriving — show the matching skeleton instead of flashing "not found" or "no products".
  if (incomplete && (loading || !error)) {
    return (
      <Layout>
        <CollectionDetailSkeleton />
      </Layout>
    );
  }

  if (incomplete) {
    return (
      <Layout>
        <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 md:px-12 lg:px-20">
          <Nothing says="This collection could not be loaded." offers="Try again" onAccept={load} />
        </div>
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
          <FragranceGrid products={collectionProducts} />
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
