import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createStripeClient,
  getStripeErrorMessage,
} from "@/lib/stripe.server";


const TWILIO_GATEWAY = "https://connector-gateway.lovable.dev/twilio";

// ---------- Phone verification ----------

function normalizeE164(input: string) {
  const trimmed = input.replace(/\s|-/g, "");
  if (trimmed.startsWith("+")) return trimmed;
  if (trimmed.startsWith("06") || trimmed.startsWith("6"))
    return "+31" + trimmed.replace(/^0/, "");
  return trimmed.startsWith("00") ? "+" + trimmed.slice(2) : trimmed;
}

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const sendPhoneOtp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ phoneNumber: z.string().min(6).max(20) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { userId } = context;
    const twilioKey = process.env.TWILIO_API_KEY;
    const lovableKey = process.env.LOVABLE_API_KEY;
    const twilioFrom = process.env.TWILIO_FROM_NUMBER;
    if (!twilioKey || !lovableKey) {
      return {
        error:
          "SMS-verificatie is nog niet geconfigureerd. Koppel de Twilio-connector in Lovable en probeer opnieuw.",
      };
    }
    if (!twilioFrom) {
      return {
        error:
          "Er is nog geen Twilio verzendnummer ingesteld (TWILIO_FROM_NUMBER).",
      };
    }

    const phone = normalizeE164(data.phoneNumber);
    if (!/^\+\d{8,15}$/.test(phone)) {
      return { error: "Vul een geldig telefoonnummer in." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Rate limit: max 3 codes in laatste 15 minuten
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("phone_verification_codes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= 3) {
      return { error: "Je hebt te vaak een code aangevraagd. Wacht 15 minuten." };
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await sha256Hex(`${userId}:${phone}:${code}`);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: insErr } = await supabaseAdmin
      .from("phone_verification_codes")
      .insert({
        user_id: userId,
        phone_number: phone,
        code_hash: codeHash,
        expires_at: expiresAt,
      });
    if (insErr) return { error: "Kon geen code opslaan." };

    const body = new URLSearchParams({
      To: phone,
      From: twilioFrom,
      Body: `LocalLoop verificatiecode: ${code} (10 min geldig).`,
    });

    const res = await fetch(`${TWILIO_GATEWAY}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": twilioKey,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!res.ok) {
      const txt = await res.text();
      console.error("Twilio send failed", res.status, txt);
      return { error: "SMS versturen mislukt. Controleer het nummer." };
    }
    return { ok: true };
  });

export const verifyPhoneOtp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        phoneNumber: z.string().min(6).max(20),
        code: z.string().regex(/^\d{6}$/),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { userId } = context;
    const phone = normalizeE164(data.phoneNumber);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows } = await supabaseAdmin
      .from("phone_verification_codes")
      .select("*")
      .eq("user_id", userId)
      .eq("phone_number", phone)
      .is("consumed_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    const row = rows?.[0];
    if (!row) return { error: "Geen geldige code gevonden. Vraag een nieuwe aan." };
    if (row.attempts >= 5) return { error: "Te veel pogingen." };

    const expected = await sha256Hex(`${userId}:${phone}:${data.code}`);
    if (expected !== row.code_hash) {
      await supabaseAdmin
        .from("phone_verification_codes")
        .update({ attempts: row.attempts + 1 })
        .eq("id", row.id);
      return { error: "Code klopt niet." };
    }

    await supabaseAdmin
      .from("phone_verification_codes")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", row.id);

    await supabaseAdmin
      .from("profiles")
      .update({
        phone_number: phone,
        phone_verified_at: new Date().toISOString(),
      })
      .eq("id", userId);

    return { ok: true };
  });

// ---------- iDEAL €0,01 verification ----------

export const startIdealVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        returnUrl: z.string().url(),
        environment: z.enum(["sandbox", "live"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ clientSecret: string } | { error: string }> => {
    const { supabase, userId } = context;
    try {
      const stripe = createStripeClient(data.environment);
      const { data: userRes } = await supabase.auth.getUser();
      const email = userRes.user?.email ?? undefined;

      let customerId: string | undefined;
      if (/^[a-zA-Z0-9_-]+$/.test(userId)) {
        const found = await stripe.customers.search({
          query: `metadata['userId']:'${userId}'`,
          limit: 1,
        });
        if (found.data.length) customerId = found.data[0].id;
      }
      if (!customerId) {
        const created = await stripe.customers.create({
          ...(email && { email }),
          metadata: { userId },
        });
        customerId = created.id;
      }

      const session = await stripe.checkout.sessions.create({
        line_items: [
          {
            price_data: {
              currency: "eur",
              unit_amount: 1,
              product_data: {
                name: "LocalLoop identiteitscontrole",
                description:
                  "€0,01 iDEAL-check om je te verifieren. Wordt automatisch teruggestort.",
              },
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        payment_method_types: ["ideal", "card"],
        payment_intent_data: {
          description: "LocalLoop identity verify (auto-refund)",
        },
        metadata: {
          userId,
          purpose: "ideal_identity_verify",
        },
      });

      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
