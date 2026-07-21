import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop } from "@/components/icons";
import { RatingSummary, UserReviewsList } from "@/components/reviews";
import { useSession } from "@/hooks/use-session";
import { VerificationPanel } from "@/components/verification-panel";
import { VerifiedBadge, computeLevel } from "@/components/verified-badge";


export const Route = createFileRoute("/_authenticated/profiel")({
  component: ProfielPage,
  head: () => ({ meta: [{ title: "Mijn profiel — LocalLoop" }] }),
});

type Profile = {
  id: string;
  display_name: string;
  bio: string | null;
  postcode: string | null;
  buurt: string | null;
  avatar_url: string | null;
  phone_number: string | null;
  phone_verified_at: string | null;
  ideal_verified_at: string | null;
};

function ProfielPage() {
  const { user } = useSession();
  const qc = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_profile");
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return (row ?? null) as Profile | null;
    },
  });


  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [postcode, setPostcode] = useState("");
  const [buurt, setBuurt] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name ?? "");
    setBio(profile.bio ?? "");
    setPostcode(profile.postcode ?? "");
    setBuurt(profile.buurt ?? "");
  }, [profile]);

  async function lookupBuurt(pc: string): Promise<string | null> {
    const clean = pc.replace(/\s+/g, "").toUpperCase();
    if (!/^[0-9]{4}[A-Z]{2}$/.test(clean)) return null;
    try {
      const res = await fetch(
        `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=postcode:${clean}&fl=woonplaatsnaam,wijknaam,buurtnaam&rows=1`
      );
      if (!res.ok) return null;
      const json = await res.json();
      const doc = json?.response?.docs?.[0];
      return doc?.buurtnaam ?? doc?.wijknaam ?? doc?.woonplaatsnaam ?? null;
    } catch {
      return null;
    }
  }

  async function onPostcodeBlur() {
    const b = await lookupBuurt(postcode);
    if (b) setBuurt(b);
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setStatus("idle");
    setErrorMsg(null);
    try {
      const cleanPc = postcode.trim()
        ? postcode.replace(/\s+/g, "").toUpperCase()
        : null;
      if (cleanPc && !/^[0-9]{4}[A-Z]{2}$/.test(cleanPc)) {
        throw new Error("Postcode moet 4 cijfers + 2 letters zijn (bv. 1234AB).");
      }
      const trimmedName = displayName.trim();
      if (trimmedName.length < 2) {
        throw new Error("Naam is te kort.");
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: trimmedName,
          bio: bio.trim() || null,
          postcode: cleanPc,
          buurt: buurt.trim() || null,
        })
        .eq("id", user.id);
      if (error) throw error;
      setStatus("saved");
      await qc.invalidateQueries({ queryKey: ["profile", user.id] });
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Kon niet opslaan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper-grain">
      <ProfielNav />
      <main className="mx-auto max-w-2xl px-5 py-8">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Instellingen
          </p>
          <h1 className="mt-1 font-serif text-3xl text-foreground">
            Mijn profiel
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buren zien je naam, je buurt en (optioneel) een korte introductie.
            Je exacte adres blijft altijd verborgen.
          </p>
        </div>

        {isLoading ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Laden…
          </div>
        ) : (
          <form onSubmit={onSave} className="space-y-6">
            <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <h2 className="font-serif text-xl">Publiek profiel</h2>

              <div className="mt-4 space-y-4">
                <Field label="Naam" required>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                    placeholder="bv. Marieke"
                  />
                </Field>

                <Field
                  label="Introductie"
                  hint="Maximaal 240 tekens. Vertel kort wie je bent, wat je doet of zoekt."
                >
                  <textarea
                    maxLength={240}
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                    placeholder="bv. Handig met tuinieren, altijd op zoek naar een goed gesprek."
                  />
                  <div className="mt-1 text-right text-[11px] text-muted-foreground">
                    {bio.length}/240
                  </div>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Postcode" hint="Alleen de 6 tekens.">
                    <input
                      type="text"
                      value={postcode}
                      onChange={(e) => setPostcode(e.target.value)}
                      onBlur={onPostcodeBlur}
                      maxLength={7}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                      placeholder="1234AB"
                    />
                  </Field>
                  <Field label="Buurt" hint="Automatisch ingevuld op basis van je postcode.">
                    <input
                      type="text"
                      value={buurt}
                      onChange={(e) => setBuurt(e.target.value)}
                      maxLength={80}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                      placeholder="Centrum"
                    />
                  </Field>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl">Verificatie</h2>
                {profile ? (
                  <VerifiedBadge
                    level={computeLevel(profile)}
                    size="md"
                    hideNone={false}
                  />
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Geverifieerde buren krijgen meer reacties en vertrouwen. Doe beide
                stappen voor de volledige "Geverifieerde buur"-badge.
              </p>
              {profile ? (
                <div className="mt-4">
                  <VerificationPanel
                    phoneNumber={profile.phone_number}
                    phoneVerifiedAt={profile.phone_verified_at}
                    idealVerifiedAt={profile.ideal_verified_at}
                    onChanged={() =>
                      qc.invalidateQueries({ queryKey: ["profile", user?.id] })
                    }
                  />
                </div>
              ) : null}
            </section>


            {user?.id ? (
              <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl">Reviews over jou</h2>
                  <RatingSummary userId={user.id} compact />
                </div>
                <div className="mt-4">
                  <UserReviewsList
                    userId={user.id}
                    emptyLabel="Nog geen reviews. Na een succesvolle afspraak kunnen buren jou beoordelen vanuit het gesprek."
                  />
                </div>
              </section>
            ) : null}



            <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <h2 className="font-serif text-xl">Account</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">E-mail</dt>
                  <dd className="truncate text-foreground">{user?.email}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Gebruiker sinds</dt>
                  <dd className="text-foreground">
                    {user?.created_at
                      ? new Date(user.created_at).toLocaleDateString("nl-NL", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })
                      : "—"}
                  </dd>
                </div>
              </dl>
            </section>

            {status === "error" && errorMsg ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                {errorMsg}
              </div>
            ) : null}
            {status === "saved" ? (
              <div className="rounded-xl border border-meadow/40 bg-meadow/10 px-4 py-3 text-sm text-foreground">
                Profiel opgeslagen.
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-3">
              <Link
                to="/mijn"
                className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                ← terug naar mijn advertenties
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition hover:bg-primary/90 disabled:opacity-60"
              >
                {saving ? "Opslaan…" : "Wijzigingen opslaan"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline justify-between">
        <span className="text-sm font-medium text-foreground">
          {label}
          {required ? <span className="text-primary"> *</span> : null}
        </span>
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[11px] text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </label>
  );
}




function ProfielNav() {
  return (
    <nav className="sticky top-0 z-30 border-b border-border bg-paper-cream/85 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
        <Link to="/" className="inline-flex items-center gap-2 font-serif text-lg">
          <IconLoop size={22} className="text-primary" />
          LocalLoop
        </Link>
        <AuthNavButton />
      </div>
    </nav>
  );
}
