import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  type StripeEnv,
  createStripeClient,
  getStripeErrorMessage,
} from "@/lib/stripe.server";

const SERVICE_FEE_RATE = 0.05;
const SERVICE_FEE_MIN_CENTS = 50;

function daysBetween(startISO: string, endISO: string) {
  const s = new Date(startISO + "T00:00:00Z").getTime();
  const e = new Date(endISO + "T00:00:00Z").getTime();
  const d = Math.round((e - s) / (24 * 60 * 60 * 1000)) + 1;
  return d;
}

function computePricing(pricePerDayCents: number, days: number, depositCents: number) {
  const rental = Math.max(0, pricePerDayCents) * Math.max(1, days);
  const service = Math.max(SERVICE_FEE_MIN_CENTS, Math.round(rental * SERVICE_FEE_RATE));
  const deposit = Math.max(0, depositCents);
  return {
    rental_cents: rental,
    service_fee_cents: service,
    deposit_cents: deposit,
    total_cents: rental + service + deposit,
  };
}

function pickupCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const createInput = z.object({
  listingId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  depositCents: z.number().int().min(0).max(500000),
  returnUrl: z.string().url(),
  environment: z.enum(["sandbox", "live"]),
});

type BookingResult =
  | { clientSecret: string; bookingId: string }
  | { error: string };

export const createRentalBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createInput.parse(d))
  .handler(async ({ data, context }): Promise<BookingResult> => {
    const { supabase, userId } = context;

    if (new Date(data.endDate) < new Date(data.startDate)) {
      return { error: "Einddatum moet na of gelijk aan startdatum zijn" };
    }
    const days = daysBetween(data.startDate, data.endDate);
    if (days > 60) return { error: "Maximaal 60 dagen per boeking" };

    // Fetch listing (must be a rental) and confirm the caller is not the owner
    const { data: listing, error: lErr } = await supabase
      .from("listings")
      .select("id, title, owner_id, type, price_cents, price_unit, status")
      .eq("id", data.listingId)
      .maybeSingle();
    if (lErr || !listing) return { error: "Advertentie niet gevonden" };
    if (listing.type !== "verhuur") return { error: "Deze advertentie is niet te huur" };
    if (listing.status !== "actief") return { error: "Advertentie is niet beschikbaar" };

    if (listing.owner_id === userId) return { error: "Je kunt je eigen advertentie niet huren" };
    if (!listing.price_cents || listing.price_cents <= 0) {
      return { error: "Geen huurprijs ingesteld" };
    }
    if (listing.price_unit !== "per_dag") {
      return { error: "Online reserveren is alleen beschikbaar bij dagprijs" };
    }

    // Overlap check with existing paid bookings
    const { data: clashes, error: cErr } = await supabase
      .from("rental_bookings")
      .select("id")
      .eq("listing_id", data.listingId)
      .in("status", ["reserved", "picked_up", "returned", "disputed"])
      .lte("start_date", data.endDate)
      .gte("end_date", data.startDate);
    if (cErr) return { error: "Kon beschikbaarheid niet controleren" };
    if (clashes && clashes.length > 0) {
      return { error: "Deze data zijn helaas al gereserveerd" };
    }

    const pricing = computePricing(listing.price_cents, days, data.depositCents);
    const code = pickupCode();

    const { data: booking, error: bErr } = await supabase
      .from("rental_bookings")
      .insert({
        listing_id: data.listingId,
        renter_id: userId,
        owner_id: listing.owner_id!,
        start_date: data.startDate,
        end_date: data.endDate,
        days,
        rental_cents: pricing.rental_cents,
        deposit_cents: pricing.deposit_cents,
        service_fee_cents: pricing.service_fee_cents,
        total_cents: pricing.total_cents,
        pickup_code: code,
        environment: data.environment,
        status: "pending_payment",
      })
      .select("id")
      .single();
    if (bErr || !booking) return { error: bErr?.message ?? "Kon boeking niet aanmaken" };

    try {
      const stripe = createStripeClient(data.environment);
      const { data: userRes } = await supabase.auth.getUser();
      const email = userRes.user?.email ?? undefined;

      // Resolve/create Stripe customer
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

      const lineItems: Array<{
        price_data: {
          currency: string;
          unit_amount: number;
          product_data: { name: string; description?: string };
        };
        quantity: number;
      }> = [
        {
          price_data: {
            currency: "eur",
            unit_amount: pricing.rental_cents + pricing.service_fee_cents,
            product_data: {
              name: `Huur · ${listing.title}`,
              description: `${days} dag(en) · incl. 5% servicefee`,
            },
          },
          quantity: 1,
        },
      ];
      if (pricing.deposit_cents > 0) {
        lineItems.push({
          price_data: {
            currency: "eur",
            unit_amount: pricing.deposit_cents,
            product_data: {
              name: "Borg (terugbetaalbaar)",
              description: "Volledig terugbetaald na retour zonder schade",
            },
          },
          quantity: 1,
        });
      }

      const session = await stripe.checkout.sessions.create({
        line_items: lineItems,
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        payment_intent_data: {
          description: `LocalLoop huur · ${listing.title} · ${days}d`,
        },
        metadata: {
          userId,
          bookingId: booking.id,
          listingId: data.listingId,
          purpose: "rental_escrow",
          depositCents: String(pricing.deposit_cents),
        },
      });

      await supabase
        .from("rental_bookings")
        .update({ stripe_session_id: session.id })
        .eq("id", booking.id);

      return { clientSecret: session.client_secret ?? "", bookingId: booking.id };
    } catch (error) {
      // Roll back the pending booking so slot stays open
      await supabase.from("rental_bookings").delete().eq("id", booking.id);
      return { error: getStripeErrorMessage(error) };
    }
  });

