import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import ReviewForm from "@/components/reviews/ReviewForm";
import { Stars } from "@/components/reviews/Stars";
import { fetchMyReviews } from "@/api/reviewApi";
import { myReviewStatusLabel } from "@/lib/reviews";
import { useToast } from "@/hooks/use-toast";
import type { MyReview } from "@/types";

/** Every perfume the signed-in customer has received, with the review they wrote of it or the chance to write one. */
const MyReviews = () => {
  const { toast } = useToast();

  // null while loading
  const [reviews, setReviews] = useState<MyReview[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [writingFor, setWritingFor] = useState<MyReview | null>(null);

  useEffect(() => {
    let left = false;
    fetchMyReviews()
      .then((loaded) => { if (!left) setReviews(loaded); })
      .catch(() => { if (!left) setLoadFailed(true); });
    return () => { left = true; };
  }, []);

  const saved = (review: MyReview) => {
    setReviews((list) => (list ?? []).map((r) => (r.productId === review.productId ? review : r)));
    setWritingFor(null);
    toast({ title: "Thank you for your review", description: "It will appear on the perfume's page once we have approved it." });
  };

  if (loadFailed) {
    return <p className="text-muted-foreground font-body text-sm">Could not load your reviews. Reload the page to try again.</p>;
  }
  if (reviews === null) {
    return <div className="space-y-4">{[1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>;
  }
  if (reviews.length === 0) {
    return (
      <p className="text-muted-foreground font-body text-sm">
        Once an order has been delivered, you can review its perfumes here.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {reviews.map((review) => (
        <div key={review.productId} className="border border-border rounded-xl p-4 sm:p-6 overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link to={`/product/${review.productId}`} className="font-display text-lg transition-colors hover:text-accent">
              {review.productName}
            </Link>
            {review.status && (
              <span className={`flex-shrink-0 rounded-full px-3 py-1 text-[10px] font-body font-medium uppercase tracking-[0.13em] ${
                review.status === "published" ? "bg-green-50 text-green-700" : "bg-secondary text-muted-foreground"
              }`}>
                {myReviewStatusLabel[review.status]}
              </span>
            )}
          </div>

          {review.status && review.rating != null ? (
            <>
              <div className="mt-2"><Stars rating={review.rating} size={16} /></div>
              {review.body && <p className="mt-2 whitespace-pre-line break-words font-body text-sm text-muted-foreground">{review.body}</p>}
              <Button
                variant="outline"
                onClick={() => setWritingFor(review)}
                className="mt-4 rounded-full text-[11px] uppercase tracking-[0.15em] font-body font-medium"
              >
                Edit your review
              </Button>
            </>
          ) : (
            <>
              <p className="mt-1 font-body text-sm text-muted-foreground">You have not reviewed this perfume yet.</p>
              <Button
                onClick={() => setWritingFor(review)}
                className="mt-4 rounded-full px-6 text-[11px] uppercase tracking-[0.15em] font-body font-medium"
              >
                Write a review
              </Button>
            </>
          )}
        </div>
      ))}

      <Dialog open={writingFor !== null} onOpenChange={(open) => { if (!open) setWritingFor(null); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" data-lenis-prevent>
          <DialogHeader>
            <DialogTitle className="font-display text-xl tracking-wider">{writingFor?.productName}</DialogTitle>
            <DialogDescription className="font-body">How are you finding it?</DialogDescription>
          </DialogHeader>
          {writingFor && (
            <ReviewForm key={writingFor.productId} productId={writingFor.productId} written={writingFor} onSaved={saved} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MyReviews;
