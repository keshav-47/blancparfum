import { useCallback, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import FragranceGrid from "@/components/FragranceGrid";
import Layout from "@/components/layout/Layout";
import Nothing from "@/components/Nothing";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import CollectionsRail from "@/components/home/phone/CollectionsRail";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { fetchProducts, fetchCollections } from "@/store/slices/productsSlice";
import { CollectionDetailSkeleton } from "@/components/skeletons/PageSkeletons";
import { BANNER_WIDTHS, CARD_SHAPE, FETCH_FIRST, pictureOf } from "@/lib/images";

const CollectionDetail = () => {
  const { slug } = useParams();
  const dispatch = useAppDispatch();
  const phone = useIsMobile();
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
        <div className="page-width flex min-h-[60vh] flex-col items-start justify-center pt-24">
          <h1 className="title-page">Collection not found</h1>
          <Button asChild size="pill" className="mt-8"><Link to="/shop">Go to the shop</Link></Button>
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20 pb-10 md:pb-16 w-full">
            <Link
              to="/"
              className="mb-2 inline-flex h-11 items-center gap-2 font-body text-sm text-white/80 transition-colors hover:text-white"
            >
              <ArrowLeft size={16} strokeWidth={1.5} /> Home
            </Link>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
            >
              <h1 className="title-page mb-2 text-white">
                {collection.name}
              </h1>
              <p className="font-body text-white/80 max-w-xl leading-relaxed">
                {collection.description}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20 py-10 sm:py-16 md:py-24">
        {collectionProducts.length === 0 ? (
          <p className="py-10 font-body text-muted-foreground">
            No products in this collection yet.
          </p>
        ) : (
          <FragranceGrid products={collectionProducts} />
        )}
      </section>

      {/* Explore More Collections */}
      {phone && <CollectionsRail title="Other collections" without={collection.id} />}
      {!phone && otherCollections.length > 0 && (
        <section className="page-width pb-24">
          <h2 className="title-section mb-9">Other collections</h2>
          <div className="grid grid-cols-3 gap-7">
            {otherCollections.map((col) => (
              <Link key={col.id} to={`/collection/${col.slug || col.id}`} className="group block">
                <div className="aspect-[3/4] overflow-hidden rounded-lg bg-secondary">
                  <img
                    {...pictureOf(col.image, [240, 320, 480, 640, 828], CARD_SHAPE)}
                    sizes="(min-width: 1280px) 356px, 27vw"
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <h3 className="mt-3 font-display text-[22px] font-medium leading-tight md:mt-4">{col.name}</h3>
                {col.description && <p className="mt-1 font-body text-sm text-muted-foreground">{col.description}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </Layout>
  );
};

export default CollectionDetail;
