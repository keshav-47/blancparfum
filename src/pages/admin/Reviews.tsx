import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Check, EyeOff, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stars } from "@/components/reviews/Stars";
import { fetchAdminReviews, setReviewStatus } from "@/api/reviewApi";
import { serverMessage } from "@/api/errors";
import { useToast } from "@/hooks/use-toast";
import type { AdminReview, ReviewStatus } from "@/types";

type Filter = ReviewStatus | "all";

const filters: { value: Filter; label: string }[] = [
  { value: "pending", label: "Waiting" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
  { value: "all", label: "All" },
];

const statusLabel: Record<ReviewStatus, string> = {
  pending: "Waiting",
  published: "Published",
  hidden: "Hidden",
};

const statusColor: Record<ReviewStatus, string> = {
  pending: "bg-yellow-600/20 text-yellow-700 border-yellow-600/30",
  published: "bg-green-600/20 text-green-700 border-green-600/30",
  hidden: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30",
};

const emptyMessage: Record<Filter, string> = {
  pending: "No reviews are waiting for you.",
  published: "No reviews are published yet.",
  hidden: "No reviews are hidden.",
  all: "No reviews yet. Customers can write one once their order has been delivered.",
};

const actionButton = "rounded-full gap-1.5 text-[11px] uppercase tracking-[0.15em] font-body font-medium";

/** Where the store reads what customers wrote, publishes it, and takes it down again. */
const AdminReviews = () => {
  const { toast } = useToast();

  // null while loading
  const [reviews, setReviews] = useState<AdminReview[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("pending");
  const [changing, setChanging] = useState<string | null>(null);

  useEffect(() => {
    let left = false;
    fetchAdminReviews()
      .then((loaded) => { if (!left) setReviews(loaded); })
      .catch(() => { if (!left) setLoadFailed(true); });
    return () => { left = true; };
  }, []);

  const change = async (review: AdminReview, status: "published" | "hidden") => {
    setChanging(review.id);
    try {
      const updated = await setReviewStatus(review.id, status);
      setReviews((list) => (list ?? []).map((r) => (r.id === updated.id ? updated : r)));
      toast({
        title: status === "published" ? "Review published" : "Review hidden",
        description: status === "published"
          ? `It is shown on ${updated.productName} as written by ${updated.reviewerName}.`
          : "It is no longer shown on the store.",
      });
    } catch (error) {
      toast({ title: serverMessage(error) ?? "The review could not be changed. Please try again.", variant: "destructive" });
    } finally {
      setChanging(null);
    }
  };

  const waiting = reviews?.filter((r) => r.status === "pending").length ?? 0;
  const shown = (reviews ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <div>
      <h1 className="font-display text-2xl tracking-wider mb-2">Reviews</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground font-body">
        Only a customer whose order was delivered can review a perfume. A review appears on the store after you
        publish it, under the customer's first name and the first letter of their surname.
      </p>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Which reviews to show">
        {filters.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-full border px-4 py-2 text-[11px] font-body font-medium uppercase tracking-[0.1em] transition-all ${
              filter === value
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
            }`}
          >
            {label}{value === "pending" && waiting > 0 ? ` (${waiting})` : ""}
          </button>
        ))}
      </div>

      {loadFailed ? (
        <p className="text-center py-12 text-muted-foreground text-sm">Could not load the reviews. Reload the page to try again.</p>
      ) : reviews === null ? (
        <p className="text-center py-12 text-muted-foreground text-sm">Loading…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-14 text-center">
          <MessageSquareText size={22} className="mx-auto mb-3 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground font-body">{emptyMessage[filter]}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((review) => (
            <div key={review.id} className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/product/${review.productId}`} className="font-body text-sm font-medium hover:underline">
                    {review.productName}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars rating={review.rating} />
                    <span className="text-[11px] text-muted-foreground font-body">{format(new Date(review.writtenAt), "dd MMM yyyy, HH:mm")}</span>
                  </div>
                </div>
                <Badge variant="outline" className={`text-[10px] uppercase ${statusColor[review.status]}`}>{statusLabel[review.status]}</Badge>
              </div>

              {review.body
                ? <p className="mt-3 whitespace-pre-line break-words text-sm font-body leading-relaxed">{review.body}</p>
                : <p className="mt-3 text-sm italic text-muted-foreground font-body">A rating without a written review.</p>}

              <p className="mt-3 break-words text-[12px] text-muted-foreground font-body">
                {review.customerName || "A customer"}
                {review.customerEmail ? ` · ${review.customerEmail}` : ""}
                {" · shown as "}<span className="text-foreground">{review.reviewerName}</span>
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {review.status !== "published" && (
                  <Button onClick={() => change(review, "published")} disabled={changing === review.id} className={actionButton}>
                    <Check size={13} /> Publish
                  </Button>
                )}
                {review.status !== "hidden" && (
                  <Button variant="outline" onClick={() => change(review, "hidden")} disabled={changing === review.id} className={actionButton}>
                    <EyeOff size={13} /> {review.status === "published" ? "Take down" : "Hide"}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminReviews;
