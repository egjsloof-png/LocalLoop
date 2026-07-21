import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { type StripeEnv, createStripeClient, verifyWebhook } from "@/lib/stripe.server";


let _supabase: ReturnType<typeof createClient<Database>> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient<Database>(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }
  return _supabase;
}

const BOOST_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

async function handleBoostCompleted(session: any, env: StripeEnv) {
  const listingId = session.metadata?.listingId as string | undefined;
  const purpose = session.metadata?.purpose as string | undefined;
  if (!listingId || purpose !== "noodklus_boost_7d") return;

  const supabase = getSupabase();
  const now = new Date();
  const until = new Date(now.getTime() + BOOST_DURATION_MS);

  await supabase
    .from("boost_payments")
    .update({
      status: "paid",
      stripe_payment_intent_id: session.payment_intent ?? null,
      updated_at: now.toISOString(),
    })
    .eq("stripe_session_id", session.id)
    .eq("environment", env);

  await supabase
    .from("listings")
    .update({
      is_urgent: true,
      urgent_until: until.toISOString(),
      urgent_paid_at: now.toISOString(),
    })
    .eq("id", listingId);
}

async function handleRentalCompleted(session: any, env: StripeEnv) {
  const bookingId = session.metadata?.bookingId as string | undefined;
  const purpose = session.metadata?.purpose as string | undefined;
  if (!bookingId || purpose !== "rental_escrow") return;
  const supabase = getSupabase();
  await supabase
    .from("rental_bookings")
    .update({
      status: "reserved",
      stripe_payment_intent_id: session.payment_intent ?? null,
      paid_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .eq("environment", env);
}

async function handleIdealVerify(session: any, env: StripeEnv) {
  const userId = session.metadata?.userId as string | undefined;
  const purpose = session.metadata?.purpose as string | undefined;
  if (!userId || purpose !== "ideal_identity_verify") return;
  const supabase = getSupabase();

  await supabase
    .from("profiles")
    .update({
      ideal_verified_at: new Date().toISOString(),
      ideal_verification_customer_id: (session.customer as string) ?? null,
    })
    .eq("id", userId);

  // Refund the €0,01 charge so it costs nothing
  if (session.payment_intent) {
    try {
      const stripe = createStripeClient(env);
      await stripe.refunds.create({
        payment_intent: session.payment_intent,
        metadata: { userId, purpose: "ideal_verify_refund" },
      });
    } catch (e) {
      console.error("iDEAL verify refund failed", e);
    }
  }
}

async function handleWebhook(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await handleBoostCompleted(event.data.object, env);
      await handleRentalCompleted(event.data.object, env);
      await handleIdealVerify(event.data.object, env);
      break;
    default:
      console.log("Unhandled event:", event.type);
  }
}



export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        try {
          await handleWebhook(request, rawEnv as StripeEnv);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
