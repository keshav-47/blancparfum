import type { ReactNode } from "react";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import ShopMap from "@/components/ShopMap";

const LINK = "underline underline-offset-4 transition-colors hover:text-muted-foreground";

const Contact = () => (
  <Layout>
    <SEO
      title="Contact Us"
      description="Get in touch with BLANC PARFUM. Customer support and order queries."
      canonical="/contact"
    />
    <div className="page-width pb-16 pt-2 md:pb-24 md:pt-10">
      <h1 className="title-page">Contact us</h1>
      <p className="mt-3 max-w-xl font-body leading-relaxed text-muted-foreground">
        A question about an order, or help choosing a fragrance? Write or call, and we will be glad to help.
      </p>

      <div className="mt-8 grid gap-10 md:mt-10 md:grid-cols-[3fr_2fr] lg:grid-cols-2 lg:gap-[72px]">
        <dl className="border-b border-border font-body">
          <Way name="Email" note="We answer within 24–48 hours">
            <a href="mailto:customercare@blancparfum.in" className={LINK}>customercare<wbr />@blancparfum.in</a>
          </Way>
          <Way name="Phone" note="Mon–Sat, 11 AM – 8 PM">
            <a href="tel:+919520280824" className={LINK}>+91 95202 80824</a>
          </Way>
          <Way name="Address">
            BLANC PARFUM<br />
            The Bansuri Cafe<br />
            Gate No. 8, Subharti University<br />
            NH58, Meerut, Uttar Pradesh 250002
          </Way>
          <Way name="Open">
            Mon–Sat, 11 AM – 8 PM<br />
            Sun, 12 PM – 6 PM
          </Way>
          <Way name="Instagram">
            <a href="https://www.instagram.com/blanc.parfume/" target="_blank" rel="noopener noreferrer" className={LINK}>@blanc.parfume</a>
          </Way>
        </dl>
        <ShopMap className="h-[360px] md:h-full md:min-h-[400px]" />
      </div>
    </div>
  </Layout>
);

/** One line of the list: what it is on the left, the thing itself on the right. */
const Way = ({ name, note, children }: { name: string; note?: string; children: ReactNode }) => (
  <div className="grid grid-cols-[72px_1fr] gap-3 lg:grid-cols-[92px_1fr] border-t border-border py-5 leading-[1.7]">
    <dt className="text-sm leading-[1.95] text-muted-foreground">{name}</dt>
    <dd className="min-w-0 break-words">
      {children}
      {note && <span className="block text-sm text-muted-foreground">{note}</span>}
    </dd>
  </div>
);

export default Contact;
