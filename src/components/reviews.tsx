import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { IconSpark } from "@/components/icons";

type Review = {
  id: string;
  conversation_id: string;
  listing_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  body: string | null;
  created_at: string;
  reviewer: { display_name: string; avatar_url: string | null } | null;
  listing: { id: string; title: string } | null;
};

const REVIEW_SELECT =
  "id,conversation_id,listing_id,reviewer_id,reviewee_id,rating,body,created_at," +
  "reviewer:profiles!reviews_reviewer_id_fkey(display_name,avatar_url)," +
  "listing:listings(id,title)";

function useUserReviews(userId: string | undefined) {
  return useQuery({
    queryKey: ["reviews-for", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reviews")
        .select(REVIEW_SELECT)
        .eq("reviewee_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Review[];
    },
  });
}

export function RatingSummary({
  userId,
  compact,
}: {
  userId: string;
  compact?: boolean;
}) {
  const { data: reviews = [] } = useUserReviews(userId);
  if (reviews.length === 0) {
    return compact ? null : (
      <div className="text-xs text-muted-foreground">Nog geen reviews</div>
    );
  }
  const avg =
    reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  return (
    <div className="inline-flex items-center gap-1.5 text-sm">
      <Stars value={avg} size={14} />
      <span className="font-medium text-foreground">{avg.toFixed(1)}</span>
      <span className="text-muted-foreground">
        · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
      </span>
    </div>
  );
}

export function UserReviewsList({
  userId,
  emptyLabel = "Nog geen reviews ontvangen.",
}: {
  userId: string;
  emptyLabel?: string;
}) {
  const { data: reviews = [], isLoading } = useUserReviews(userId);
  if (isLoading) {
    return (
      <div className="text-sm text-muted-foreground">Reviews laden…</div>
    );
  }
  if (reviews.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-5 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {reviews.map((r) => (
        <li
          key={r.id}
          className="rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-3">
            {r.reviewer?.avatar_url ? (
              <img
                src={r.reviewer.avatar_url}
                alt=""
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-semibold">
                {(r.reviewer?.display_name ?? "?").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-foreground">
                {r.reviewer?.display_name ?? "Buur"}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <Stars value={r.rating} size={11} />
                <span>·</span>
                <span>{formatDate(r.created_at)}</span>
              </div>
            </div>
            {r.listing ? (
              <Link
                to="/advertentie/$id"
                params={{ id: r.listing.id }}
                className="hidden truncate text-[11px] text-primary hover:underline sm:block"
              >
                {r.listing.title}
              </Link>
            ) : null}
          </div>
          {r.body ? (
            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
              {r.body}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Post-conversation review composer. Renders inside a chat thread.
 * Rules:
 * - Only shown if the current user is a participant AND the other party
 *   has replied at least once (i.e. there was real interaction).
 * - Each participant can leave exactly one review per conversation.
 * - The author can edit or delete within 30 days (RLS enforced).
 */
export function ReviewForm({
  conversationId,
  listingId,
  revieweeId,
  revieweeName,
  otherHasReplied,
}: {
  conversationId: string;
  listingId: string;
  revieweeId: string;
  revieweeName: string;
  otherHasReplied: boolean;
}) {
  const { user } = useSession();
  const qc = useQueryClient();

  const { data: existing } = useQuery({
    queryKey: ["my-review", conversationId, user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reviews")
        .select("id,rating,body,created_at,reviewer_id")
        .eq("conversation_id", conversationId)
        .eq("reviewer_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as {
        id: string;
        rating: number;
        body: string | null;
        created_at: string;
        reviewer_id: string;
      } | null;
    },
  });

  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setRating(existing.rating);
      setBody(existing.body ?? "");
    }
  }, [existing]);

  if (!user) return null;
  if (!otherHasReplied && !existing) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-4 text-center text-xs text-muted-foreground">
        Reviews kunnen pas achtergelaten worden nadat {revieweeName} heeft
        gereageerd in dit gesprek.
      </div>
    );
  }

  const showForm = editing || !existing;
  const invalidate = () =>
    Promise.all([
      qc.invalidateQueries({
        queryKey: ["my-review", conversationId, user.id],
      }),
      qc.invalidateQueries({ queryKey: ["reviews-for", revieweeId] }),
    ]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError("Kies een aantal sterren.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        rating,
        body: body.trim() ? body.trim() : null,
      };
      if (existing) {
        const { error } = await supabase
          .from("reviews")
          .update(payload)
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("reviews").insert({
          conversation_id: conversationId,
          listing_id: listingId,
          reviewer_id: user!.id,
          reviewee_id: revieweeId,
          ...payload,
        });
        if (error) throw error;
      }
      await invalidate();
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kon niet opslaan.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!existing) return;
    if (!confirm("Review verwijderen?")) return;
    const { error } = await supabase
      .from("reviews")
      .delete()
      .eq("id", existing.id);
    if (error) {
      alert(error.message);
      return;
    }
    setRating(0);
    setBody("");
    setEditing(false);
    await invalidate();
  }

  if (!showForm && existing) {
    return (
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
              Jouw review over {revieweeName}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Stars value={existing.rating} />
              <span className="text-sm text-muted-foreground">
                {formatDate(existing.created_at)}
              </span>
            </div>
            {existing.body ? (
              <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                {existing.body}
              </p>
            ) : null}
          </div>
          <div className="flex flex-shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:border-primary/40"
            >
              Bewerk
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground hover:border-destructive/40 hover:text-destructive"
            >
              Verwijder
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-center gap-2 text-sm">
        <IconSpark size={16} className="text-primary" />
        <span className="font-medium">
          {existing ? "Review bewerken" : `Beoordeel ${revieweeName}`}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Buren zien je review op het profiel en op de advertentie. Wees eerlijk
        en respectvol.
      </p>

      <div className="mt-3">
        <StarPicker value={rating} onChange={setRating} />
      </div>

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={500}
        rows={3}
        placeholder="Vertel kort hoe de afspraak ging (optioneel)."
        className="mt-3 w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
      />
      <div className="mt-1 text-right text-[11px] text-muted-foreground">
        {body.length}/500
      </div>

      {error ? (
        <div className="mt-2 text-xs text-destructive">{error}</div>
      ) : null}

      <div className="mt-3 flex justify-end gap-2">
        {existing ? (
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setRating(existing.rating);
              setBody(existing.body ?? "");
            }}
            className="rounded-full border border-border bg-background px-4 py-1.5 text-xs text-foreground hover:border-primary/40"
          >
            Annuleer
          </button>
        ) : null}
        <button
          type="submit"
          disabled={saving || rating < 1}
          className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground shadow-soft disabled:opacity-50"
        >
          {saving ? "Opslaan…" : existing ? "Bijwerken" : "Plaats review"}
        </button>
      </div>
    </form>
  );
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} van 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} filled={n <= Math.round(value)} size={size} />
      ))}
    </span>
  );
}

function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Sterren">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? "ster" : "sterren"}`}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(n)}
          className="rounded p-1 text-primary transition hover:scale-110"
        >
          <StarIcon filled={n <= (hover || value)} size={22} />
        </button>
      ))}
    </div>
  );
}

function StarIcon({ filled, size = 14 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      className={filled ? "text-primary" : "text-muted-foreground"}
      aria-hidden
    >
      <path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.5 1.3 6.5L12 17.3 6.1 20.5l1.3-6.5L2.5 9.5l6.6-.8L12 2.5z" />
    </svg>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
