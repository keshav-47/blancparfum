import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Search, X } from "lucide-react";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { fetchProducts, setFilter } from "@/store/slices/productsSlice";
import { ProductGridSkeleton } from "@/components/skeletons/PageSkeletons";
import { BANNER_WIDTHS, CARD_SHAPE, CARD_SIZES, CARD_WIDTHS, FETCH_FIRST, pictureOf } from "@/lib/images";
import type { Product } from "@/types";

const filters = [
  { key: "all", label: "All" },
  { key: "women", label: "Women" },
  { key: "men", label: "Men" },
  { key: "unisex", label: "Unisex" },
  { key: "new", label: "New Arrivals" },
];

const heroData: Record<string, { title: string; subtitle: string; image: string }> = {
  all: {
    title: "The Collection",
    subtitle: "Handcrafted Extrait de Parfum, made with the world's rarest ingredients",
    image: "https://images.unsplash.com/photo-1541643600914-78b084683601?w=1920&q=80",
  },
  women: {
    title: "For Her",
    subtitle: "Florals, musks & golden warmth — fragrances that linger in memory",
    image: "https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?w=1920&q=80",
  },
  men: {
    title: "For Him",
    subtitle: "Oud, leather & smoke — bold scents forged in contrast",
    image: "https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=1920&q=80",
  },
  unisex: {
    title: "Beyond Gender",
    subtitle: "Scent has no boundaries — fragrances for the free-spirited",
    image: "https://images.unsplash.com/photo-1619994403073-2cec844b8e63?w=1920&q=80",
  },
  new: {
    title: "New Arrivals",
    subtitle: "The latest additions to the BLANC universe",
    image: "https://images.unsplash.com/photo-1566977776052-6e61e35bf9be?w=1920&q=80",
  },
};

const containerVariants = {
  hidden: {},
  show: {},
};

/** Only the cards that can be on screen when the page opens come in one after the other. */
const STAGGERED = 6;

// The cards used to come in 70 ms apart, every one of them: the fifty-second arrived
// three and a half seconds after the first, and a phone scrolled down faster than that
// was looking at empty space. Now the first few follow each other closely and the rest
// are simply there.
const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  show: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, delay: Math.min(index, STAGGERED) * 0.03, ease: [0.23, 1, 0.32, 1] as const },
  }),
};

