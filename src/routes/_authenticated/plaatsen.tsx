import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop, IconSpark } from "@/components/icons";
import { RequireVerified } from "@/components/require-verified";

export const Route = createFileRoute("/_authenticated/plaatsen")({
  component: PlaatsenRoute,
  head: () => ({
    meta: [{ title: "Plaats advertentie — LocalLoop" }],
  }),
});

function PlaatsenRoute() {
  return (
    <RequireVerified
      title="Verifieer je account om te plaatsen"
      intro="Voordat je iets aanbiedt in de buurt vragen we drie snelle checks. Zo weten je buren zeker dat ze met een echte persoon te maken hebben."
    >
      <PlaatsenPage />
    </RequireVerified>
  );
}


type Category = { id: string; label: string };

function PlaatsenPage() {
  const navigate = useNavigate();

  const { data: categories = [] } = useQuery({
    queryKey: ["listing-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listing_categories")
        .select("id,label")
        .order("sort_order");
      if (error) throw error;
      return data as Category[];
    },
  });

  const [type, setType] = useState<"klus" | "verhuur">("klus");
  const [categoryId, setCategoryId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priceCents, setPriceCents] = useState<string>("");
  const [priceUnit, setPriceUnit] = useState<
    "bieden" | "per_uur" | "per_dag" | "per_week" | "vast"
  >("bieden");
  const [postcode, setPostcode] = useState("");
  const [images, setImages] = useState<{ file: File; preview: string }[]>([]);
  const [boostAfter, setBoostAfter] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onPickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const next = files.slice(0, 6 - images.length).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...next]);
    e.target.value = "";
  }

  function removeImage(idx: number) {
    setImages((prev) => {
      URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
  }

  const defaultUnit = type === "klus" ? "per_uur" : "per_dag";

  async function geocodePostcode(pc: string) {
    // Free PDOK Locatieserver — no key required.
    const url = `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=postcode:${encodeURIComponent(
      pc.replace(/\s+/g, ""),
    )}&fl=centroide_ll&rows=1`;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const json = await res.json();
      const doc = json?.response?.docs?.[0];
      const m = doc?.centroide_ll?.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
      if (!m) return null;
      return { lng: parseFloat(m[1]), lat: parseFloat(m[2]) };
    } catch {
      return null;
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) throw new Error("Niet ingelogd.");

      const coords = await geocodePostcode(postcode);
      const unit = priceUnit === "bieden" ? "bieden" : priceUnit;
      const cents =
        unit === "bieden" || !priceCents ? null : Math.round(parseFloat(priceCents) * 100);

      const { data, error } = await supabase
        .from("listings")
        .insert({
          owner_id: user.id,
          type,
          category_id: categoryId,
          title,
          description,
          price_cents: cents,
          price_unit: unit,
          postcode,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          images: [],
          status: "actief",
          is_demo: false,
        })
        .select("id")
        .single();
      if (error) throw error;

      // Upload photos into <uid>/<listing-id>/ and store their public URLs.
      if (images.length > 0 && data?.id) {
        const urls: string[] = [];
        for (let i = 0; i < images.length; i++) {
          const { file } = images[i];
          const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
          const path = `${user.id}/${data.id}/${Date.now()}-${i}.${ext}`;
          const up = await supabase.storage
            .from("listing-images")
            .upload(path, file, { contentType: file.type, upsert: false });
          if (up.error) throw up.error;
          const { data: pub } = supabase.storage
            .from("listing-images")
            .getPublicUrl(path);
          urls.push(pub.publicUrl);
        }
        await supabase.from("listings").update({ images: urls }).eq("id", data.id);
      }

      if (boostAfter && data?.id) {
        navigate({
          to: "/advertentie/$id",
          params: { id: data.id },
          search: { boost: "open" } as never,
          replace: true,
        });
      } else {
        navigate({ to: "/mijn", replace: true });
      }
      void data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Er ging iets mis.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper-grain">
      <PageHeader />
      <main className="mx-auto max-w-2xl px-5 py-10">
        <Link
          to="/mijn"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Terug naar mijn advertenties
        </Link>
        <h1 className="mt-4 font-serif text-3xl">Plaats een advertentie</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Vertel je buren wat je zoekt of aanbiedt. Alles staat binnen een minuut online.
        </p>

        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-5">
          <Field label="Ik zoek / bied">
            <div className="flex gap-2">
              {(["klus", "verhuur"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setType(t);
                    setPriceUnit(t === "klus" ? "per_uur" : "per_dag");
                  }}
                  className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                    type === t
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  }`}
                >
                  {t === "klus" ? "Klusje / hulp" : "Verhuur / lenen"}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Categorie">
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="">Kies een categorie…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Titel">
            <input
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "klus"
                  ? "bv. Heggen knippen — 1 middagje werk"
                  : "bv. Ladder 6m te huur"
              }
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </Field>

          <Field label="Beschrijving">
            <textarea
              required
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Wat, wanneer, en wat je verwacht."
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Prijseenheid">
              <select
                value={priceUnit}
                onChange={(e) =>
                  setPriceUnit(
                    e.target.value as
                      | "bieden"
                      | "per_uur"
                      | "per_dag"
                      | "per_week"
                      | "vast",
                  )
                }
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="bieden">Prijs op aanvraag</option>
                <option value={defaultUnit}>
                  {defaultUnit === "per_uur" ? "Per uur" : "Per dag"}
                </option>
                <option value="per_week">Per week</option>
                <option value="vast">Vaste prijs</option>
              </select>
            </Field>
            <Field label="Prijs (€)">
              <input
                type="number"
                min="0"
                step="0.5"
                disabled={priceUnit === "bieden"}
                value={priceCents}
                onChange={(e) => setPriceCents(e.target.value)}
                placeholder={priceUnit === "bieden" ? "—" : "0,00"}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary disabled:bg-muted"
              />
            </Field>
          </div>

          <Field label="Postcode">
            <input
              required
              pattern="^[0-9]{4}\s?[A-Za-z]{2}$"
              value={postcode}
              onChange={(e) => setPostcode(e.target.value)}
              placeholder="2411 AB"
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Op de kaart tonen we een 'fuzzy' locatie in je buurt, nooit je exacte adres.
            </p>
          </Field>

          <Field label={`Foto's (${images.length}/6)`}>
            <div className="flex flex-wrap gap-3">
              {images.map((img, i) => (
                <div
                  key={img.preview}
                  className="relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <img
                    src={img.preview}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute right-1 top-1 rounded-full bg-background/90 px-1.5 text-xs text-foreground shadow"
                    aria-label="Foto verwijderen"
                  >
                    ×
                  </button>
                </div>
              ))}
              {images.length < 6 ? (
                <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-2xl text-muted-foreground transition hover:border-primary hover:text-primary">
                  +
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={onPickImages}
                  />
                </label>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Eerste foto wordt de hoofdafbeelding. Max 6 stuks.
            </p>
          </Field>

          <div className="rounded-2xl border-2 border-orange-500/40 bg-gradient-to-br from-orange-500/10 via-orange-400/5 to-transparent p-5 shadow-soft">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white shadow-soft">
                <IconSpark size={18} />
              </span>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Aanrader
                  </span>
                  <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                    7 dagen effect
                  </span>
                </div>
                <h3 className="mt-1 font-serif text-lg leading-tight">
                  Direct op plek 1 in je buurt — €3
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Met een Noodklus springt je advertentie 7 dagen lang bovenaan de
                  lijst én bovenop de kaart. Buren in jouw postcodegebied krijgen
                  meteen een melding.
                </p>

                <div className="mt-4 overflow-hidden rounded-xl border border-orange-500/30 bg-background/80">
                  <div className="bg-orange-500/10 px-3 py-2 text-xs font-semibold text-orange-800">
                    Zo ziet je advertentie eruit voor buren in de buurt
                  </div>
                  <div className="divide-y divide-border/60 px-3 py-2">
                    <RankRow rank={1} highlighted title={title || "Jouw advertentie"} />
                    <RankRow rank={2} title="Andere advertentie" />
                    <RankRow rank={3} title="Andere advertentie" />
                    <RankRow rank={4} title="Andere advertentie" />
                  </div>
                </div>

                <ul className="mt-4 grid gap-2 text-sm">
                  <BoostBenefit>
                    <b>Plek 1 in zoekresultaten</b> — boven alle gewone advertenties
                    in je buurt
                  </BoostBenefit>
                  <BoostBenefit>
                    <b>Plek 1 op de kaart</b> — jouw marker springt bovenaan de
                    lijst en krijgt een vlam-icoon
                  </BoostBenefit>
                  <BoostBenefit>
                    <b>7 dagen lang zichtbaar</b> — daarna wordt je advertentie
                    automatisch weer normaal gesorteerd
                  </BoostBenefit>
                  <BoostBenefit>
                    <b>Pushmelding naar buren</b> in jouw radius — iedereen in de
                    buurt weet het meteen
                  </BoostBenefit>
                  <BoostBenefit>
                    <b>Gemiddeld binnen 2 uur</b> een eerste reactie (i.p.v. 1-2
                    dagen)
                  </BoostBenefit>
                  <BoostBenefit>
                    <b>Eenmalig €3</b>, geen abonnement — na 7 dagen automatisch
                    weer normaal
                  </BoostBenefit>
                </ul>

                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-orange-500/40 bg-background p-3 transition hover:border-orange-500">
                  <input
                    type="checkbox"
                    checked={boostAfter}
                    onChange={(e) => setBoostAfter(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-orange-500"
                  />
                  <span className="text-sm">
                    <span className="font-semibold text-foreground">
                      Ja, plaats direct als Noodklus (€3)
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      Na 'Plaats advertentie' opent de betaling. Je kunt dit ook
                      later nog aanzetten.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </div>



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
            {submitting ? "Plaatsen…" : "Plaats advertentie"}
          </button>
        </form>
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

function PageHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
            <IconLoop size={18} />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">
            LocalLoop
          </span>
        </Link>
        <AuthNavButton />
      </div>
    </header>
  );
}

function BoostBenefit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
      <span className="text-foreground">{children}</span>
    </li>
  );
}

function RankRow({
  rank,
  title,
  highlighted = false,
}: {
  rank: number;
  title: string;
  highlighted?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 py-2 ${
        highlighted
          ? "-mx-3 -my-0.5 rounded-lg bg-orange-500/10 px-3 py-2.5 ring-1 ring-orange-500/30"
          : ""
      }`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          highlighted
            ? "bg-orange-500 text-white"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {rank}
      </span>
      <span
        className={`truncate text-sm ${
          highlighted ? "font-semibold text-foreground" : "text-muted-foreground"
        }`}
      >
        {title}
      </span>
      {highlighted ? (
        <span className="ml-auto shrink-0 rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
          Jij
        </span>
      ) : null}
    </div>
  );
}
