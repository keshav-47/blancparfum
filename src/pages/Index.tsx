import { useEffect } from "react";
import Layout from "@/components/layout/Layout";
import HeroCarousel from "@/components/home/HeroCarousel";
import BrandMarquee from "@/components/home/BrandMarquee";
import FeaturedCollections from "@/components/home/FeaturedCollections";
import ProductGrid from "@/components/home/ProductGrid";
import StatsBand from "@/components/home/StatsBand";
import AssistantHero from "@/components/home/AssistantHero";
import HeroSwipe from "@/components/home/phone/HeroSwipe";
import ConciergePhone from "@/components/home/phone/ConciergePhone";
import CollectionsRail from "@/components/home/phone/CollectionsRail";
import FragranceRail from "@/components/home/phone/FragranceRail";
import SEO from "@/components/SEO";
import { HomeSkeleton } from "@/components/skeletons/PageSkeletons";
import { motion, useScroll, useSpring } from "framer-motion";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchProducts, fetchCollections } from "@/store/slices/productsSlice";
import { useIsMobile } from "@/hooks/use-mobile";

// Smooth reading-progress bar tied to scroll.
const ScrollProgress = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.2 });
  return (
    <motion.div
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2px] bg-accent origin-left z-[60] pointer-events-none"
    />
  );
};

const Index = () => {
  const dispatch = useAppDispatch();
  const { items, loading } = useAppSelector((s) => s.products);
  // A phone gets layouts of its own for the four sections that, on a desktop, are pinned
  // in place and played through with the scroll wheel. Those are worked out in script
  // from the scroll position; a touch screen scrolls off the script's thread, so there
  // they trail the finger, and they hold the page still for screens at a time. The phone
  // layouts use the browser's own scrolling instead (see components/home/phone).
  const phone = useIsMobile();

  useEffect(() => {
    dispatch(fetchProducts());
    dispatch(fetchCollections());
  }, [dispatch]);

  // First load: show the home skeleton until the product data arrives.
  if (loading && items.length === 0) {
    return (
      <Layout>
        <HomeSkeleton />
      </Layout>
    );
  }

  return (
    <Layout>
      <SEO
        canonical="/"
        description="Shop handcrafted Extrait de Parfum by BLANC PARFUM. Luxury niche fragrances for men, women & unisex — crafted in India with the world's rarest ingredients."
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Store",
          "name": "BLANC PARFUM",
          "url": "https://blancparfum.in",
          "description": "Handcrafted Extrait de Parfum. Luxury niche fragrances crafted in India.",
          "priceRange": "\u20B9\u20B9\u20B9",
          "address": {
            "@type": "PostalAddress",
            "addressLocality": "Meerut",
            "addressRegion": "Uttar Pradesh",
            "addressCountry": "IN",
          },
        }}
      />
      {!phone && <ScrollProgress />}
      <main>
        {phone ? <HeroSwipe /> : <HeroCarousel />}
        <BrandMarquee />
        {phone ? <ConciergePhone /> : <AssistantHero />}
        {phone ? <CollectionsRail /> : <FeaturedCollections />}
        <StatsBand />
        {phone ? <FragranceRail /> : <ProductGrid />}
      </main>
    </Layout>
  );
};

export default Index;
