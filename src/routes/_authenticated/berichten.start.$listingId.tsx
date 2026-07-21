import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { RequireVerified } from "@/components/require-verified";

/**
 * Ensures a conversation exists between the current user (buyer) and the
 * listing's owner (seller), then redirects to that thread.
 */
export const Route = createFileRoute("/_authenticated/berichten/start/$listingId")({
  component: StartConversationRoute,
  head: () => ({ meta: [{ title: "Bericht sturen — LocalLoop" }] }),
});

function StartConversationRoute() {
  return (
    <RequireVerified
      title="Verifieer je account om een gesprek te starten"
      intro="Om buren te beschermen tegen nepprofielen vragen we drie snelle checks voordat je iemand kunt aanschrijven."
    >
      <StartConversationPage />
    </RequireVerified>
  );
}

function StartConversationPage() {

  const { listingId } = Route.useParams();
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const ran = useRef(false);

  useEffect(() => {
    if (loading || !user?.id || ran.current) return;
    ran.current = true;

    (async () => {
      // Fetch listing to get seller
      const { data: listing, error: lErr } = await supabase
        .from("listings")
        .select("id,owner_id,status")
        .eq("id", listingId)
        .maybeSingle();

      if (lErr || !listing || !listing.owner_id) {
        alert("Advertentie niet gevonden.");
        navigate({ to: "/buurt" });
        return;
      }
      if (listing.owner_id === user.id) {
        navigate({ to: "/advertentie/$id", params: { id: listingId } });
        return;
      }
      if (listing.status !== "actief") {
        alert("Deze advertentie is niet meer actief.");
        navigate({ to: "/advertentie/$id", params: { id: listingId } });
        return;
      }

      // Find existing
      const { data: existing } = await supabase
        .from("conversations")
        .select("id")
        .eq("listing_id", listingId)
        .eq("buyer_id", user.id)
        .maybeSingle();

      if (existing?.id) {
        navigate({ to: "/berichten/$id", params: { id: existing.id }, replace: true });
        return;
      }

      const { data: created, error: cErr } = await supabase
        .from("conversations")
        .insert({
          listing_id: listingId,
          buyer_id: user.id,
          seller_id: listing.owner_id,
        })
        .select("id")
        .single();

      if (cErr || !created) {
        alert("Kon gesprek niet starten: " + (cErr?.message ?? "onbekend"));
        navigate({ to: "/advertentie/$id", params: { id: listingId } });
        return;
      }

      navigate({ to: "/berichten/$id", params: { id: created.id }, replace: true });
    })();
  }, [loading, user?.id, listingId, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper-grain">
      <div className="rounded-2xl border border-border bg-card px-6 py-4 text-sm text-muted-foreground">
        Gesprek openen…
      </div>
    </div>
  );
}
