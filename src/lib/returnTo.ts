/**
 * Where to send a customer after they sign in. The value comes from the page
 * address, so anyone can put anything there in a link they hand out. Only a path
 * inside this site is accepted: browsers read "//evil.example" and "/\evil.example"
 * as another site, and a link like that would walk a customer from our real
 * sign-in page straight to someone else's.
 */
export const safeReturnTo = (value: string | null | undefined): string => {
  if (!value || !value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.includes("\\")) return "/";
  // Tabs and line breaks are dropped by browsers before the address is read
  for (let i = 0; i < value.length; i += 1) {
    if (value.charCodeAt(i) < 32) return "/";
  }
  return value;
};
