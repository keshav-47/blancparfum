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
 * who has received this perfume can also write theirs here. Takes no room on the page
 * while there is nothing to read and nothing to write.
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
  if (count === 0 && !mine) return null;

  return (
    <section id="reviews" className="mt-16 max-w-3xl scroll-mt-28 md:mt-24" aria-labelledby="reviews-heading">
      <div className="mb-8">
        <h2 id="reviews-heading" className="font-display text-3xl font-semibold md:text-4xl">Reviews</h2>
        {count > 0 && reviews && (
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-sm">
            <Stars rating={reviews.average} size={16} />
            <span>
              <span className="font-medium">{averageLabel(reviews.average)}</span> out of 5
              <span className="text-muted-foreground"> · {reviewCountLabel(count)}</span>
            </span>
          </p>
        )}
      </div>

      <div>
        {mine && (
          <div className="mb-10 rounded-xl border border-border p-5 sm:p-6">
            {writing ? (
              <ReviewForm productId={productId} written={mine} onSaved={saved} onCancel={() => setWriting(false)} />
            ) : mine.status && mine.rating != null ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-body font-medium uppercase tracking-[0.12em] text-muted-foreground">Your review</p>
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-body font-medium uppercase tracking-[0.12em] text-muted-foreground">
                    {myReviewStatusLabel[mine.status]}
                  </span>
                </div>
                <div className="mt-2"><Stars rating={mine.rating} size={16} /></div>
                {mine.body && <p className="mt-2 whitespace-pre-line break-words font-body text-sm text-muted-foreground">{mine.body}</p>}
                <Button
                  variant="line"
                  onClick={() => setWriting(true)}
                  size="pill" className="mt-4"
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
                  size="pill" className="flex-shrink-0 px-6"
                >
                  Write a review
                </Button>
              </div>
            )}
          </div>
        )}

        {count > 0 && (
          <>
            <ul className="divide-y divide-border">
              {reviews?.reviews.map((review, index) => (
                <li key={`${review.reviewerName}-${review.writtenAt}-${index}`} className="py-6 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <Stars rating={review.rating} />
                    <time dateTime={review.writtenAt} className="font-body text-xs text-muted-foreground">
                      {format(new Date(review.writtenAt), "d MMM yyyy")}
                    </time>
                  </div>
                  {review.body && <p className="mt-3 whitespace-pre-line break-words font-body text-sm leading-relaxed">{review.body}</p>}
                  <p className="mt-3 flex items-center gap-1.5 font-body text-[12px] text-muted-foreground">
                    <span className="font-medium text-foreground">{review.reviewerName}</span>
                    <BadgeCheck size={13} strokeWidth={1.5} className="text-muted-foreground" aria-hidden />
                    Verified buyer
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-6 font-body text-xs text-muted-foreground">
              Every review here is from a customer who has received this perfume.
            </p>
          </>
        )}
      </div>
    </section>
  );
};

export default ProductReviews;