const idInput = z.object({ bookingId: z.string().uuid() });

async function loadBooking(supabase: any, bookingId: string, userId: string) {
  const { data, error } = await supabase
    .from("rental_bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  if (error || !data) throw new Error("Boeking niet gevonden");
  if (data.renter_id !== userId && data.owner_id !== userId) {
    throw new Error("Geen toegang tot deze boeking");
  }
  return data;
}

export const confirmPickup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ bookingId: z.string().uuid(), code: z.string().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const b = await loadBooking(supabase, data.bookingId, userId);
    if (!["reserved", "picked_up"].includes(b.status)) {
      return { error: "Boeking is niet in de juiste status" };
    }
    const patch: Partial<{ renter_confirmed_pickup_at: string; owner_confirmed_pickup_at: string; renter_confirmed_return_at: string; owner_confirmed_return_at: string; status: string; }> = {};
    if (userId === b.renter_id) {
      patch.renter_confirmed_pickup_at = new Date().toISOString();
    } else {
      if (!data.code || data.code.trim() !== b.pickup_code) {
        return { error: "Pincode klopt niet" };
      }
      patch.owner_confirmed_pickup_at = new Date().toISOString();
    }
    const bothPickup =
      (patch.renter_confirmed_pickup_at || b.renter_confirmed_pickup_at) &&
      (patch.owner_confirmed_pickup_at || b.owner_confirmed_pickup_at);
    if (bothPickup) patch.status = "picked_up";
    const { error } = await supabase
      .from("rental_bookings")
      .update(patch)
      .eq("id", b.id);
    if (error) return { error: error.message };
    return { ok: true };
  });

