import { useCallback, useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createBoostCheckout } from "@/lib/boost.functions";
import { IconSpark } from "@/components/icons";

type Props = {
  listingId: string;
  onClose: () => void;
};

export function BoostCheckoutModal({ listingId, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const fetchClientSecret = useCallback(async (): Promise<string> => {
    const returnUrl = `${window.location.origin}/advertentie/${listingId}?boost=success`;
    try {
      const result = await createBoostCheckout({
        data: { listingId, returnUrl, environment: getStripeEnvironment() },
      });
      if ("error" in result) throw new Error(result.error);
      if (!result.clientSecret) throw new Error("Geen client secret ontvangen");
      return result.clientSecret;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Onbekende fout";
      setError(msg);
      throw e;
    }
  }, [listingId]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-lg rounded-3xl border border-border bg-background p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-orange-600">
              <IconSpark size={12} />
              Noodklus-boost · €3
            </div>
            <h2 className="mt-3 font-serif text-2xl leading-tight">
              7 dagen bovenaan in de buurt
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Voor €3 (eenmalig) haal je maximaal uit je klus.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Sluit
          </button>
        </div>

        <ul className="mb-5 grid gap-2 rounded-2xl bg-orange-500/5 p-4 text-sm">
          <BenefitRow>Bovenaan het overzicht én bovenaan de kaart</BenefitRow>
          <BenefitRow>Opvallende oranje 'Noodklus'-badge en vlam-icoon</BenefitRow>
          <BenefitRow>Directe pushmelding aan buren in je radius</BenefitRow>
          <BenefitRow>Gemiddeld 5× meer reacties in de eerste 24 uur</BenefitRow>
          <BenefitRow>7 volle dagen zichtbaar — daarna automatisch terug</BenefitRow>
          <BenefitRow>Eenmalig €3, geen abonnement</BenefitRow>
        </ul>

        {error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            <p>De betaling is niet gelukt: {error}</p>
            <p className="mt-1">Wil je het nog een keer proberen?</p>
            <button
              onClick={retry}
              className="mt-3 rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90"
            >
              Probeer opnieuw
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border">
            <EmbeddedCheckoutProvider
              key={attempt}
              stripe={getStripe()}
              options={{ fetchClientSecret }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        )}
      </div>
    </div>
  );
}

function BenefitRow({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <IconSpark size={14} className="mt-0.5 shrink-0 text-orange-600" />
      <span className="text-foreground">{children}</span>
    </li>
  );
}
