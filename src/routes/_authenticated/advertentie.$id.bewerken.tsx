import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/advertentie/$id/bewerken")({
  component: BewerkPage,
  head: () => ({ meta: [{ title: "Bewerk advertentie · LocalLoop" }] }),
});

type Category = { id: string; label: string };

type PriceUnit = "bieden" | "per_uur" | "per_dag" | "per_week" | "vast";

function BewerkPage() {
  const { id } = Route.useParams();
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

  const { data: listing, isLoading, error: loadError } = useQuery({
    queryKey: ["listing-edit", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"klus" | "verhuur">("klus");
  const [categoryId, setCategoryId] = useState("");
  const [priceUnit, setPriceUnit] = useState<PriceUnit>("bieden");
  const [priceCents, setPriceCents] = useState("");
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<{ file: File; preview: string }[]>([]);
  const [status, setStatus] = useState<"actief" | "gepauzeerd" | "vervuld">("actief");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!listing) return;
    setTitle(listing.title);
    setDescription(listing.description);
    setType(listing.type as "klus" | "verhuur");
    setCategoryId(listing.category_id);
    setPriceUnit(listing.price_unit as PriceUnit);
    setPriceCents(listing.price_cents != null ? (listing.price_cents / 100).toString() : "");
    setExistingImages((listing.images ?? []) as string[]);
    setStatus(listing.status as "actief" | "gepauzeerd" | "vervuld");
  }, [listing]);

  function onPickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const room = 6 - existingImages.length - newImages.length;
    const next = files.slice(0, room).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setNewImages((prev) => [...prev, ...next]);
    e.target.value = "";
  }

  function removeExisting(idx: number) {
    setExistingImages((prev) => prev.filter((_, i) => i !== idx));
  }
  function removeNew(idx: number) {
    setNewImages((prev) => {
      URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) throw new Error("Niet ingelogd.");

      const uploaded: string[] = [];
      for (let i = 0; i < newImages.length; i++) {
        const { file } = newImages[i];
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
        const path = `${user.id}/${id}/${Date.now()}-${i}.${ext}`;
        const up = await supabase.storage
          .from("listing-images")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw up.error;
        const { data: pub } = supabase.storage.from("listing-images").getPublicUrl(path);
        uploaded.push(pub.publicUrl);
      }

      const cents =
        priceUnit === "bieden" || !priceCents
          ? null
          : Math.round(parseFloat(priceCents) * 100);

      const { error: updErr } = await supabase
        .from("listings")
        .update({
          title,
          description,
          type,
          category_id: categoryId,
          price_unit: priceUnit,
          price_cents: cents,
          images: [...existingImages, ...uploaded],
          status,
        })
        .eq("id", id);
      if (updErr) throw updErr;

      navigate({ to: "/advertentie/$id", params: { id }, replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Er ging iets mis.");
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete() {
    if (!confirm("Advertentie definitief verwijderen?")) return;
    const { error } = await supabase.from("listings").delete().eq("id", id);
    if (error) {
      setError(error.message);
      return;
    }
    navigate({ to: "/mijn", replace: true });
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-paper-grain">
        <PageHeader />
        <div className="mx-auto max-w-2xl px-5 py-10 text-sm text-muted-foreground">Laden…</div>
      </div>
    );
  }
  if (loadError || !listing) {
    return (
      <div className="min-h-screen bg-paper-grain">
        <PageHeader />
        <div className="mx-auto max-w-2xl px-5 py-10 text-center">
          <h1 className="font-serif text-2xl">Kon advertentie niet laden</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Waarschijnlijk bestaat deze niet of ben je niet de eigenaar.
          </p>
          <Link
            to="/mijn"
            className="mt-4 inline-flex rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
          >
            Naar mijn advertenties
          </Link>
        </div>
      </div>
    );
  }

  const totalImages = existingImages.length + newImages.length;

  return (
    <div className="min-h-screen bg-paper-grain">
      <PageHeader />
      <main className="mx-auto max-w-2xl px-5 py-10">
        <Link
          to="/advertentie/$id"
          params={{ id }}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Terug naar advertentie
        </Link>
        <h1 className="mt-4 font-serif text-3xl">Bewerk advertentie</h1>

        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-5">
          <Field label="Ik zoek / bied">
            <div className="flex gap-2">
              {(["klus", "verhuur"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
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

          <Field label="Status">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="actief">Actief — zichtbaar in de buurt</option>
              <option value="gepauzeerd">Gepauzeerd — tijdelijk verborgen</option>
              <option value="vervuld">Vervuld — klaar</option>
            </select>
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
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </Field>

          <Field label="Titel">
            <input
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </Field>

          <Field label="Beschrijving">
            <textarea
              required
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Prijseenheid">
              <select
                value={priceUnit}
                onChange={(e) => setPriceUnit(e.target.value as PriceUnit)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="bieden">Prijs op aanvraag</option>
                <option value="per_uur">Per uur</option>
                <option value="per_dag">Per dag</option>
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

          <Field label={`Foto's (${totalImages}/6)`}>
            <div className="flex flex-wrap gap-3">
              {existingImages.map((url, i) => (
                <div key={url} className="relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted">
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeExisting(i)}
                    className="absolute right-1 top-1 rounded-full bg-background/90 px-1.5 text-xs text-foreground shadow"
                    aria-label="Foto verwijderen"
                  >×</button>
                </div>
              ))}
              {newImages.map((img, i) => (
                <div key={img.preview} className="relative h-20 w-20 overflow-hidden rounded-lg border border-primary/40 bg-muted">
                  <img src={img.preview} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeNew(i)}
                    className="absolute right-1 top-1 rounded-full bg-background/90 px-1.5 text-xs text-foreground shadow"
                    aria-label="Foto verwijderen"
                  >×</button>
                </div>
              ))}
              {totalImages < 6 ? (
                <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-2xl text-muted-foreground transition hover:border-primary hover:text-primary">
                  +
                  <input type="file" accept="image/*" multiple className="hidden" onChange={onPickImages} />
                </label>
              ) : null}
            </div>
          </Field>

          {error ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onDelete}
              className="rounded-full border border-destructive/30 bg-background px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              Verwijder advertentie
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Opslaan…" : "Wijzigingen opslaan"}
            </button>
          </div>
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
          <span className="font-serif text-xl font-semibold tracking-tight">LocalLoop</span>
        </Link>
        <AuthNavButton />
      </div>
    </header>
  );
}
