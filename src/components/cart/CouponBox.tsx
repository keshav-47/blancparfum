import { useState, type FormEvent } from "react";
import { Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { previewCoupon } from "@/api/couponApi";
import { serverMessage } from "@/api/errors";
import type { CouponPreview } from "@/types";

interface Props {
  /** The code in use, or null while there is none. */
  applied: CouponPreview | null;
  onApplied: (preview: CouponPreview) => void;
  onRemoved: () => void;
}

/**
 * Where a signed-in customer enters a discount code. The server works out what the
 * code takes off their cart; this only shows the answer, or the reason it was refused.
 */
const CouponBox = ({ applied, onApplied, onRemoved }: Props) => {
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [refusal, setRefusal] = useState("");

  const apply = async (event: FormEvent) => {
    event.preventDefault();
    const typed = code.trim();
    if (!typed || checking) return;

    setChecking(true);
    setRefusal("");
    try {
      onApplied(await previewCoupon(typed));
      setCode("");
    } catch (error) {
      setRefusal(serverMessage(error) ?? "We could not check this code. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  if (applied) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-body font-medium uppercase tracking-[0.13em]">
            <Tag size={12} strokeWidth={1.5} /> {applied.code} applied
          </p>
          {applied.description && (
            <p className="mt-0.5 break-words text-[11px] text-muted-foreground font-body">{applied.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onRemoved}
          aria-label={`Remove the code ${applied.code}`}
          className="-mr-1 flex-shrink-0 p-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={apply} noValidate>
      <label htmlFor="coupon-code" className="text-[11px] font-body font-medium uppercase tracking-[0.15em] text-muted-foreground">
        Discount code
      </label>
      <div className="mt-1.5 flex gap-2">
        <Input
          id="coupon-code"
          value={code}
          onChange={(e) => { setCode(e.target.value.toUpperCase()); setRefusal(""); }}
          placeholder="Enter code"
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={refusal ? true : undefined}
          aria-describedby={refusal ? "coupon-code-refusal" : undefined}
          className={`h-10 min-w-0 flex-1 bg-background font-body placeholder:text-muted-foreground/45 ${refusal ? "border-destructive" : ""}`}
        />
        <Button
          type="submit"
          variant="outline"
          disabled={checking || !code.trim()}
          className="h-10 flex-shrink-0 rounded-full px-5 text-[11px] font-body font-medium uppercase tracking-[0.15em]"
        >
          {checking ? "Checking…" : "Apply"}
        </Button>
      </div>
      {refusal && (
        <p id="coupon-code-refusal" role="alert" className="mt-1.5 text-[11px] text-destructive font-body">{refusal}</p>
      )}
    </form>
  );
};

export default CouponBox;
