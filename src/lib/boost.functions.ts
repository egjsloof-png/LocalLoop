import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  type StripeEnv,
  createStripeClient,
  getStripeErrorMessage,
} from "@/lib/stripe.server";

const BOOST_PRICE_LOOKUP_KEY = "noodklus_boost_7d_v2";

const inputSchema = z.object({
  listingId: z.string().uuid(),
  returnUrl: z.string().url(),
  environment: z.enum(["sandbox", "live"]),
});

type Result = { clientSecret: string } | { error: string };

export const createBoostCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { supabase, userId } = context;

    // Confirm the caller owns the listing
    const { data: listing, error: lErr } = await supabase
      .from("listings")
      .select("id, owner_id, title")
      .eq("id", data.listingId)
      .maybeSingle();
    if (lErr || !listing) return { error: "Advertentie niet gevonden" };
    if (listing.owner_id !== userId) return { error: "Alleen de eigenaar kan boosten" };

    try {
      const env: StripeEnv = data.environment;
      const stripe = createStripeClient(env);

      const prices = await stripe.prices.list({
        lookup_keys: [BOOST_PRICE_LOOKUP_KEY],
        limit: 1,
      });
      if (!prices.data.length) return { error: "Boost-product niet gevonden" };
      const price = prices.data[0];

      const { data: userRes } = await supabase.auth.getUser();
      const email = userRes.user?.email ?? undefined;

      // Resolve or create a Stripe customer with userId metadata
      let customerId: string | undefined;
      if (/^[a-zA-Z0-9_-]+$/.test(userId)) {
        const found = await stripe.customers.search({
          query: `metadata['userId']:'${userId}'`,
          limit: 1,
        });
        if (found.data.length) customerId = found.data[0].id;
      }
      if (!customerId && email) {
        const byEmail = await stripe.customers.list({ email, limit: 1 });
        if (byEmail.data.length) {
          customerId = byEmail.data[0].id;
          await stripe.customers.update(customerId, {
            metadata: { ...(byEmail.data[0].metadata ?? {}), userId },
          });
        }
      }
      if (!customerId) {
        const created = await stripe.customers.create({
          ...(email && { email }),
          metadata: { userId },
        });
        customerId = created.id;
      }

      const session = await stripe.checkout.sessions.create({
        line_items: [{ price: price.id, quantity: 1 }],
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        payment_intent_data: {
          description: `Noodklus-boost · ${listing.title}`,
        },
        metadata: {
          userId,
          listingId: data.listingId,
          purpose: "noodklus_boost_7d",
        },
      });

      // Track pending payment
      await supabase.from("boost_payments").insert({
        user_id: userId,
        listing_id: data.listingId,
        stripe_session_id: session.id,
        amount_cents: 300,
        currency: "eur",
        status: "pending",
        environment: env,
      });

      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
