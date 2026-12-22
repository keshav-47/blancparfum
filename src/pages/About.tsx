import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import ShopMap from "@/components/ShopMap";
import { Button } from "@/components/ui/button";
import { BANNER_WIDTHS, FETCH_FIRST, pictureOf } from "@/lib/images";

const HOW_WE_WORK = [
  { title: "Made by hand", text: "Every fragrance is made by hand, in small batches and limited quantities." },
  { title: "Rare ingredients", text: "We look for the finest materials, from the oud of Assam to Bulgarian rose." },
  { title: "Start small", text: "Every fragrance comes in 10, 30 and 50 ml, so you can live with a small bottle before you choose a larger one." },
];

const About = () => (
  <Layout>
    <SEO
      title="About"
      description="BLANC PARFUM — An Indian perfume house making handcrafted Extrait de Parfum with rare ingredients."
      canonical="/about"
    />

    <section className="relative h-[50vh] w-full overflow-hidden md:h-[60vh]">
      <img
        {...pictureOf("https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?w=1920&q=80", BANNER_WIDTHS)}
        sizes="100vw"
        alt=""
        {...FETCH_FIRST}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
      <div className="page-width absolute inset-x-0 bottom-0 pb-10 md:pb-16">
        <h1 className="title-page max-w-md text-white">The Art of Fine Fragrance</h1>
      </div>
    </section>

    <section className="page-width py-16 md:py-24">
      <div className="grid items-center gap-10 md:grid-cols-2 md:gap-[72px]">
        <img
          {...pictureOf("https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?w=800&q=80", [480, 640, 828, 1080], [4, 5])}
          sizes="(min-width: 1280px) 524px, (min-width: 768px) 43vw, 92vw"
          alt=""
          loading="lazy"
          decoding="async"
          className="aspect-[4/5] w-full rounded-xl bg-secondary object-cover"
        />
        <div>
          <h2 className="title-section">Rooted in tradition</h2>
          <div className="mt-5 max-w-[460px] space-y-4 font-body leading-[1.7] text-foreground/75">
            <p>
              BLANC PARFUM is an Indian perfume house. Our perfumers draw on the long tradition of the
              subcontinent: the smoky warmth of aged oud, the sweetness of jasmine sambac, the earthy
              depth of vetiver.
            </p>
            <p>
              Every fragrance we make is an Extrait de Parfum, the highest concentration of perfume oil.
              It is rich, and it lasts.
            </p>
          </div>
          <Button asChild size="pill" className="mt-8">
            <Link to="/shop">Shop all fragrances</Link>
          </Button>
        </div>
      </div>
    </section>

    <section className="page-width pb-16 md:pb-24">
      <h2 className="title-section">How we work</h2>
      <div className="mt-6 grid gap-x-7 gap-y-6 md:mt-8 md:grid-cols-3">
        {HOW_WE_WORK.map(({ title, text }) => (
          <div key={title} className="border-t border-border pt-5">
            <h3 className="font-display text-[22px] leading-tight">{title}</h3>
            <p className="mt-2 max-w-sm font-body text-sm leading-[1.7] text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </section>

    <section className="page-width pb-16 md:pb-24">
      <h2 className="title-section">Visit us</h2>
      <div className="mt-6 grid gap-8 md:mt-8 md:grid-cols-3 md:gap-7">
        <div className="space-y-5 font-body text-sm leading-[1.7]">
          <p>
            BLANC PARFUM<br />
            The Bansuri Cafe<br />
            Gate No. 8, Subharti University<br />
            NH58, Meerut, Uttar Pradesh 250002
          </p>
          <p>
            Mon–Sat, 11 AM – 8 PM<br />
            Sun, 12 PM – 6 PM
          </p>
          <p>
            <Link to="/contact" className="underline underline-offset-4 transition-colors hover:text-muted-foreground">Contact us</Link>
          </p>
        </div>
        <ShopMap className="h-[320px] md:col-span-2 md:h-[380px]" />
      </div>
    </section>
  </Layout>
);

export default About;
