import { createFileRoute, Link } from "@tanstack/react-router";
import { IconLoop } from "@/components/icons";
import { MobileNav } from "@/components/mobile-nav";

export const Route = createFileRoute("/voorwaarden")({
  component: Voorwaarden,
  head: () => ({
    meta: [
      { title: "Gebruiksvoorwaarden · LocalLoop" },
      {
        name: "description",
        content:
          "Gebruiksvoorwaarden van LocalLoop — het hyperlokale prikbord voor klusjes en verhuur tussen buren.",
      },
      { name: "robots", content: "index,follow" },
    ],
  }),
});

function Voorwaarden() {
  const updated = "12 juli 2026";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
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
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline"
            >
              ← Terug
            </Link>
            <MobileNav />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 md:py-16">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">
          Juridisch
        </p>
        <h1 className="mt-3 font-serif text-4xl text-balance md:text-5xl">
          Gebruiksvoorwaarden
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Laatst bijgewerkt: {updated}. Deze pagina wordt beheerd door
          LocalLoop. Door gebruik te maken van het platform gaat u akkoord met
          onderstaande voorwaarden.
        </p>

        {/* Inhoudsopgave */}
        <nav
          aria-label="Inhoudsopgave"
          className="mt-8 rounded-2xl border border-border bg-card p-6 text-sm"
        >
          <p className="font-serif text-base font-semibold">Inhoud</p>
          <ol className="mt-3 space-y-1 text-muted-foreground">
            <li>
              <a href="#hoofdstuk-1" className="hover:text-foreground">
                I. Algemene bepalingen
              </a>
            </li>
            <li>
              <a href="#hoofdstuk-2" className="hover:text-foreground">
                II. Regels voor het plaatsen van advertenties
              </a>
            </li>
            <li>
              <a href="#hoofdstuk-3" className="hover:text-foreground">
                III. Klusjes & diensten tussen buren
              </a>
            </li>
            <li>
              <a href="#hoofdstuk-4" className="hover:text-foreground">
                IV. Verhuur van spullen
              </a>
            </li>
            <li>
              <a href="#hoofdstuk-5" className="hover:text-foreground">
                V. Betalingen, escrow en fees
              </a>
            </li>
          </ol>
        </nav>

        <div className="mt-12 space-y-14 text-[15px] leading-relaxed">
          {/* HOOFDSTUK I */}
          <Chapter id="hoofdstuk-1" roman="I" title="Algemene bepalingen">
            <Article n="1" title="Welkom bij LocalLoop">
              <P>
                <B>1.1</B> Deze gebruiksvoorwaarden (de{" "}
                <B>&ldquo;Gebruiksvoorwaarden&rdquo;</B>) zijn van toepassing
                op ieder gebruik van de website en apps van LocalLoop (het{" "}
                <B>&ldquo;Platform&rdquo;</B>), op alle diensten die door
                LocalLoop worden aangeboden en op alle overeenkomsten die
                LocalLoop aangaat voor het gebruik van het Platform. Door
                gebruik te maken van het Platform gaat u akkoord met deze
                Gebruiksvoorwaarden.
              </P>
              <P>
                <B>1.2</B> Het Platform is een{" "}
                <B>elektronisch prikbord</B> waarop particulieren en lokale
                professionals (<B>&ldquo;Gebruikers&rdquo;</B>) zelfstandig
                advertenties plaatsen om klusjes uit te wisselen of spullen te
                verhuren binnen hun eigen buurt. Een Gebruiker die een
                advertentie plaatst wordt aangeduid als{" "}
                <B>&ldquo;Adverteerder&rdquo;</B>.
              </P>
              <P>
                <B>1.3</B> LocalLoop is{" "}
                <B>geen partij</B> bij de overeenkomst die tussen Gebruikers
                onderling tot stand komt. LocalLoop is geen werkgever,
                opdrachtgever, verhuurder, eigenaar, bewaarnemer of
                verzekeraar, en levert zelf geen klussen, diensten of spullen.
                Gebruikers lossen onderlinge geschillen zelf op.
              </P>
              <P>
                <B>1.4</B> LocalLoop staat niet in voor de kwaliteit,
                veiligheid of rechtmatigheid van via het Platform aangeboden
                klussen, diensten of spullen en geeft daarover geen enkele
                garantie.
              </P>
            </Article>

            <Article n="2" title="Aanvullende diensten van derden">
              <P>
                Voor betalingen, escrow en identiteitscontrole werkt LocalLoop
                met externe dienstverleners (o.a. Mollie / Online Payment
                Platform). Op deze diensten zijn de voorwaarden van de
                betreffende partij aanvullend van toepassing. Bij
                tegenstrijdigheid gaan de voorwaarden van de derde partij vóór
                op deze Gebruiksvoorwaarden voor zover het die dienst betreft.
              </P>
            </Article>

            <Article n="3" title="Verwerking van persoonsgegevens">
              <P>
                In de <A href="/privacy">Privacyverklaring</A> wordt uitgelegd
                hoe LocalLoop omgaat met uw persoonsgegevens en hoe uw privacy
                wordt beschermd wanneer u het Platform gebruikt.
              </P>
            </Article>

            <Article n="4" title="Minderjarigen en handelingsbekwaamheid">
              <P>
                Het Platform is bedoeld voor Gebruikers van 18 jaar en ouder.
                Minderjarigen mogen het Platform alleen gebruiken met
                toestemming van hun wettelijke vertegenwoordiger.
              </P>
            </Article>

            <Article n="5" title="Niet toegestaan gebruik van het Platform">
              <List>
                <li>
                  De inhoud van het Platform mag niet worden gekopieerd,
                  gescraped of geautomatiseerd worden verwerkt zonder
                  voorafgaande schriftelijke toestemming van LocalLoop.
                </li>
                <li>
                  Het is niet toegestaan om persoonsgegevens van andere
                  Gebruikers te verzamelen of hen ongevraagd te benaderen voor
                  commerciële doeleinden buiten het Platform om.
                </li>
                <li>
                  Het is niet toegestaan om advertenties namens of in opdracht
                  van derden te plaatsen, tenzij LocalLoop daarvoor
                  toestemming heeft gegeven.
                </li>
                <li>
                  Het is niet toegestaan een account aan te maken met een
                  tijdelijk of wegwerp e-mailadres of onder valse
                  identiteitsgegevens.
                </li>
                <li>
                  Het is niet toegestaan om buiten de escrow om contante of
                  digitale betalingen af te dwingen als voor die klus of huur
                  betaling via LocalLoop is aangeboden.
                </li>
              </List>
            </Article>

            <Article n="6" title="Verificatie en accountbeveiliging">
              <P>
                <B>6.1</B> LocalLoop mag (maar hoeft niet) Gebruikers
                verifiëren via onder meer SMS-verificatie en een iDEAL-check
                van € 0,01. Verificatie is een hulpmiddel; het geeft{" "}
                <B>geen garantie</B> voor betrouwbaarheid.
              </P>
              <P>
                <B>6.2</B> De Gebruiker is verantwoordelijk voor
                geheimhouding van zijn inloggegevens. Het is niet toegestaan
                om inloggegevens te delen of te gebruiken van derden.
              </P>
            </Article>

            <Article n="7" title="Inhoudsmoderatie">
              <P>
                Om het Platform veilig te houden combineert LocalLoop
                menselijke evaluatie met geautomatiseerde systemen om inhoud
                te identificeren die in strijd is met de wet of deze
                Gebruiksvoorwaarden. Complexe gevallen worden beoordeeld door
                een getraind team.
              </P>
            </Article>

            <Article n="8" title="Overtredingen en mogelijke maatregelen">
              <P>
                <B>8.1</B> Als een Gebruiker in strijd handelt met de wet of
                deze Gebruiksvoorwaarden, of het Platform op een onredelijke
                manier gebruikt, kan LocalLoop – zo nodig zonder voorafgaande
                waarschuwing – onder meer:
              </P>
              <List>
                <li>
                  de Gebruiker (al dan niet tijdelijk) uitsluiten of
                  functionaliteiten beperken;
                </li>
                <li>
                  advertenties verwijderen zonder restitutie van eventueel
                  betaalde bedragen;
                </li>
                <li>
                  verplichtingen jegens de Gebruiker opschorten en betalingen
                  via de betaaldienstverlener tijdelijk blokkeren.
                </li>
              </List>
              <P>
                <B>8.2</B> LocalLoop kan in dat kader persoonsgegevens
                verwerken en zo nodig binnen de grenzen van de wet doorgeven
                aan bevoegde autoriteiten.
              </P>
            </Article>

            <Article n="9" title="Geen garantie voor het Platform">
              <P>
                LocalLoop kan niet garanderen dat het Platform altijd
                foutloos, ononderbroken of veilig beschikbaar is. Alle
                informatie op het Platform is onder voorbehoud van type- of
                spelfouten.
              </P>
            </Article>

            <Article n="10" title="Beperking van aansprakelijkheid">
              <P>
                <B>10.1</B> Voor zover wettelijk toegestaan sluit LocalLoop
                aansprakelijkheid uit voor alle schade die een Gebruiker lijdt
                door:
              </P>
              <List>
                <li>het gebruik van het Platform of de diensten van LocalLoop;</li>
                <li>
                  het niet of niet veilig beschikbaar zijn van het Platform;
                </li>
                <li>onjuiste of onvolledige informatie op het Platform;</li>
                <li>
                  de uitvoering, kwaliteit, veiligheid of gebreken van via het
                  Platform tot stand gekomen klussen of verhuur;
                </li>
                <li>
                  schade, letsel, diefstal, verlies, vertraging of gebreken
                  aan spullen, personen of eigendommen tijdens of na een klus
                  of huur;
                </li>
                <li>
                  fiscale, sociale of arbeidsrechtelijke gevolgen tussen
                  Gebruikers onderling;
                </li>
                <li>
                  maatregelen die LocalLoop op grond van artikel 8 heeft
                  genomen.
                </li>
              </List>
              <P>
                <B>10.2</B> Indien LocalLoop desondanks aansprakelijk zou
                zijn, is haar aansprakelijkheid beperkt tot maximaal (a) het
                totale bedrag dat de Gebruiker in de 6 maanden voorafgaand aan
                de schadeveroorzakende gebeurtenis feitelijk aan LocalLoop
                heeft betaald, of (b) € 250,-, afhankelijk van welk bedrag
                hoger is. Aansprakelijkheid voor indirecte schade, gevolgschade,
                gederfde winst of immateriële schade is uitgesloten.
              </P>
              <P>
                <B>10.3</B> De Gebruiker <B>vrijwaart</B> LocalLoop voor alle
                aanspraken van derden die voortvloeien uit zijn gebruik van
                het Platform of uit een overeenkomst die tussen hem en een
                andere Gebruiker tot stand is gekomen.
              </P>
            </Article>

            <Article n="11" title="Ervaringen en reviews">
              <P>
                Gebruikers kunnen elkaar na afloop van een klus of huur
                beoordelen. Beoordelingen moeten naar waarheid worden
                opgesteld en op de betreffende Gebruiker en overeenkomst
                betrekking hebben. LocalLoop kan reviews die evident
                onrechtmatig zijn verwijderen, maar heeft geen redactionele
                verantwoordelijkheid voor de inhoud.
              </P>
            </Article>

            <Article n="12" title="Klachtenregeling">
              <P>
                <B>12.1</B> Klachten over LocalLoop kunt u indienen via{" "}
                <A href="mailto:hoi@localloop.nl">hoi@localloop.nl</A>.
                Beschrijf de klacht volledig en duidelijk.
              </P>
              <P>
                <B>12.2</B> LocalLoop streeft ernaar binnen 14 dagen op de
                klacht te reageren. Consumenten kunnen een geschil ook
                voorleggen aan de bevoegde rechter of via het Europees{" "}
                <A href="https://ec.europa.eu/consumers/odr">ODR-platform</A>.
              </P>
            </Article>

            <Article n="13" title="Wijzigingen">
              <P>
                LocalLoop kan het Platform en deze Gebruiksvoorwaarden van
                tijd tot tijd wijzigen. Wezenlijke wijzigingen worden vooraf
                aangekondigd. Wijzigingen worden van kracht binnen een
                redelijke termijn na aankondiging, of zodra de Gebruiker het
                Platform opnieuw gebruikt.
              </P>
            </Article>

            <Article n="14" title="Toepasselijk recht en bevoegde rechter">
              <P>
                Op deze Gebruiksvoorwaarden is <B>Nederlands recht</B> van
                toepassing. Geschillen worden voorgelegd aan de bevoegde
                rechter in Nederland. Een consument-Gebruiker heeft
                daarnaast het recht het geschil voor te leggen aan de rechter
                van zijn woonplaats.
              </P>
            </Article>
          </Chapter>

          {/* HOOFDSTUK II */}
          <Chapter
            id="hoofdstuk-2"
            roman="II"
            title="Regels voor het plaatsen van advertenties"
          >
            <Article n="1" title="Algemene regels">
              <List>
                <li>
                  Elke advertentie beschrijft <B>één</B> concrete klus of
                  één concreet te verhuren object (of één groep identieke
                  objecten).
                </li>
                <li>
                  Titel en tekst zijn in het Nederlands (of Engels) en
                  beschrijven de klus of het object juist, helder en niet
                  misleidend.
                </li>
                <li>
                  Iedere advertentie wordt in de best passende categorie en op
                  de juiste postcode geplaatst.
                </li>
                <li>
                  Het is niet toegestaan om identieke advertenties gelijktijdig
                  of vanaf meerdere accounts te plaatsen.
                </li>
                <li>
                  Contactgegevens van derden mogen niet zonder hun toestemming
                  in advertenties worden opgenomen.
                </li>
              </List>
            </Article>

            <Article n="2" title="Verboden inhoud">
              <List>
                <li>
                  Discriminerende, pornografische, beledigende, bedreigende,
                  haatzaaiende of opruiende inhoud;
                </li>
                <li>
                  Politieke boodschappen of persoonsgegevens van derden;
                </li>
                <li>
                  Advertenties met als enige doel het promoten van een bedrijf
                  buiten de daarvoor bedoelde zakelijke categorie;
                </li>
                <li>
                  Foto&rsquo;s die geen betrekking hebben op de aangeboden
                  klus of het aangeboden object;
                </li>
                <li>
                  Verwijzingen of links die enkel dienen om kliks of
                  advertentie-inkomsten te genereren.
                </li>
              </List>
            </Article>

            <Article n="3" title="Illegale of onrechtmatige klussen en spullen">
              <P>
                Het is niet toegestaan klussen, diensten of spullen aan te
                bieden die illegaal of onrechtmatig zijn, of waarvoor een
                vergunning ontbreekt (bijv. bepaalde installatie- of
                zorgwerkzaamheden). Adverteerder en Gebruiker moeten zelf de
                geldende wet- en regelgeving kennen; bij twijfel wordt
                aangeraden nadere inlichtingen in te winnen bij de bevoegde
                toezichthouder.
              </P>
            </Article>

            <Article n="4" title="Geen inbreuk op rechten van derden">
              <P>
                Het is niet toegestaan om in een advertentie foto&rsquo;s,
                merken, modellen of andere content op te nemen waarvoor de
                Adverteerder niet de rechten heeft of geen toestemming heeft
                verkregen. Rechthebbenden kunnen een inbreuk melden via{" "}
                <A href="mailto:hoi@localloop.nl">hoi@localloop.nl</A>.
              </P>
            </Article>

            <Article n="5" title="Totstandkoming advertentieovereenkomst">
              <P>
                Nadat de Adverteerder is ingelogd en zijn advertentie via de
                knop &lsquo;Plaats advertentie&rsquo; heeft geplaatst, komt de
                advertentieovereenkomst tussen Adverteerder en LocalLoop tot
                stand. Bij betaalde functies komt de overeenkomst tot stand
                zodra de betaalprocedure succesvol is doorlopen.
              </P>
            </Article>

            <Article n="6" title="Looptijd">
              <P>
                Advertenties blijven maximaal 60 dagen actief, tenzij ze eerder
                door de Adverteerder worden verwijderd of door LocalLoop op
                grond van artikel I.8 worden verwijderd. Wanneer de klus of
                verhuur tot stand is gekomen, wordt de advertentie door de
                Adverteerder verwijderd.
              </P>
            </Article>

            <Article n="7" title="Biedingen en reacties zijn niet bindend">
              <P>
                Reacties, biedingen en interesse-uitingen op een advertentie
                zijn niet bindend, tenzij partijen expliciet via het Platform
                een boeking met betaling via escrow bevestigen (zie
                Hoofdstuk V).
              </P>
            </Article>
          </Chapter>

          {/* HOOFDSTUK III */}
          <Chapter
            id="hoofdstuk-3"
            roman="III"
            title="Klusjes & diensten tussen buren"
          >
            <Article n="1" title="Aard van de overeenkomst">
              <P>
                Klussen die via het Platform worden uitgewisseld zijn korte,
                incidentele diensten tussen buren op basis van wederzijdse
                afspraak. LocalLoop is <B>geen</B> werkgever, opdrachtgever of
                uitzendbureau. Er ontstaat <B>geen arbeidsovereenkomst</B>{" "}
                tussen LocalLoop en de uitvoerder, noch tussen Gebruikers
                onderling, tenzij Gebruikers zelf uitdrukkelijk anders
                overeenkomen.
              </P>
            </Article>

            <Article n="2" title="Eigen verantwoordelijkheid">
              <List>
                <li>
                  De uitvoerder is zelf verantwoordelijk voor de veilige en
                  vakbekwame uitvoering van de klus, voor de eventueel
                  vereiste vergunningen, keuringen en verzekeringen, en voor
                  fiscale aangifte van eventuele vergoedingen.
                </li>
                <li>
                  De opdrachtgever is zelf verantwoordelijk voor een veilige
                  werkomgeving en juiste omschrijving van de klus.
                </li>
                <li>
                  Beide partijen zijn zelf verantwoordelijk voor het beoordelen
                  van elkaars geschiktheid vóór aanvang van de klus.
                </li>
              </List>
            </Article>

            <Article n="3" title="Verboden klussen">
              <P>
                Klussen waarvoor wettelijk een vergunning, diploma of
                inschrijving verplicht is (zoals bepaalde installatie-,
                elektro-, gas-, zorg- of vervoerswerkzaamheden) mogen alleen
                worden aangeboden door Gebruikers die daaraan voldoen.
                LocalLoop controleert dit niet.
              </P>
            </Article>
          </Chapter>

          {/* HOOFDSTUK IV */}
          <Chapter id="hoofdstuk-4" roman="IV" title="Verhuur van spullen">
            <Article n="1" title="Overeenkomst tussen verhuurder en huurder">
              <P>
                Verhuur komt uitsluitend tot stand tussen de verhurende en de
                hurende Gebruiker. LocalLoop faciliteert alleen het contact en
                (optioneel) de betaling. LocalLoop is <B>geen eigenaar,
                verhuurder, bewaarnemer of verzekeraar</B> van de spullen.
              </P>
            </Article>

            <Article n="2" title="Staat, borg en teruggave">
              <List>
                <li>
                  De verhuurder beschrijft de staat van het object naar
                  waarheid, inclusief gebreken en gebruiksinstructies.
                </li>
                <li>
                  Partijen leggen bij afgifte en teruggave zelf de staat vast,
                  bij voorkeur met foto&rsquo;s.
                </li>
                <li>
                  Een eventuele borg wordt via het Platform of daarbuiten
                  tussen partijen zelf afgesproken. LocalLoop is geen partij
                  bij deze afspraak.
                </li>
              </List>
            </Article>

            <Article n="3" title="Schade, verlies en verzekering">
              <P>
                Schade, verlies of diefstal tijdens de huurperiode komt voor
                rekening van de huurder, tenzij partijen anders overeenkomen.
                LocalLoop biedt <B>geen verzekering</B> aan; partijen moeten
                zelf beoordelen of aanvullende dekking (bijv.
                inboedelverzekering) nodig is.
              </P>
            </Article>

            <Article n="4" title="Verboden objecten">
              <P>
                Het is niet toegestaan om vuurwapens, munitie, illegale
                stoffen, dieren, motorvoertuigen zonder geldige verzekering,
                of andere wettelijk niet vrij verhandelbare zaken via het
                Platform te verhuren.
              </P>
            </Article>
          </Chapter>

          {/* HOOFDSTUK V */}
          <Chapter
            id="hoofdstuk-5"
            roman="V"
            title="Betalingen, escrow en fees"
          >
            <Article n="1" title="Externe betaaldienstverlener">
              <P>
                Betalingen tussen Gebruikers verlopen via een externe
                betaaldienstverlener (bijv. Mollie / Online Payment Platform).
                LocalLoop houdt zelf geen gelden aan en is geen bank of
                betaalinstelling. Op deze betalingen zijn de voorwaarden van
                de betaaldienstverlener aanvullend van toepassing.
              </P>
            </Article>

            <Article n="2" title="Escrow">
              <P>
                Bij boekingen met escrow houdt de betaaldienstverlener het
                bedrag vast tot de klus of huur is afgerond en de
                opdrachtgever/huurder heeft bevestigd. Bij een geschil
                bemiddelt de betaaldienstverlener volgens de daarvoor
                geldende procedure; LocalLoop is geen arbiter.
              </P>
            </Article>

            <Article n="3" title="Fees en prijzen">
              <List>
                <li>
                  Voor particulieren onderling is deelname aan LocalLoop{" "}
                  <B>gratis</B>.
                </li>
                <li>
                  LocalLoop kan servicekosten in rekening brengen voor
                  bijvoorbeeld noodklus-bemiddeling of zakelijke functies.
                  Kosten worden altijd vooraf en transparant getoond.
                </li>
                <li>
                  Prijzen zijn inclusief btw voor consumenten en exclusief btw
                  voor zakelijke Gebruikers, tenzij anders vermeld.
                </li>
              </List>
            </Article>

            <Article n="4" title="Herroepingsrecht">
              <P>
                Consument-Gebruikers hebben, waar wettelijk van toepassing,
                een herroepingsrecht van 14 dagen op door LocalLoop geleverde
                (digitale) diensten. Het herroepingsrecht vervalt zodra de
                dienst met uitdrukkelijke instemming van de consument binnen
                de herroepingstermijn volledig is uitgevoerd (bijvoorbeeld
                een direct geplaatste noodklus-advertentie).
              </P>
            </Article>
          </Chapter>
        </div>

        <div className="mt-14 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Vragen over deze voorwaarden? Mail{" "}
          <a
            href="mailto:hoi@localloop.nl"
            className="text-foreground underline underline-offset-4"
          >
            hoi@localloop.nl
          </a>
          .
        </div>
      </main>
    </div>
  );
}

function Chapter({
  id,
  roman,
  title,
  children,
}: {
  id: string;
  roman: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="border-b border-border pb-3">
        <div className="font-serif text-sm uppercase tracking-widest text-primary">
          Hoofdstuk {roman}
        </div>
        <h2 className="mt-1 font-serif text-3xl">{title}</h2>
      </div>
      <div className="mt-8 space-y-10">{children}</div>
    </section>
  );
}

function Article({
  n,
  title,
  children,
}: {
  n: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article>
      <h3 className="font-serif text-xl">
        <span className="text-primary">{n}.</span> {title}
      </h3>
      <div className="mt-3 space-y-3 text-muted-foreground">{children}</div>
    </article>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p>{children}</p>;
}

function B({ children }: { children: React.ReactNode }) {
  return <strong className="text-foreground">{children}</strong>;
}

function List({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-2 pl-6">{children}</ul>;
}

function A({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="text-foreground underline underline-offset-4 hover:text-primary"
    >
      {children}
    </a>
  );
}
