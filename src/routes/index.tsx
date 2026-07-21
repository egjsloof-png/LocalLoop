import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import heroImg from "@/assets/hero-bodegraven.jpg";

import {
  IconCheck,
  IconLoop,
  IconWrench,
  IconLadder,
  IconLeaf,
  IconBike,
  IconShield,
  IconSpark,
} from "@/components/icons";
import { AuthNavButton } from "@/components/auth-nav-button";
import { MobileNav } from "@/components/mobile-nav";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <Hero />
      <TrustBar />
      <HowItWorks />
      <TwoSides />
      <Safety />
      <Impact />
      <Waitlist />
      <Footer />
    </div>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden
        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"
      >
        <IconLoop size={18} />
      </span>
      <span className="font-serif text-xl font-semibold tracking-tight">
        LocalLoop
      </span>
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Logo />
        <nav className="hidden gap-8 text-sm text-muted-foreground md:flex">
          <Link to="/buurt" className="hover:text-foreground">In de buurt</Link>
          <Link to="/kaart" className="hover:text-foreground">Kaart</Link>
          <a href="#hoe" className="hover:text-foreground">Hoe het werkt</a>
          <a href="#veilig" className="hover:text-foreground">Veiligheid</a>
          <a href="#impact" className="hover:text-foreground">Impact</a>
        </nav>
        <div className="flex items-center gap-2">
          <AuthNavButton />
          <a
            href="#waitlist"
            className="hidden rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90 sm:inline-flex"
          >
            Doe mee
          </a>
          <MobileNav
            extraItems={[
              { href: "#hoe", label: "Hoe het werkt" },
              { href: "#veilig", label: "Veiligheid" },
              { href: "#impact", label: "Impact" },
              { href: "#waitlist", label: "Doe mee" },
            ]}
          />
        </div>

      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-paper-grain">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2 md:gap-8 md:py-24">
        <div className="flex flex-col justify-center">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Nu in oprichting · overal in Nederland
          </span>
          <h1 className="mt-5 font-serif text-5xl leading-[1.05] text-balance md:text-6xl">
            Jouw buurt,<br />
            <span className="text-primary">in een loop.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Een hyperlokale marktplaats voor klusjes en verhuur — met je eigen
            buren, in je eigen dorp of stad. Geen commissie, geen buitenlandse
            tussenpartij: geld, spullen en talent blijven om de hoek.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#waitlist"
              className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lift transition hover:translate-y-[-1px]"
            >
              Word oprichter van de eerste 100
            </a>
            <a
              href="#hoe"
              className="rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              Zo werkt het
            </a>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Gratis voor particulieren · SMS + iDEAL geverifieerd · AVG-proof
          </p>
        </div>

        <div className="relative">
          <div className="relative overflow-hidden rounded-3xl border border-border shadow-lift">
            <img
              src={heroImg}
              alt="Illustratie van een Nederlands dorp met verbonden huizen"
              width={1600}
              height={1200}
              className="h-full w-full object-cover"
            />
          </div>
          <FloatingCard
            className="absolute -left-4 bottom-6 md:-left-8"
            icon={<IconLadder />}
            title="Ladder te leen"
            meta="€4 / dag · Willem, 400 m"
          />
          <FloatingCard
            className="absolute -right-3 top-6 md:-right-6"
            icon={<IconLeaf />}
            title="Bladeren harken"
            meta="Vandaag · €25 · Noodklus"
            accent
          />
        </div>
      </div>
    </section>
  );
}

function FloatingCard({
  className = "",
  icon,
  title,
  meta,
  accent = false,
}: {
  className?: string;
  icon: React.ReactNode;
  title: string;
  meta: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-lift ${className}`}
    >
      <span
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${accent ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground"}`}
        aria-hidden
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-semibold">{title}</div>
        <div
          className={`text-xs ${accent ? "text-primary font-medium" : "text-muted-foreground"}`}
        >
          {meta}
        </div>
      </div>
    </div>
  );
}

