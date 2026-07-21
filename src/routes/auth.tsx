import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { useState, useEffect } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { IconLoop } from "@/components/icons";

const searchSchema = z.object({
  redirect: fallback(z.string(), "/").default("/"),
  mode: fallback(z.string(), "in").default("in"),
});

export const Route = createFileRoute("/auth")({
  validateSearch: zodValidator(searchSchema),
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Inloggen — LocalLoop" },
      {
        name: "description",
        content:
          "Log in of maak een LocalLoop-account aan om advertenties te plaatsen en met buren te reageren.",
      },
    ],
  }),
});

function isSafeInternalPath(p: string): boolean {
  return p.startsWith("/") && !p.startsWith("//") && !p.includes("://");
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">(search.mode === "up" ? "up" : "in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const target = isSafeInternalPath(search.redirect) ? search.redirect : "/";

  // Redirect away if already signed in (e.g. after OAuth callback).
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && s) {
        navigate({ to: target as "/", replace: true });
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: target as "/", replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate, target]);

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === "up") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName || email.split("@")[0] },
          },
        });
        if (error) throw error;
        setInfo("Check je inbox — we sturen een bevestigingsmail.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Er ging iets mis.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setSubmitting(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        setError(result.error.message || "Google-inloggen mislukt.");
        setSubmitting(false);
        return;
      }
      // If not redirected, session is set — the listener above navigates away.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google-inloggen mislukt.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper-grain">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"
            >
              <IconLoop size={18} />
            </span>
            <span className="font-serif text-xl font-semibold tracking-tight">
              LocalLoop
            </span>
          </Link>
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← Terug
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col px-5 py-12">
        <h1 className="font-serif text-3xl">
          {mode === "in" ? "Welkom terug" : "Maak een account"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "in"
            ? "Log in om te reageren en advertenties te plaatsen."
            : "Sluit je aan bij je buren en start met klusjes of verhuur."}
        </p>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-soft transition hover:border-primary/40 disabled:opacity-50"
        >
          <GoogleGlyph /> Doorgaan met Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
          <div className="h-px flex-1 bg-border" />
          of met e-mail
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleEmail} className="flex flex-col gap-3">
          {mode === "up" ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-foreground">Naam</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Hoe wil je heten in de buurt?"
                className="rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>
          ) : null}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-foreground">E-mail</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-foreground">Wachtwoord</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "up" ? "new-password" : "current-password"}
              className="rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>

          {error ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {info ? (
            <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
              {info}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? "Bezig…"
              : mode === "in"
                ? "Inloggen"
                : "Account aanmaken"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "in" ? "Nog geen account?" : "Al een account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "in" ? "up" : "in");
              setError(null);
              setInfo(null);
            }}
            className="font-medium text-primary hover:underline"
          >
            {mode === "in" ? "Registreer hier" : "Log in"}
          </button>
        </p>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Door door te gaan ga je akkoord met onze{" "}
          <Link to="/voorwaarden" className="underline hover:text-foreground">
            algemene voorwaarden
          </Link>
          .
        </p>
      </main>
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.17-1.84H9v3.48h4.84a4.14 4.14 0 01-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.8.54-1.83.86-3.05.86-2.35 0-4.34-1.59-5.05-3.71H.96v2.33A9 9 0 009 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.71A5.41 5.41 0 013.66 9c0-.59.1-1.17.29-1.71V4.96H.96A9 9 0 000 9c0 1.45.35 2.82.96 4.04l2.99-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 00.96 4.96l2.99 2.33C4.66 5.17 6.65 3.58 9 3.58z"
      />
    </svg>
  );
}
