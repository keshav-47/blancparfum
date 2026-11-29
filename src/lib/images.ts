/**
 * Pictures at the size a screen shows them.
 *
 * The catalogue's pictures come from image services (Unsplash's for the placeholder
 * photos, Cloudinary for what the store uploads) that cut and scale a picture to order,
 * from what the address asks for. Left as they are stored, a phone was sent the same
 * 1920-pixel-wide landscape photo a desktop gets, to fill a tall, narrow screen: most of
 * it cropped away, and the part that showed stretched until it was soft.
 *
 * These helpers ask for the picture already cut to the shape of the box it goes in, at
 * a handful of widths. The browser picks the one that suits the screen (`srcSet` with
 * `sizes`), in the newest format it can read.
 */

/** A box's shape as [width, height]: [3, 4] is three wide, four high. */
export type Aspect = readonly [number, number];

/** The widths pictures are asked for. A fixed ladder, so that the same few files are reused everywhere. */
export const WIDTHS = [160, 240, 320, 480, 640, 828, 1080, 1440, 1920] as const;

const UNSPLASH_HOST = "images.unsplash.com";
const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
/** Sharp enough for photographs, at roughly half the bytes of the services' own default. */
const QUALITY = 70;

const heightFor = (width: number, [wide, high]: Aspect) => Math.round((width * high) / wide);

/**
 * The address of `src` at `width` pixels wide, cut to `aspect` when one is given.
 * A picture from anywhere else comes back as it was.
 */
export const sized = (src: string, width: number, aspect?: Aspect): string => {
  if (!src) return src;

  const cloudinary = CLOUDINARY.exec(src);
  if (cloudinary) {
    const shape = aspect ? `c_fill,w_${width},h_${heightFor(width, aspect)}` : `c_limit,w_${width}`;
    return `${cloudinary[1]}f_auto,q_auto,${shape}/${cloudinary[2]}`;
  }

  let address: URL;
  try {
    address = new URL(src);
  } catch {
    return src; // a path inside the site, or not an address at all
  }
  if (address.hostname !== UNSPLASH_HOST) return src;

  address.searchParams.set("w", String(width));
  address.searchParams.set("q", String(QUALITY));
  address.searchParams.set("auto", "format");
  address.searchParams.set("fit", "crop");
  if (aspect) address.searchParams.set("h", String(heightFor(width, aspect)));
  else address.searchParams.delete("h");
  return address.toString();
};

/** A product card's picture: three wide, four high. */
export const CARD_SHAPE: Aspect = [3, 4];
/** A product card in the shop's grid: half a phone's width, up to a third of a wide page on a sharp screen. */
export const CARD_WIDTHS = [240, 320, 480, 640, 828] as const;
/** How wide such a card is on screen, for `sizes`: two a row on a phone and a tablet, three on a desktop. */
export const CARD_SIZES = "(min-width: 1280px) 380px, (min-width: 1024px) 30vw, 46vw";
/** A picture as wide as the window, from a phone's width to a wide desktop's. */
export const BANNER_WIDTHS = [640, 828, 1080, 1440, 1920] as const;

/**
 * For spreading onto the one `<img>` a page is waiting for (its first, largest picture):
 * the browser fetches it ahead of everything else it has found. Written as the plain
 * HTML attribute, because this version of React does not know the camel-cased prop.
 */
export const FETCH_FIRST: Record<string, string> = { fetchpriority: "high" };

/** True for a picture these helpers can ask for at another size. */
export const canBeSized = (src: string | undefined): boolean => !!src && sized(src, 1) !== src;

/**
 * What an `<img>` needs to let the browser choose: the picture at each of `widths`.
 * Undefined for a picture that only exists at one size.
 */
export const srcSetFor = (src: string | undefined, widths: readonly number[], aspect?: Aspect): string | undefined => {
  if (!src || !canBeSized(src)) return undefined;
  return widths.map((width) => `${sized(src, width, aspect)} ${width}w`).join(", ");
};

/**
 * The attributes of a picture that fills a box of `aspect`, for spreading onto an `<img>`
 * next to a `sizes` that says how wide the box is on screen.
 *
 * @param widths the widths worth offering: from the box at its narrowest on an ordinary
 *   screen up to the box at its widest on a sharp one
 */
export const pictureOf = (src: string | undefined, widths: readonly number[], aspect?: Aspect) => {
  const picture = src ?? "";
  // The plain address is what a browser without `srcSet` shows, and what a crawler reads
  const middle = widths[Math.floor(widths.length / 2)];
  return { src: sized(picture, middle, aspect), srcSet: srcSetFor(picture, widths, aspect) };
};