const ShopCard = ({ product, index }: { product: Product; index: number }) => {
  const notes = [
    ...(product.notes?.top?.slice(0, 1) || []),
    ...(product.notes?.heart?.slice(0, 1) || []),
    ...(product.notes?.base?.slice(0, 1) || []),
  ];

  return (
    <motion.div variants={cardVariants} custom={index}>
      <Link to={`/product/${product.slug || product.id}`} className="group block transition-transform duration-150 ease-out active:scale-[0.985]">
        <div className="relative aspect-[3/4] overflow-hidden bg-secondary rounded-lg mb-3 sm:mb-5">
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
          {/* Hover overlay */}
          <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out bg-gradient-to-t from-black/60 via-black/30 to-transparent p-6 pt-16 rounded-b-lg">
            {notes.length > 0 && (
              <p className="text-[10px] text-white/80 uppercase tracking-[0.2em] font-body">
                {notes.join("  /  ")}
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-white/90 text-[10px] font-body font-medium uppercase tracking-[0.15em]">
              Discover <ArrowRight size={11} />
            </div>
          </div>
        </div>
        <div className="text-center space-y-1 sm:space-y-1.5 px-1 sm:px-2">
          <h3 className="font-display text-[17px] leading-tight sm:text-lg md:text-xl sm:tracking-wider text-balance">{product.name}</h3>
          <p className="text-[10px] sm:text-[11px] font-body text-muted-foreground uppercase tracking-[0.15em]">
            Extrait de Parfum
          </p>
          <p className="text-[13px] sm:text-sm font-body text-foreground/70 pt-0.5">
            {product.price > 0
              ? `From \u20B9${product.price.toLocaleString("en-IN")}`
              : ""}
          </p>
        </div>
      </Link>
    </motion.div>
  );
};

const Shop = () => {
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, loading } = useAppSelector((state) => state.products);
  const [query, setQuery] = useState("");

  const category = searchParams.get("category") || "all";
  const hero = heroData[category] || heroData.all;

  useEffect(() => {
    dispatch(fetchProducts());
  }, [dispatch]);

  useEffect(() => {
    dispatch(setFilter(category));
  }, [category, dispatch]);

  const filtered = items.filter((p) => {
    // Category filter
    const matchCat = category === "all" ? true : category === "new" ? p.isNew : p.category === category;
    if (!matchCat) return false;
    // Search filter
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return p.name.toLowerCase().includes(q)
      || p.tagline.toLowerCase().includes(q)
      || p.description?.toLowerCase().includes(q)
      || p.notes?.top?.some(n => n.toLowerCase().includes(q))
      || p.notes?.heart?.some(n => n.toLowerCase().includes(q))
      || p.notes?.base?.some(n => n.toLowerCase().includes(q));
  });

  const handleFilter = (key: string) => {
    setSearchParams(key === "all" ? {} : { category: key });
  };

  return (
    <Layout>
      <SEO
        title={hero.title}
        description={`Shop ${hero.title} — ${hero.subtitle}. Handcrafted Extrait de Parfum by BLANC PARFUM.`}
        canonical={category === "all" ? "/shop" : `/shop?category=${category}`}
      />

      {/* Hero - compact, modern */}
      <section className="relative h-[45vh] md:h-[55vh] w-full overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.img
            key={category}
            {...pictureOf(hero.image, BANNER_WIDTHS)}
            sizes="100vw"
            alt={hero.title}
            {...FETCH_FIRST}
            className="absolute inset-0 w-full h-full object-cover"
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-black/10" />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20 pb-12 md:pb-16">
            <AnimatePresence mode="wait">
              <motion.div
                key={category}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5, delay: 0.15 }}
              >
                <h1 className="font-display text-4xl md:text-5xl lg:text-6xl text-white mb-2">
                  {hero.title}
                </h1>
                <p className="font-body text-sm text-white/60 max-w-lg">
                  {hero.subtitle}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Sticky filters + search */}
      <nav className="sticky top-[76px] md:top-[88px] z-40 px-3 sm:px-4 md:px-6 py-3 pointer-events-none">
        <div className="pointer-events-auto max-w-[1600px] mx-auto rounded-[1.75rem] md:rounded-full bg-background/95 md:bg-background/90 md:backdrop-blur-xl border border-white/60 ring-1 ring-inset ring-white/40 shadow-[0_12px_34px_-14px_rgba(0,0,0,0.28),0_4px_12px_-6px_rgba(0,0,0,0.12)] px-3 sm:px-4 md:px-5 py-2.5">
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:gap-3">
          {/* Search bar */}
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, notes, occasion..."
              enterKeyHint="search"
              className="w-full h-10 md:h-11 pl-10 pr-10 rounded-full bg-secondary/55 border border-border/40 text-base md:text-sm font-body placeholder:text-muted-foreground/55 focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent/25 transition-[box-shadow,border-color]"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                aria-label="Clear the search"
                className="absolute right-1 top-1/2 -translate-y-1/2 p-2.5 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {/* Filter pills */}
          <div className="flex gap-2 overflow-x-auto scrollbar-hide md:flex-none">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => handleFilter(f.key)}
                className={`h-10 px-4 sm:px-5 rounded-full text-[10px] sm:text-[11px] font-body font-medium uppercase tracking-[0.15em] whitespace-nowrap flex-shrink-0 transition-colors duration-200 active:scale-[0.97] ${
                  category === f.key
                    ? "bg-foreground text-background"
                    : "bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          </div>
        </div>
      </nav>

      {/* Product grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20 py-10 sm:py-16 md:py-20">
        {loading && items.length === 0 ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <>
            <AnimatePresence mode="wait">
              {filtered.length === 0 ? (
                <motion.p
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center text-muted-foreground py-24 font-body"
                >
                  No fragrances found in this category.
                </motion.p>
              ) : (
                <motion.div
                  key={category}
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-9 sm:gap-x-6 sm:gap-y-14 md:gap-x-8 md:gap-y-16"
                >
                  {filtered.map((product, index) => (
                    <ShopCard key={product.id} product={product} index={index} />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <p className="text-center text-[11px] text-muted-foreground uppercase tracking-[0.15em] font-body mt-16 pt-8 border-t border-border">
              {filtered.length} fragrance{filtered.length !== 1 ? "s" : ""}
            </p>
          </>
        )}
      </div>
    </Layout>
  );
};

export default Shop;
