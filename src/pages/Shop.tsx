import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import FragranceGrid from "@/components/FragranceGrid";
import Layout from "@/components/layout/Layout";
import Nothing from "@/components/Nothing";
import SEO from "@/components/SEO";
import { ProductGridSkeleton } from "@/components/skeletons/PageSkeletons";
import { useReturnToPlace } from "@/hooks/use-return-to-place";
import { FROM_THE_SHOP, matches } from "@/lib/fragrance";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchProducts } from "@/store/slices/productsSlice";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "women", label: "Women" },
  { key: "men", label: "Men" },
  { key: "unisex", label: "Unisex" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

/** What a search engine is told about each part of the shop. */
const ABOUT: Record<Filter, { title: string; subtitle: string }> = {
  all: { title: "The Collection", subtitle: "Handcrafted Extrait de Parfum, made with the world's rarest ingredients" },
  women: { title: "For Her", subtitle: "Florals, musks & golden warmth — fragrances that linger in memory" },
  men: { title: "For Him", subtitle: "Oud, leather & smoke — bold scents forged in contrast" },
  unisex: { title: "Beyond Gender", subtitle: "Scent has no boundaries — fragrances for the free-spirited" },
};

/** The words last searched for, kept while the visitor looks at a fragrance: coming back finds the same list. */
let lastSearch = { visit: "", words: "" };

const Shop = () => {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, loading, error } = useAppSelector((state) => state.products);

  // While this page fades out the address is already the next page's, which names no
  // category: without this the list would jump back to "All" on its way out
  const asked = useRef(searchParams.get("category"));
  if (location.pathname.startsWith("/shop")) asked.current = searchParams.get("category");
  const filter: Filter = FILTERS.find(({ key }) => key === asked.current)?.key ?? "all";

  const [words, setWords] = useState(() => (lastSearch.visit === location.key ? lastSearch.words : ""));
  const [searching, setSearching] = useState(words !== "");
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => { dispatch(fetchProducts()); }, [dispatch]);
  useReturnToPlace(items.length > 0);

  const search = (typed: string) => {
    setWords(typed);
    lastSearch = { visit: location.key, words: typed };
  };
  const show = (key: Filter) => setSearchParams(key === "all" ? {} : { category: key });

  // Searching looks through every fragrance, so it starts from "All"
  const openSearch = () => {
    moveFocus.current = true;
    if (filter !== "all") show("all");
    setSearching(true);
  };
  const closeSearch = () => {
    moveFocus.current = true;
    search("");
    setSearching(false);
  };
  // The field and its button take each other's place: whoever uses a keyboard is kept where they were
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (searching ? field : opener).current?.focus();
  }, [searching]);

  // A search belongs to the visit it was typed in. Going elsewhere in the shop without leaving
  // this page (back, a link in the footer) shows that visit's list: one part of the shop cut
  // short by words from before would have nothing on it to say so.
  useEffect(() => {
    if (!location.pathname.startsWith("/shop")) return;
    const typedHere = lastSearch.visit === location.key ? lastSearch.words : "";
    setWords(typedHere);
    if (typedHere) setSearching(true);
    else if (filter !== "all") setSearching(false);
  }, [location.pathname, location.key, filter]);

  const found = items.filter((product) => (filter === "all" || product.category === filter) && matches(product, words.trim()));

  return (
    <Layout>
      <SEO
        title={ABOUT[filter].title}
        description={`Shop ${ABOUT[filter].title} — ${ABOUT[filter].subtitle}. Handcrafted Extrait de Parfum by BLANC PARFUM.`}
        canonical={filter === "all" ? "/shop" : `/shop?category=${filter}`}
      />

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-2 sm:px-6 md:px-12 md:pb-24 md:pt-10 lg:px-20">
        <h1 className="font-display text-4xl font-semibold leading-tight md:text-5xl">The Collection</h1>

        <div className="mb-6 mt-4 flex h-11 items-center gap-1.5 md:mb-9 md:mt-5">
          {searching ? (
            <>
              <input
                ref={field}
                type="search"
                value={words}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeSearch();
                  if (e.key === "Enter") e.currentTarget.blur(); // puts a phone's keyboard away
                }}
                placeholder="Search"
                aria-label="Search the fragrances"
                enterKeyHint="search"
                // 16px text: anything smaller makes an iPhone zoom the page when the box is tapped
                className="h-11 min-w-0 flex-1 rounded-full border border-border bg-background px-[18px] font-body text-base placeholder:text-muted-foreground focus:border-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              <button type="button" onClick={closeSearch} aria-label="Close the search" className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center">
                <X size={20} strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <div role="group" aria-label="Show fragrances for" className="flex items-center gap-1.5 max-[359px]:gap-0">
                {FILTERS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => show(key)}
                    aria-pressed={filter === key}
                    className={`h-10 rounded-full px-[15px] font-body text-[11px] max-[359px]:px-[11px] max-[359px]:tracking-[0.1em] font-medium uppercase tracking-[0.15em] transition-colors duration-200 ${
                      filter === key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button ref={opener} type="button" onClick={openSearch} aria-label="Search" className="-mr-3 ml-auto flex h-11 w-11 shrink-0 items-center justify-center">
                <Search size={20} strokeWidth={1.5} />
              </button>
            </>
          )}
        </div>

        {items.length === 0 && (loading || !error) ? (
          <ProductGridSkeleton count={6} />
        ) : items.length === 0 ? (
          <Nothing says="The fragrances could not be loaded." offers="Try again" onAccept={() => dispatch(fetchProducts())} />
        ) : found.length === 0 ? (
          <Nothing says="Nothing found." offers="Show all fragrances" onAccept={searching ? closeSearch : () => show("all")} />
        ) : (
          <FragranceGrid products={found} opensThePage linkState={FROM_THE_SHOP} />
        )}
        {/* For someone who cannot see the list change as they type or choose */}
        <p role="status" className="sr-only">
          {items.length > 0 && `${found.length} ${found.length === 1 ? "fragrance" : "fragrances"}`}
        </p>
      </div>
    </Layout>
  );
};

export default Shop;