export const confirmReturn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { supabase, userId } = context;
    const b = await loadBooking(supabase, data.bookingId, userId);
    if (!["picked_up", "returned"].includes(b.status)) {
      return { error: "Boeking is niet in de juiste status" };
    }
    const patch: Partial<{ renter_confirmed_pickup_at: string; owner_confirmed_pickup_at: string; renter_confirmed_return_at: string; owner_confirmed_return_at: string; status: string; }> = {};
    if (userId === b.renter_id) {
      patch.renter_confirmed_return_at = new Date().toISOString();
    } else {
      patch.owner_confirmed_return_at = new Date().toISOString();
    }
    const bothReturn =
      (patch.renter_confirmed_return_at || b.renter_confirmed_return_at) &&
      (patch.owner_confirmed_return_at || b.owner_confirmed_return_at);
    if (bothReturn) patch.status = "returned";
    const { error } = await supabase
      .from("rental_bookings")
      .update(patch)
      .eq("id", b.id);
    if (error) return { error: error.message };

    // Auto-release deposit when both parties confirmed
    if (bothReturn) {
      await releaseDepositInternal(supabase, b.id, b.environment as StripeEnv);
    }
    return { ok: true };
  });

async function releaseDepositInternal(
  supabase: any,
  bookingId: string,
  env: StripeEnv,
) {
  const { data: b } = await supabase
    .from("rental_bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  if (!b || b.status !== "returned" || b.deposit_refunded_at) return;
  if (!b.stripe_payment_intent_id || b.deposit_cents <= 0) {
    await supabase
      .from("rental_bookings")
      .update({ status: "completed" })
      .eq("id", b.id);
    return;
  }
  try {
    const stripe = createStripeClient(env);
    const refund = await stripe.refunds.create({
      payment_intent: b.stripe_payment_intent_id,
      amount: b.deposit_cents,
      metadata: { bookingId: b.id, purpose: "deposit_release" },
    });
    await supabase
      .from("rental_bookings")
      .update({
        deposit_refund_id: refund.id,
        deposit_refunded_at: new Date().toISOString(),
        status: "completed",
      })
      .eq("id", b.id);
  } catch (e) {
    console.error("Refund failed", e);
  }
}

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ bookingId: z.string().uuid(), reason: z.string().max(500).optional() }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { supabase, userId } = context;
    const b = await loadBooking(supabase, data.bookingId, userId);
    if (!["pending_payment", "reserved"].includes(b.status)) {
      return { error: "Deze boeking kan niet meer geannuleerd worden" };
    }
    // Full refund if already paid
    if (b.status === "reserved" && b.stripe_payment_intent_id) {
      try {
        const stripe = createStripeClient(b.environment as StripeEnv);
        await stripe.refunds.create({
          payment_intent: b.stripe_payment_intent_id,
          metadata: { bookingId: b.id, purpose: "full_cancellation" },
        });
      } catch (e) {
        return { error: getStripeErrorMessage(e) };
      }
    }
    const { error } = await supabase
      .from("rental_bookings")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        cancel_reason: data.reason ?? null,
      })
      .eq("id", b.id);
    if (error) return { error: error.message };
    return { ok: true };
  });

export const openDispute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ bookingId: z.string().uuid(), reason: z.string().min(5).max(1000) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { supabase, userId } = context;
    const b = await loadBooking(supabase, data.bookingId, userId);
    if (["completed", "cancelled"].includes(b.status)) {
      return { error: "Boeking is al afgesloten" };
    }
    const { error } = await supabase
      .from("rental_bookings")
      .update({
        status: "disputed",
        dispute_reason: data.reason,
        disputed_at: new Date().toISOString(),
      })
      .eq("id", b.id);
    if (error) return { error: error.message };
    return { ok: true };
  });

const listInput = z.object({ role: z.enum(["renter", "owner", "all"]).default("all") });

export const listMyBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => listInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let query = supabase
      .from("rental_bookings")
      .select(
        "*, listing:listings(id,title,images,price_cents)",
      )
      .order("created_at", { ascending: false });
    if (data.role === "renter") query = query.eq("renter_id", userId);
    else if (data.role === "owner") query = query.eq("owner_id", userId);
    else query = query.or(`renter_id.eq.${userId},owner_id.eq.${userId}`);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });
