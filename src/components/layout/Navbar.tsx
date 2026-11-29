import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, User, Menu, X, Shield } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppSelector } from "@/store/hooks";
// The logo at the size it is shown. (blanc-logo.png beside it is the full-size original, kept as the source.)
import logo from "@/assets/blanc-logo-240.png";

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const cartItems = useAppSelector((state) => state.cart.items);
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const isAdmin = isAuthenticated && user?.role === "ADMIN";
  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  // Bounce cart badge when count changes
  const [cartBounce, setCartBounce] = useState(false);
  const prevCount = useRef(cartCount);
  useEffect(() => {
    if (cartCount > prevCount.current) {
      setCartBounce(true);
      const t = setTimeout(() => setCartBounce(false), 600);
      return () => clearTimeout(t);
    }
    prevCount.current = cartCount;
  }, [cartCount]);

  const navLinks = [
    { to: "/shop", label: "Shop" },
    { to: "/custom", label: "Bespoke" },
    { to: "/about", label: "About" },
  ];

  return (
    <header className="fixed top-3 md:top-4 inset-x-0 z-50 px-3 sm:px-4 md:px-6 pointer-events-none">
      <nav className="pointer-events-auto relative max-w-[1600px] mx-auto flex items-center justify-between h-14 md:h-16 px-6 md:px-10 rounded-full bg-background/95 md:bg-background/85 md:backdrop-blur-xl border border-white/60 ring-1 ring-inset ring-white/40 shadow-[0_12px_34px_-12px_rgba(0,0,0,0.32),0_4px_12px_-4px_rgba(0,0,0,0.14)]">
        {/* Left nav */}
        <div className="hidden md:flex items-center gap-10">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="text-[11px] font-body font-medium uppercase tracking-[0.18em] text-foreground/60 hover:text-foreground transition-colors duration-300"
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Mobile menu button */}
        {/* The padding makes it a target a thumb can hit; the same margin taken back keeps it where it was */}
        <button
          className="md:hidden -m-3 p-3 text-foreground/70 hover:text-foreground transition-colors active:opacity-60"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        {/* Logo */}
        <Link to="/" className="absolute left-1/2 -translate-x-1/2">
          <img src={logo} alt="BLANC" width={300} height={240} className="h-10 md:h-12 w-auto" />
        </Link>

        {/* Right icons */}
        <div className="flex items-center gap-6">
          {/* (the two icons carry the same thumb-sized padding as the menu button) */}
          {isAdmin && (
            <Link
              to="/admin"
              className="hidden sm:flex items-center gap-1.5 text-[10px] uppercase tracking-[0.15em] font-body font-medium text-foreground/60 hover:text-foreground transition-colors border border-border/60 rounded-full px-3 py-1"
            >
              <Shield size={11} />
              Admin
            </Link>
          )}
          <Link to={isAuthenticated ? "/profile" : "/login"} aria-label={isAuthenticated ? "Your account" : "Sign in"} className="-m-3 p-3 text-foreground/60 hover:text-foreground transition-colors duration-300 active:opacity-60">
            <User size={18} strokeWidth={1.5} />
          </Link>
          <Link to="/cart" aria-label="Cart" className="relative -m-3 p-3 text-foreground/60 hover:text-foreground transition-colors duration-300 active:opacity-60">
            <ShoppingBag size={18} strokeWidth={1.5} />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={cartBounce ? { scale: 1.8 } : { scale: 1 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="absolute top-1.5 right-1.5 bg-accent text-accent-foreground text-[9px] font-body font-semibold rounded-full w-4 h-4 flex items-center justify-center"
                >
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
        </div>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="pointer-events-auto md:hidden mt-2 mx-1 rounded-2xl bg-background border border-border/50 shadow-xl overflow-hidden"
          >
            <div className="flex flex-col items-center gap-6 py-8">
              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-body font-medium uppercase tracking-[0.2em] text-foreground/60 hover:text-foreground transition-colors"
                >
                  {link.label}
                </Link>
              ))}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-body font-medium uppercase tracking-[0.2em] text-foreground/60 hover:text-foreground transition-colors"
                >
                  Admin
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
