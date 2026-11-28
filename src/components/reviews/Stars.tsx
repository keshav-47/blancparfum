import { Star } from "lucide-react";

const FIVE = [1, 2, 3, 4, 5];

/** A rating as stars, to the nearest half. Read aloud as "4.5 out of 5". */
export const Stars = ({ rating, size = 14 }: { rating: number; size?: number }) => {
  const shown = Math.round(Math.min(5, Math.max(0, rating)) * 2) / 2;
  return (
    <span role="img" aria-label={`${Number(rating.toFixed(1))} out of 5`} className="inline-flex items-center gap-0.5 align-middle">
      {FIVE.map((star) => {
        const filled = Math.min(1, Math.max(0, shown - (star - 1)));
        return (
          <span key={star} className="relative inline-block" style={{ width: size, height: size }} aria-hidden>
            <Star size={size} strokeWidth={1.5} className="absolute inset-0 text-foreground/20" />
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${filled * 100}%` }}>
              <Star size={size} strokeWidth={1.5} className="fill-accent text-accent" />
            </span>
          </span>
        );
      })}
    </span>
  );
};

interface StarInputProps {
  /** 0 while nothing has been chosen. */
  value: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
}

/** Five stars to choose a rating from; works with the keyboard as a group of radio buttons. */
export const StarInput = ({ value, onChange, disabled }: StarInputProps) => (
  <div role="radiogroup" aria-label="Your rating" className="inline-flex gap-1">
    {FIVE.map((star) => (
      <button
        key={star}
        type="button"
        role="radio"
        aria-checked={value === star}
        aria-label={star === 1 ? "1 star" : `${star} stars`}
        disabled={disabled}
        onClick={() => onChange(star)}
        className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:pointer-events-none"
      >
        <Star
          size={26}
          strokeWidth={1.5}
          className={star <= value ? "fill-accent text-accent" : "text-foreground/25"}
        />
      </button>
    ))}
  </div>
);
