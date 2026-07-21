import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";

type Props = {
  onClose: () => void;
} & (
  | { targetType: "listing"; listingId: string; targetLabel: string }
  | { targetType: "user"; reportedUserId: string; targetLabel: string }
);

const REASONS = [
  "Spam of oplichting",
  "Ongepaste of aanstootgevende inhoud",
  "Nepadvertentie",
  "Intimiderend of onveilig gedrag",
  "Iets anders",
];

export function ReportDialog(props: Props) {
  const { user } = useSession();
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setError(null);
    const { error: insertError } = await supabase.from("reports").insert({
      reporter_id: user.id,
      target_type: props.targetType,
      listing_id: props.targetType === "listing" ? props.listingId : null,
      reported_user_id: props.targetType === "user" ? props.reportedUserId : null,
      reason,
      details: details.trim() ? details.trim() : null,
    });
    setSubmitting(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setDone(true);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 backdrop-blur-sm"
      onClick={props.onClose}
    >
      <div
        className="my-8 w-full max-w-md rounded-3xl border border-border bg-background p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl leading-tight">Melden</h2>
            <p className="mt-1 text-sm text-muted-foreground">{props.targetLabel}</p>
          </div>
          <button
            onClick={props.onClose}
            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Sluit
          </button>
        </div>

        {done ? (
          <div className="rounded-2xl border border-border bg-card p-4 text-sm text-foreground">
            Bedankt, je melding is ontvangen. Een moderator bekijkt dit zo snel mogelijk.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">Reden</span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">Toelichting (optioneel)</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Wat is er precies aan de hand?"
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </label>

            {error ? (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Versturen…" : "Melding versturen"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ReportButton({ className, onClick }: { className?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        className ??
        "text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      }
    >
      Melden
    </button>
  );
}
