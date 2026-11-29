/** The pictures the home page opens with, shared by its desktop and its phone layout. */
export interface HeroSlide {
  image: string;
  label: string;
  /** Two lines, split at the line break. */
  title: string;
  cta: string;
  /** Which part of the shop the button opens: "all", or a category. */
  filter: string;
}

export const heroSlides: HeroSlide[] = [
  {
    image: "https://images.unsplash.com/photo-1541643600914-78b084683601?w=1920&q=80",
    label: "The Collection",
    title: "The Art\nof Scent",
    cta: "Explore All",
    filter: "all",
  },
  {
    image: "https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?w=1920&q=80",
    label: "Women's Edit",
    title: "Lumiere\nd'Or",
    cta: "Shop Women",
    filter: "women",
  },
  {
    image: "https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=1920&q=80",
    label: "Men's Edit",
    title: "Noir\nAbsolu",
    cta: "Shop Men",
    filter: "men",
  },
];

/** Where a slide's button leads. */
export const shopAddressFor = (slide: HeroSlide) => (slide.filter === "all" ? "/shop" : `/shop?category=${slide.filter}`);

/** How long a slide stays before the next one comes by itself. */
export const SLIDE_MS = 6000;
