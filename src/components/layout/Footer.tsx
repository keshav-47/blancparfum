import { Link } from "react-router-dom";
import { Instagram } from "lucide-react";
import logo from "@/assets/blanc-logo-240.png";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { label: "All fragrances", to: "/shop" },
      { label: "Women", to: "/shop?category=women" },
      { label: "Men", to: "/shop?category=men" },
      { label: "Unisex", to: "/shop?category=unisex" },
      { label: "Sizes and prices", to: "/pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", to: "/about" },
      { label: "Contact", to: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms & Conditions", to: "/terms" },
      { label: "Refund Policy", to: "/refund-policy" },
    ],
  },
];
const LINK = "font-body text-sm text-white/70 transition-colors duration-200 hover:text-white";

const Footer = () => (
  <footer className="bg-foreground text-white">
    <div className="page-width py-12 md:py-16">
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-4 md:gap-7">
        <div className="col-span-2 md:col-span-1">
          {/* The picture has empty room around the mark: taken back, so that the mark starts where the text does */}
          <img src={logo} alt="BLANC" width={300} height={240} className="-ml-[7px] h-14 w-auto brightness-0 invert" />
          <p className="mt-4 max-w-[260px] font-body text-sm leading-relaxed text-white/70">
            Handcrafted Extrait de Parfum made with the world's rarest ingredients.
          </p>
          <a
            href="https://www.instagram.com/blanc.parfume/"
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 inline-flex h-10 items-center gap-2 ${LINK}`}
          >
            <Instagram size={16} strokeWidth={1.5} /> Instagram
          </a>
        </div>

        {/* On a phone the shop's links fill the left column and the two short lists share the right one */}
        {COLUMNS.map(({ title, links }, i) => (
          <div key={title} className={i === 0 ? "row-span-2 md:row-span-1" : undefined}>
            <h2 className="mb-2 font-body text-sm font-medium text-white">{title}</h2>
            <ul>
              {links.map(({ label, to }) => (
                <li key={to}>
                  <Link to={to} className={`inline-flex h-10 items-center md:h-9 ${LINK}`}>{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-10 border-t border-white/15 pt-6 font-body text-[13px] text-white/60 md:mt-14">
        &copy; {new Date().getFullYear()} BLANC PARFUM. All rights reserved.
      </p>
    </div>
  </footer>
);

export default Footer;
