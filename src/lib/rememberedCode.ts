// The code a customer applied is remembered for the visit, so leaving the cart to
// add one more perfume does not lose it. A link in a WhatsApp offer puts its code
// here too, and the cart applies it. sessionStorage can be unavailable (private
// windows with storage blocked); the code then simply lasts as long as the page.
const REMEMBERED_CODE = "bp_coupon_code";

export const rememberedCode = (): string | null => {
  try { return sessionStorage.getItem(REMEMBERED_CODE); } catch { return null; }
};

export const rememberCode = (code: string | null) => {
  try {
    if (code) sessionStorage.setItem(REMEMBERED_CODE, code);
    else sessionStorage.removeItem(REMEMBERED_CODE);
  } catch { /* nothing to remember it in */ }
};

/**
 * A discount code as it may arrive in a link: "?code=festive10". Anything that could
 * not be a code is ignored, so that nothing typed into an address ends up shown on the page.
 */
export const codeFromLink = (value: string | null): string | null => {
  const code = value?.trim().toUpperCase() ?? "";
  return /^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(code) ? code : null;
};
