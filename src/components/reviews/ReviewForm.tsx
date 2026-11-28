import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StarInput } from "@/components/reviews/Stars";
import { submitReview } from "@/api/reviewApi";
import { serverMessage } from "@/api/errors";
import type { MyReview } from "@/types";

const REVIEW_LIMIT = 1500;

interface Props {
  productId: string;
  /** What the customer wrote before, when they are changing it. */
  written?: MyReview | null;
  onSaved: (review: MyReview) => void;
  onCancel?: () => void;
}

/** A rating and a few words about a perfume the customer has received. The store approves it before it is shown. */
const ReviewForm = ({ productId, written, onSaved, onCancel }: Props) => {
  const [rating, setRating] = useState(written?.rating ?? 0);
  const [body, setBody] = useState(written?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (rating < 1) {
      setProblem("Choose a rating from 1 to 5 stars");
      return;
    }
    setSaving(true);
    setProblem("");
    try {
      onSaved(await submitReview(productId, { rating, body }));
    } catch (error) {
      setProblem(serverMessage(error) ?? "Your review could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div>
        <p className="mb-1.5 text-[11px] font-body font-medium uppercase tracking-[0.15em] text-muted-foreground">Your rating</p>
        <StarInput value={rating} onChange={(chosen) => { setRating(chosen); setProblem(""); }} disabled={saving} />
      </div>

      <div>
        <label htmlFor={`review-body-${productId}`} className="text-[11px] font-body font-medium uppercase tracking-[0.15em] text-muted-foreground">
          Your review (optional)
        </label>
        <Textarea
          id={`review-body-${productId}`}
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, REVIEW_LIMIT))}
          rows={4}
          maxLength={REVIEW_LIMIT}
          placeholder="How does it smell on you? How long does it last?"
          className="mt-1.5 resize-none font-body text-sm placeholder:text-muted-foreground/45"
        />
        <p className="mt-1 text-right text-[10px] text-muted-foreground font-body">{body.length}/{REVIEW_LIMIT}</p>
      </div>

      {problem && <p role="alert" className="text-[12px] text-destructive font-body">{problem}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving} className="rounded-full px-6 text-[11px] uppercase tracking-[0.15em] font-body font-medium">
          {saving ? "Saving…" : written?.status ? "Save changes" : "Submit review"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={saving} className="rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium">
            Cancel
          </Button>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground font-body leading-relaxed">
        We read every review before it appears. It is shown with your first name and the first letter of your surname.
        {written?.status === "published" ? " Changing it sends it back to us for approval." : ""}
      </p>
    </form>
  );
};

export default ReviewForm;
