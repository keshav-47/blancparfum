/**
 * An amount in rupees as the store writes it: "₹2,598" for a whole amount,
 * "₹259.80" when there are paise. A discount is often not a whole number.
 */
export const rupees = (amount: number): string => {
  const whole = Math.abs(amount - Math.round(amount)) < 0.005;
  return "₹" + amount.toLocaleString("en-IN", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
};

/** True when two amounts are the same to the paisa; sums of prices are not always exact in floating point. */
export const sameAmount = (a: number, b: number): boolean => Math.abs(a - b) < 0.005;
