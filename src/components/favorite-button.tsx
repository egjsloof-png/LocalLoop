import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { IconHeart } from "@/components/icons";

/**
 * Heart-toggle. Renders a small circular button.
 * `variant="overlay"` positions absolute inside a relatively-positioned parent.
 * When rendered inside a <Link>, stops propagation so clicks don't navigate.
 */
export function FavoriteButton({
  listingId,
  variant = "overlay",
}: {
  listingId: string;
  variant?: "overlay" | "inline";
}) {
  const { user } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data: favIds = [] } = useQuery({
    queryKey: ["favorites", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select("listing_id")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data.map((r) => r.listing_id);
    },
    staleTime: 60_000,
  });

  const isFav = favIds.includes(listingId);

  const toggle = useMutation({
    mutationFn: async () => {
      if (!user?.id) return;
      if (isFav) {
        await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("listing_id", listingId);
      } else {
        await supabase
          .from("favorites")
          .insert({ user_id: user.id, listing_id: listingId });
      }
    },
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["favorites", user?.id] });
      const prev = qc.getQueryData<string[]>(["favorites", user?.id]) ?? [];
      qc.setQueryData<string[]>(
        ["favorites", user?.id],
        isFav ? prev.filter((x) => x !== listingId) : [...prev, listingId]
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["favorites", user?.id], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["favorites", user?.id] });
      qc.invalidateQueries({ queryKey: ["favorite-listings", user?.id] });
    },
  });

  const overlayCls =
    "absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-background/90 shadow-soft backdrop-blur transition hover:scale-105";
  const inlineCls =
    "inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-2 text-sm text-foreground transition hover:border-primary/40";

  return (
    <button
      type="button"
      aria-label={isFav ? "Verwijder uit favorieten" : "Opslaan als favoriet"}
      aria-pressed={isFav}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!user) {
          navigate({
            to: "/auth",
            search: {
              redirect: window.location.pathname + window.location.search,
              mode: "in",
            },
          });
          return;
        }
        toggle.mutate();
      }}
      className={variant === "overlay" ? overlayCls : inlineCls}
    >
      <IconHeart
        size={variant === "overlay" ? 18 : 16}
        filled={isFav}
        className={isFav ? "text-primary" : "text-foreground/70"}
      />
      {variant === "inline" ? (
        <span>{isFav ? "Opgeslagen" : "Opslaan"}</span>
      ) : null}
    </button>
  );
}
