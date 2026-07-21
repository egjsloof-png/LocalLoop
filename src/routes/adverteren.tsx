import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { IconLoop, IconSpark } from "@/components/icons";
import { MobileNav } from "@/components/mobile-nav";
import { AuthNavButton } from "@/components/auth-nav-button";

export const Route = createFileRoute("/adverteren")({
  component: AdverterenPage,
  head: () => ({
    meta: [
      { title: "Adverteren met je bedrijf · LocalLoop" },
      {
        name: "description",
        content:
          "Bereik buurtbewoners rechtstreeks. Vraag hier een advertentiemogelijkheid voor je bedrijf aan op LocalLoop.",
      },
    ],
  }),
});

function AdverterenPage() {
  const { user } = useSession();
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error: insertError } = await supabase.from("ad_inquiries").insert({
      company_name: companyName.trim(),
      contact_name: contactName.trim(),
      email: email.trim(),
      phone: phone.trim() ? phone.trim() : null,
      message: message.trim(),
      submitted_by: user?.id ?? null,
    });
    setSubmitting(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setDone(true);
  }

  return (
    <div className="min-h-screen bg-paper-grain">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
              <IconLoop size={18} />
            </span>
            <span className="font-serif text-xl font-semibold tracking-tight">LocalLoop</span>
          </Link>
          <div className="flex items-center gap-2">
            <AuthNavButton />
            <MobileNav />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-12 md:py-16">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">Voor bedrijven</p>
        <h1 className="mt-3 font-serif text-4xl text-balance md:text-5xl">
          Adverteren met je bedrijf
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Ben je een lokale ondernemer en wil je zichtbaar zijn bij buren in jouw dorp of stad?
          Vertel ons kort over je bedrijf — we nemen persoonlijk contact op over de mogelijkheden.
        </p>

        {done ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-border bg-card p-5">
            <IconSpark size={18} className="mt-0.5 shrink-0 text-primary" />
            <div>
              <p className="font-medium text-foreground">Aanvraag ontvangen</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Bedankt! We nemen zo snel mogelijk contact met je op via het opgegeven e-mailadres.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-5">
            <Field label="Bedrijfsnaam">
              <input
                required
                maxLength={150}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
            <Field label="Contactpersoon">
              <input
                required
                maxLength={150}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="E-mail">
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </Field>
              <Field label="Telefoon (optioneel)">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </Field>
            </div>
            <Field label="Vertel iets over je bedrijf en wat je zoekt">
              <textarea
                required
                rows={5}
                minLength={10}
                maxLength={3000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Bijv. lokale bouwmarkt, wil graag zichtbaar zijn bij klussers in de regio…"
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </Field>

            {error ? (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Versturen…" : "Aanvraag versturen"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}