function TrustBar() {
  const items = [
    "SMS-verificatie",
    "iDEAL-check €0,01",
    "Escrow via Mollie",
    "Beoordelingen & fooi",
  ];
  return (
    <div className="border-y border-border bg-card/60">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-5 text-sm text-muted-foreground">
        {items.map((i) => (
          <span key={i} className="flex items-center gap-2">
            <IconCheck className="text-primary" /> {i}
          </span>
        ))}
      </div>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    {
      n: "01",
      t: "Plaats je klus of huuritem",
      d: "In een minuut. Foto, locatie, prijs. Kies 'Noodklus' voor directe pushmeldingen in de buurt.",
    },
    {
      n: "02",
      t: "Match met een buur",
      d: "Chat in de app. Alle profielen zijn geverifieerd via SMS en iDEAL — je weet met wie je te maken hebt.",
    },
    {
      n: "03",
      t: "Betaal veilig, review eerlijk",
      d: "Betaling wacht in escrow tot de klus klaar is. Daarna een review en optioneel een fooi.",
    },
  ];
  return (
    <section id="hoe" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
      <div className="mb-14 max-w-2xl">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">
          Hoe het werkt
        </p>
        <h2 className="mt-3 font-serif text-4xl text-balance md:text-5xl">
          Van vraag tot handdruk in drie stappen.
        </h2>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {steps.map((s) => (
          <div
            key={s.n}
            className="group rounded-3xl border border-border bg-card p-7 shadow-soft transition hover:shadow-lift"
          >
            <div className="font-serif text-4xl text-primary/80">{s.n}</div>
            <h3 className="mt-4 font-serif text-2xl">{s.t}</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {s.d}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function TwoSides() {
  return (
    <section className="bg-secondary/60">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-20 md:grid-cols-2 md:py-24">
        <SideCard
          badge="Klussen"
          title="Hulp nodig? Vraag het je buren."
          bullets={[
            "Van bladeren harken tot laptop-hulp",
            "Kies zelf: gunnen aan een buur of een lokale prof",
            "Noodklus? Direct push naar mensen in de buurt",
          ]}
          icon={<IconWrench />}
        />
        <SideCard
          badge="Verhuur"
          title="Deel wat je hebt. Bespaar wat je niet nodig hebt."
          bullets={[
            "Boormachines, aanhangers, kinderwagens, party-tent",
            "Kalender + borg + verzekerde afhandeling",
            "Verdien iets terug aan spullen die stilstaan",
          ]}
          icon={<IconBike />}
        />
      </div>
    </section>
  );
}

function SideCard({
  badge,
  title,
  bullets,
  icon,
}: {
  badge: string;
  title: string;
  bullets: string[];
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-border bg-card p-8 shadow-soft">
      <div className="flex items-center gap-3">
        <span
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary"
          aria-hidden
        >
          {icon}
        </span>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          {badge}
        </span>
      </div>
      <h3 className="mt-5 font-serif text-3xl text-balance">{title}</h3>
      <ul className="mt-5 space-y-3 text-muted-foreground">
        {bullets.map((b) => (
          <li key={b} className="flex gap-3">
            <IconCheck className="mt-1 shrink-0 text-primary" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Safety() {
  const layers = [
    { t: "SMS-verificatie", d: "Elke gebruiker koppelt een echt Nederlands telefoonnummer." },
    { t: "iDEAL-check €0,01", d: "Naam gekoppeld aan bankrekening. Geen PSD2-data opgeslagen." },
    { t: "Escrow-tussenrekening", d: "Betaling pas vrij als beide partijen afronden." },
    { t: "Reviews & fooi", d: "Reputatie is lokaal. Extra waardering optioneel." },
  ];
  return (
    <section id="veilig" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
      <div className="grid gap-12 md:grid-cols-[1fr_1.2fr] md:gap-16">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-primary">
            Vertrouwen
          </p>
          <h2 className="mt-3 font-serif text-4xl text-balance md:text-5xl">
            Vier lagen tussen jou en gedoe.
          </h2>
          <p className="mt-5 text-muted-foreground">
            LocalLoop is een elektronisch prikbord. Wij faciliteren de match en
            de betaling — jij en je buur maken de afspraak. Onze trust-stack
            zorgt dat je weet met wie je zaken doet.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground">
            <IconShield className="text-primary" size={16} />
            AVG-proof · Nederlandse verwerkers
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {layers.map((l, i) => (
            <div
              key={l.t}
              className="rounded-2xl border border-border bg-card p-5 shadow-soft"
            >
              <div className="font-serif text-sm text-primary">
                Laag {String(i + 1).padStart(2, "0")}
              </div>
              <div className="mt-1 font-semibold">{l.t}</div>
              <p className="mt-2 text-sm text-muted-foreground">{l.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Impact() {
  const stats = [
    { n: "0%", l: "commissie voor buren onderling" },
    { n: "100%", l: "van transacties blijft in jouw buurt" },
    { n: "500m", l: "gemiddelde afstand tot je match" },
  ];
  return (
    <section id="impact" className="bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-sm font-medium uppercase tracking-widest opacity-80">
            <IconSpark size={16} /> Waarom LocalLoop
          </div>
          <h2 className="mt-3 font-serif text-4xl text-balance md:text-5xl">
            Elke klus is een donatie aan de leefbaarheid van je dorp.
          </h2>
          <p className="mt-5 max-w-xl opacity-90">
            Naoberschap in een app-vorm. Middelen, geld en talent circuleren
            lokaal — niet naar een hoofdkantoor in Silicon Valley.
          </p>
        </div>
        <div className="mt-12 grid gap-8 border-t border-primary-foreground/20 pt-10 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.l}>
              <div className="font-serif text-5xl">{s.n}</div>
              <div className="mt-2 text-sm opacity-80">{s.l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Waitlist() {
  const [email, setEmail] = useState("");
  const [postcode, setPostcode] = useState("");
  const [role, setRole] = useState<"buur" | "klusser" | "bedrijf">("buur");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) {
      setError("Je moet de algemene voorwaarden accepteren om mee te doen.");
      return;
    }
    setStatus("loading");
    setError(null);
    const { error: err } = await supabase.from("waitlist").insert({
      email: email.trim().toLowerCase(),
      role,
      postcode: postcode.trim() || null,
      source: "landing",
      terms_accepted_at: new Date().toISOString(),
    });
    if (err) {
      if (err.code === "23505") {
        setStatus("done");
      } else {
        setStatus("error");
        setError("Er ging iets mis. Probeer het zo opnieuw.");
      }
      return;
    }
    setStatus("done");
  };


  return (
    <section id="waitlist" className="mx-auto max-w-3xl px-5 py-20 md:py-28">
      <div className="rounded-3xl border border-border bg-card p-8 shadow-lift md:p-12">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">
          Oprichters gezocht
        </p>
        <h2 className="mt-3 font-serif text-4xl text-balance md:text-5xl">
          Word één van de eerste 100 in jouw buurt.
        </h2>
        <p className="mt-4 text-muted-foreground">
          Krijg vroege toegang, help mee het platform vorm te geven en plaats
          gratis je eerste 3 klussen of verhuritems zodra we live gaan.
        </p>

        {status === "done" ? (
          <div className="mt-8 rounded-2xl bg-secondary p-6 text-secondary-foreground">
            <div className="flex items-center gap-2 font-serif text-2xl">
              <IconCheck className="text-primary" size={20} /> Welkom in de loop.
            </div>
            <p className="mt-2 text-sm">
              We houden je op de hoogte. Vertel gerust een buur.
            </p>
          </div>
        ) : (
          <form className="mt-8 space-y-4" onSubmit={submit}>
            <div className="flex flex-wrap gap-2">
              {(["buur", "klusser", "bedrijf"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-full border px-4 py-2 text-sm transition ${
                    role === r
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Ik ben een {r}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
              <input
                type="email"
                required
                placeholder="je@email.nl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-full border border-input bg-background px-5 py-3 text-sm outline-none ring-ring focus:ring-2"
              />
              <input
                type="text"
                inputMode="text"
                placeholder="Postcode"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                pattern="^[0-9]{4}\s?[A-Za-z]{2}$"
                title="Bijv. 2411 AB"
                className="rounded-full border border-input bg-background px-5 py-3 text-sm outline-none ring-ring focus:ring-2"
              />
            </div>
            <label className="flex items-start gap-3 rounded-2xl border border-border bg-background/60 p-4 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-primary"
                aria-describedby="terms-desc"
              />
              <span id="terms-desc">
                Ik ga akkoord met de{" "}
                <Link
                  to="/voorwaarden"
                  className="text-foreground underline underline-offset-4 hover:text-primary"
                >
                  algemene voorwaarden
                </Link>{" "}
                en begrijp dat LocalLoop een prikbord is en geen partij bij de
                afspraken tussen buren.
              </span>
            </label>
            <button
              type="submit"
              disabled={status === "loading" || !acceptedTerms}
              className="w-full rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              {status === "loading" ? "Bezig…" : "Meld me aan"}
            </button>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            <p className="text-xs text-muted-foreground">
              We gebruiken je e-mail alleen om je te informeren over de launch.
              Postcode helpt ons de eerste buurten te kiezen. Uitschrijven in
              één klik.
            </p>

          </form>
        )}
      </div>
    </section>
  );
}


function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="hidden md:inline">· Jouw buurt, in een loop.</span>
        </div>
        <div className="flex gap-6">
          <a href="#" className="hover:text-foreground">Privacy</a>
          <Link to="/voorwaarden" className="hover:text-foreground">Voorwaarden</Link>
          <Link to="/adverteren" className="hover:text-foreground">Adverteren</Link>
          <a href="mailto:hoi@localloop.nl" className="hover:text-foreground">

            hoi@localloop.nl
          </a>
        </div>
      </div>
    </footer>
  );
}
