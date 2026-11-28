import { useEffect, useState } from "react";
import { format } from "date-fns";
import { BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReviewForm from "@/components/reviews/ReviewForm";
import { Stars } from "@/components/reviews/Stars";
import { fetchMyReviews } from "@/api/reviewApi";
import { averageLabel, myReviewStatusLabel, reviewCountLabel } from "@/lib/reviews";
import { useAppSelector } from "@/store/hooks";
import { useToast } from "@/hooks/use-toast";
import type { MyReview, ProductReviews as Reviews } from "@/types";

interface Props {
  productId: string;
  /** The approved reviews, loaded by the page; null while they are loading or could not be loaded. */
  reviews: Reviews | null;
}

/**
 * The reviews of one perfume. Everyone sees the approved ones; a signed-in customer
 * who has received this perfume can also write theirs here.
 */
const ProductReviews = ({ productId, reviews }: Props) => {
  const { toast } = useToast();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);

  // undefined until known; null when this customer cannot review this perfume
  const [mine, setMine] = useState<MyReview | null | undefined>(undefined);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    setWriting(false);
    if (!isAuthenticated) {
      setMine(null);
      return;
    }
    let left = false;
    setMine(undefined);
    fetchMyReviews()
      .then((all) => { if (!left) setMine(all.find((review) => review.productId === productId) ?? null); })
      // Not being able to ask must not take the reviews off the page
      .catch(() => { if (!left) setMine(null); });
    return () => { left = true; };
  }, [isAuthenticated, productId]);

  const saved = (review: MyReview) => {
    setMine(review);
    setWriting(false);
    toast({ title: "Thank you for your review", description: "It will appear here once we have approved it." });
  };

  const count = reviews?.count ?? 0;

  return (
    <section id="reviews" className="mt-24 scroll-mt-28" aria-labelledby="reviews-heading">
      <div className="mb-10 text-center">
        <p className="mb-3 text-[10px] font-body font-medium uppercase tracking-[0.3em] text-accent">From Our Customers</p>
        <h2 id="reviews-heading" className="font-display text-3xl font-semibold md:text-4xl">Reviews</h2>
        {count > 0 && reviews && (
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-body text-sm">
            <Stars rating={reviews.average} size={16} />
            <span>
              <span className="font-medium">{averageLabel(reviews.average)}</span> out of 5
              <span className="text-muted-foreground"> · {reviewCountLabel(count)}</span>
            </span>
          </p>
        )}
      </div>

      <div className="mx-auto max-w-3xl">
        {mine && (
          <div className="mb-10 rounded-xl border border-border p-5 sm:p-6">
            {writing ? (
              <ReviewForm productId={productId} written={mine} onSaved={saved} onCancel={() => setWriting(false)} />
            ) : mine.status && mine.rating != null ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-body font-medium uppercase tracking-[0.15em] text-muted-foreground">Your review</p>
                  <span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-body font-medium uppercase tracking-[0.13em] text-muted-foreground">
                    {myReviewStatusLabel[mine.status]}
                  </span>
                </div>
                <div className="mt-2"><Stars rating={mine.rating} size={16} /></div>
                {mine.body && <p className="mt-2 whitespace-pre-line break-words font-body text-sm text-muted-foreground">{mine.body}</p>}
                <Button
                  variant="outline"
                  onClick={() => setWriting(true)}
                  className="mt-4 rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium"
                >
                  Edit your review
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="font-body text-sm font-medium">You have this perfume. How are you finding it?</p>
                  <p className="mt-0.5 font-body text-[12px] text-muted-foreground">A few honest words help others choose a scent they cannot smell first.</p>
                </div>
                <Button
                  onClick={() => setWriting(true)}
                  className="flex-shrink-0 rounded-full px-6 text-[11px] uppercase tracking-[0.15em] font-body font-medium"
                >
                  Write a review
                </Button>
              </div>
            )}
          </div>
        )}

        {count === 0 ? (
          <p className="text-center font-body text-sm text-muted-foreground">
            No reviews yet. Reviews are written by customers who have received this perfume.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {reviews?.reviews.map((review, index) => (
                <li key={`${review.reviewerName}-${review.writtenAt}-${index}`} className="py-6 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <Stars rating={review.rating} />
                    <time dateTime={review.writtenAt} className="font-body text-[11px] text-muted-foreground">
                      {format(new Date(review.writtenAt), "d MMM yyyy")}
                    </time>
                  </div>
                  {review.body && <p className="mt-3 whitespace-pre-line break-words font-body text-sm leading-relaxed">{review.body}</p>}
                  <p className="mt-3 flex items-center gap-1.5 font-body text-[12px] text-muted-foreground">
                    <span className="font-medium text-foreground">{review.reviewerName}</span>
                    <BadgeCheck size={13} strokeWidth={1.5} className="text-accent" aria-hidden />
                    Verified buyer
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-center font-body text-[11px] text-muted-foreground">
              Every review here is from a customer who has received this perfume.
            </p>
          </>
        )}
      </div>
    </section>
  );
};

export default ProductReviews;
