import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { rupees } from "@/lib/fragrance";

const SIZES = [
  { ml: 10, price: 1299, lasts: "2–3 weeks of daily wear" },
  { ml: 30, price: 2499, lasts: "2–3 months of daily wear" },
  { ml: 50, price: 3999, lasts: "4–6 months of daily wear" },
];
const TERMS = [
  { title: "Delivery", text: "Free on every order, anywhere in India." },
  { title: "Payment", text: "UPI, cards and net banking, handled by Razorpay." },
  { title: "Returns", text: "Sealed bottles can be returned within 7 days." },
];

const Pricing = () => (
  <Layout>
    <SEO
      title="Pricing"
      description="BLANC PARFUM pricing — Handcrafted Extrait de Parfum starting from ₹1,299. Free shipping on all orders."
      canonical="/pricing"
    />
    <div className="page-width pb-16 pt-2 md:pb-24 md:pt-10">
      <h1 className="title-page">Sizes and prices</h1>
      <p className="mt-3 max-w-xl font-body leading-relaxed text-muted-foreground">
        Every fragrance is an Extrait de Parfum, the highest concentration of perfume oil, and comes in the same three sizes. Prices include taxes.
      </p>

      <div className="mt-8 grid gap-3 md:mt-10 md:grid-cols-3 md:gap-7">
        {SIZES.map(({ ml, price, lasts }) => (
          <div key={ml} className="flex items-end justify-between gap-4 rounded-xl border border-border p-6 md:block md:p-8">
            <div>
              <h2 className="font-display text-3xl font-semibold leading-none md:text-4xl">{ml} ml</h2>
              <p className="mt-3 font-body text-sm text-muted-foreground">{lasts}</p>
            </div>
            <p className="font-body text-lg md:mt-6">{rupees(price)}</p>
          </div>
        ))}
      </div>
      <Button asChild size="pill" className="mt-8">
        <Link to="/shop">Shop all fragrances</Link>
      </Button>

      <div className="mt-14 grid gap-x-7 gap-y-6 md:mt-20 md:grid-cols-3">
        {TERMS.map(({ title, text }) => (
          <div key={title} className="border-t border-border pt-5">
            <h2 className="font-display text-[22px] leading-tight">{title}</h2>
            <p className="mt-2 font-body text-sm leading-[1.7] text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </div>
  </Layout>
);

export default Pricing;
