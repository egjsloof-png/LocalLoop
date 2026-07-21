import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { IconLoop } from "@/components/icons";

type Profile = {
  id: string;
  phone_verified_at: string | null;
  ideal_verified_at: string | null;
};

/**
 * Returns which of the three verification steps are still open for the current user.
 * Email = Supabase `email_confirmed_at`. Phone + iDEAL live on the profile.
 */
export function useVerificationStatus() {
  const { user, loading } = useSession();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile-verification", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_profile");
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return (row ?? null) as Profile | null;
    },
  });

  const emailOk = !!user?.email_confirmed_at;
  const phoneOk = !!profile?.phone_verified_at;
  const idealOk = !!profile?.ideal_verified_at;
  // Telefoonverificatie is tijdelijk niet verplicht i.v.m. SMS-kosten.
  const fullyVerified = emailOk && idealOk;

  return {
    loading: loading || (!!user?.id && isLoading),
    emailOk,
    phoneOk,
    idealOk,
    fullyVerified,
  };
}

/**
 * Renders children only when the current user has completed email, phone AND iDEAL
 * verification. Otherwise shows a friendly wall pointing to /profiel.
 */
export function RequireVerified({
  children,
  title = "Verifieer eerst je account",
  intro = "Om spam en oplichting te voorkomen vragen we elke buur om twee snelle checks. Daarna kun je zonder gedoe advertenties plaatsen, berichten sturen en spullen huren.",
}: {
  children: React.ReactNode;
  title?: string;
  intro?: string;
}) {
  const { loading, emailOk, idealOk, fullyVerified } =
    useVerificationStatus();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-paper-grain">
        <div className="rounded-2xl border border-border bg-card px-6 py-4 text-sm text-muted-foreground">
          Laden…
        </div>
      </div>
    );
  }

  if (fullyVerified) return <>{children}</>;

  return (
    <div className="min-h-screen bg-paper-grain">
      <nav className="sticky top-0 z-30 border-b border-border bg-paper-cream/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link to="/" className="inline-flex items-center gap-2 font-serif text-lg">
            <IconLoop size={22} className="text-primary" />
            LocalLoop
          </Link>
        </div>
      </nav>
      <main className="mx-auto max-w-xl px-5 py-10">
        <div className="rounded-3xl border border-border bg-card p-7 shadow-soft">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Verificatie vereist
          </p>
          <h1 className="mt-1 font-serif text-3xl text-foreground">{title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">{intro}</p>

          <ul className="mt-6 space-y-3">
            <Step
              done={emailOk}
              label="E-mail bevestigen"
              hint={
                emailOk
                  ? "Bevestigd."
                  : "Open de bevestigingsmail die we je toestuurden en klik op de link."
              }
            />
            <Step
              done={idealOk}
              label="iDEAL identiteitscheck (€0,01)"
              hint={
                idealOk
                  ? "Bevestigd."
                  : "Eenmalig €0,01 via iDEAL — wordt automatisch teruggestort."
              }
            />
          </ul>

          <p className="mt-4 text-[11px] text-muted-foreground">
            SMS-verificatie is optioneel en levert je later een extra
            "Geverifieerde buur"-badge op.
          </p>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Link
              to="/mijn"
              className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              ← terug
            </Link>
            <Link
              to="/profiel"
              className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition hover:bg-primary/90"
            >
              Naar verificatie
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Waarom? Geverifieerde buren krijgen sneller reacties, en het houdt
          LocalLoop veilig voor iedereen in de buurt.
        </p>
      </main>
    </div>
  );
}

function Step({
  done,
  label,
  hint,
}: {
  done: boolean;
  label: string;
  hint: string;
}) {
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-border bg-background px-4 py-3">
      <span
        className={
          "mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-semibold " +
          (done
            ? "bg-meadow/20 text-meadow-foreground"
            : "bg-muted text-muted-foreground")
        }
        aria-hidden
      >
        {done ? "✓" : ""}
      </span>
      <div className="min-w-0">
        <p
          className={
            "text-sm font-medium " +
            (done ? "text-muted-foreground line-through" : "text-foreground")
          }
        >
          {label}
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
    </li>
  );
}
