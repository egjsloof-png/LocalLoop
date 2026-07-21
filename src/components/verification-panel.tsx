import { useCallback, useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import {
  sendPhoneOtp,
  verifyPhoneOtp,
  startIdealVerification,
} from "@/lib/verification.functions";
import { IconPhone, IconShield, IconCheck } from "@/components/icons";

type Props = {
  phoneNumber: string | null;
  phoneVerifiedAt: string | null;
  idealVerifiedAt: string | null;
  onChanged: () => void;
};

export function VerificationPanel({
  phoneNumber,
  phoneVerifiedAt,
  idealVerifiedAt,
  onChanged,
}: Props) {
  const [idealOpen, setIdealOpen] = useState(false);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <PhoneCard
        phoneNumber={phoneNumber}
        verifiedAt={phoneVerifiedAt}
        onChanged={onChanged}
      />
      <IdealCard
        verifiedAt={idealVerifiedAt}
        onStart={() => setIdealOpen(true)}
      />
      {idealOpen ? (
        <IdealCheckoutModal onClose={() => { setIdealOpen(false); onChanged(); }} />
      ) : null}
    </div>
  );
}

function PhoneCard({
  phoneNumber,
  verifiedAt,
  onChanged,
}: {
  phoneNumber: string | null;
  verifiedAt: string | null;
  onChanged: () => void;
}) {
  const [phone, setPhone] = useState(phoneNumber ?? "");
  const [step, setStep] = useState<"idle" | "sent">("idle");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const verified = !!verifiedAt;

  async function onSend() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await sendPhoneOtp({ data: { phoneNumber: phone } });
      if ("error" in res) throw new Error(res.error);
      setStep("sent");
      setMsg("Code verstuurd — check je berichten.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Kon SMS niet versturen.");
    } finally {
      setBusy(false);
    }
  }

  async function onVerify() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await verifyPhoneOtp({ data: { phoneNumber: phone, code } });
      if ("error" in res) throw new Error(res.error);
      setMsg("Telefoonnummer geverifieerd.");
      setStep("idle");
      setCode("");
      onChanged();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Verifiëren mislukt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-sm font-medium">
          <IconPhone size={16} />
          Telefoonnummer
        </span>
        {verified ? <Verified /> : <span className="text-[11px] text-muted-foreground">Niet geverifieerd</span>}
      </div>

      {verified ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Bevestigd nummer: <span className="text-foreground">{phoneNumber}</span>
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+31 6 12345678"
            disabled={step === "sent" || busy}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
          {step === "sent" ? (
            <div className="flex gap-2">
              <input
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="6-cijferige code"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm tracking-widest focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={onVerify}
                disabled={busy || code.length !== 6}
                className="rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                Check
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={busy || phone.length < 6}
              className="w-full rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/15 disabled:opacity-60"
            >
              {busy ? "Versturen…" : "Stuur SMS-code"}
            </button>
          )}
          {step === "sent" ? (
            <button
              type="button"
              onClick={onSend}
              disabled={busy}
              className="text-[11px] text-muted-foreground underline underline-offset-2"
            >
              Code opnieuw sturen
            </button>
          ) : null}
        </div>
      )}
      {msg ? <p className="mt-2 text-[11px] text-muted-foreground">{msg}</p> : null}
    </div>
  );
}

function IdealCard({
  verifiedAt,
  onStart,
}: {
  verifiedAt: string | null;
  onStart: () => void;
}) {
  const verified = !!verifiedAt;
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-sm font-medium">
          <IconShield size={16} />
          Identiteit via iDEAL
        </span>
        {verified ? <Verified /> : <span className="text-[11px] text-muted-foreground">Niet geverifieerd</span>}
      </div>
      {verified ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Je bank bevestigde je naam op {new Date(verifiedAt!).toLocaleDateString("nl-NL")}.
        </p>
      ) : (
        <>
          <p className="mt-3 text-xs text-muted-foreground">
            We doen een eenmalige iDEAL-check van <span className="text-foreground">€0,01</span>.
            Het bedrag wordt direct teruggestort — je krijgt de badge zodra je
            bank de betaling bevestigt.
          </p>
          <button
            type="button"
            onClick={onStart}
            className="mt-3 w-full rounded-full border border-secondary/40 bg-secondary/15 px-4 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary/25"
          >
            Verifiëren met iDEAL
          </button>
        </>
      )}
    </div>
  );
}

function Verified() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-meadow/20 px-2 py-0.5 text-[11px] font-medium text-meadow-foreground">
      <IconCheck size={12} /> Geverifieerd
    </span>
  );
}

function IdealCheckoutModal({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const fetchClientSecret = useCallback(async (): Promise<string> => {
    const returnUrl = `${window.location.origin}/profiel?ideal=success`;
    try {
      const res = await startIdealVerification({
        data: { returnUrl, environment: getStripeEnvironment() },
      });
      if ("error" in res) throw new Error(res.error);
      if (!res.clientSecret) throw new Error("Geen client secret ontvangen.");
      return res.clientSecret;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Onbekende fout";
      setError(msg);
      throw e;
    }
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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary/20 px-2.5 py-1 text-xs font-medium text-secondary-foreground">
              <IconShield size={12} />
              iDEAL-check · €0,01
            </div>
            <h2 className="mt-3 font-serif text-2xl leading-tight">
              Identiteit bevestigen
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Kies je bank. Je betaalt 1 cent en die krijg je direct terug.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Sluit
          </button>
        </div>

        {error ? (
          <div className="mb-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div className="min-h-[420px] overflow-hidden rounded-2xl border border-border">
          <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    </div>
  );
}
