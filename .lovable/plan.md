# Escrow voor verhuur

Doel: veilig huren via LocalLoop. Huurder betaalt vooraf huursom + borg. Platform houdt geld vast. Na retour: borg terug naar huurder, huursom naar verhuurder (payout gaat in MVP handmatig/SEPA later — funds staan op platform-account).

## Scope MVP

Alleen voor `type = 'rental'`-advertenties. Klussen blijven gratis. Geen Stripe Connect (niet beschikbaar via built-in), dus payouts naar verhuurders regelen we in fase 2. Fase 1 = geld veilig innen + borg-refund automatisch.

## Flow

```text
Huurder                 Platform                 Verhuurder
   |  1. Reserveer + betaal (huursom+borg)         |
   | -----------------------------> [Stripe hold]  |
   |                        2. Verhuurder bevestigt|
   |                           <-------------------|
   |  3. Bij ophaal: beide klikken "opgehaald"     |
   |         (pin-code deelt huurder aan verhuurder)|
   |  4. Bij retour: beide klikken "teruggebracht" |
   |                        5. Auto-refund borg    |
   |         <-----------------------              |
   |                        6. Huursom -> uitbetaling
   |                           (batch, later)      |
```

Bij dispuut: platform bevriest release, review binnen 48u.

## Data-model (nieuwe tabel `rental_bookings`)

Velden:
- `listing_id`, `renter_id`, `owner_id`
- `start_date`, `end_date`, `days`
- `rental_cents`, `deposit_cents`, `service_fee_cents`, `total_cents`
- `status`: `pending_payment` → `reserved` → `picked_up` → `returned` → `completed` / `cancelled` / `disputed`
- `stripe_session_id`, `stripe_payment_intent_id`, `stripe_charge_id`
- `deposit_refund_id`, `deposit_refunded_at`
- `owner_confirmed_pickup_at`, `renter_confirmed_pickup_at`
- `owner_confirmed_return_at`, `renter_confirmed_return_at`
- `pickup_code` (6-cijferig, huurder-only zichtbaar)
- `payout_status`: `pending` / `paid_out` / `held`
- `dispute_reason`, `disputed_at`

RLS: alleen `renter_id` en `owner_id` zien/wijzigen eigen rijen. Statustransities via server functions (nooit rauw uit client).

## Betaling

Stripe Embedded Checkout (mode `payment`), één session met twee line-items:
- Huur (`price_data` per booking, want variabel: dagen × dagprijs + servicefee 5%)
- Borg (`price_data`, refundable)

Metadata: `booking_id`, `deposit_cents`. Na Checkout webhook (`checkout.session.completed`) → status `reserved`, PaymentIntent/Charge opslaan.

Borg-refund: `stripe.refunds.create({ charge, amount: deposit_cents })` triggered door server function `releaseDeposit` zodra beide partijen retour bevestigd hebben.

Payout huursom: fase 2 (handmatige SEPA batch of Stripe Connect). Nu tonen we verhuurder "€X klaar voor uitbetaling".

## Server functions (nieuwe `src/lib/rental.functions.ts`)

- `createBooking({ listing_id, start_date, end_date })` — auth, valideert beschikbaarheid, maakt row `pending_payment`, opent Checkout Session, returnt `clientSecret`.
- `confirmPickup({ booking_id, code? })` — huurder ("ja"), verhuurder ("code klopt").
- `confirmReturn({ booking_id })` — beide zijden.
- `releaseDeposit({ booking_id })` — trigger na dubbele retour-bevestiging: refundt borg.
- `cancelBooking({ booking_id, reason })` — vóór ophaal: volledige refund.
- `openDispute({ booking_id, reason })` — bevriest release, notificeert admin.

Publieke webhook `/api/public/payments/webhook.ts` uitbreiden om `checkout.session.completed` met booking-metadata te matchen (naast bestaande boost-flow).

## UI

- **Advertentiedetail (rental)**: datepicker + prijsblok (huursom, borg, servicefee, totaal). Knop "Reserveer nu" opent embedded checkout.
- **`/mijn/verhuur`** (nieuwe tab in dashboard): bookings als huurder én verhuurder, status-chips, actieknoppen (bevestig ophaal, bevestig retour, meld probleem).
- **Pin-code**: huurder ziet 6-cijferig code na `reserved`; verhuurder voert in bij "bevestig ophaal".
- **Emailtjes / notificaties**: bestaande `notifications`-tabel hergebruiken bij elke statuswijziging.

## Voorwaarden-update

Kort blok toevoegen in `voorwaarden.tsx`: LocalLoop houdt geld tijdelijk in bewaring als betalingsdienst-facilitator (Stripe), geen partij bij de huurovereenkomst. Borg-terugbetaling en disputen: policy-link.

## Fees

- Servicefee: **5%** van huursom (min €0,50) → dekt Stripe-kosten (~2%) + platform.
- Boost-fee (€2,50 noodklus) blijft ongewijzigd.

## Wat we NIET doen deze iteratie

- Geen Stripe Connect / geen automatische uitbetaling verhuurder (fase 2 met SEPA batch of BYO Connect).
- Geen ID-verificatie op verhuurder (fase 3 met iDEAL €0,01-check).
- Geen automatische ophaal-QR (pin-code is genoeg voor MVP).
- Geen schade-claim workflow > alleen "meld probleem" dat borg-release bevriest.

## Volgorde van bouwen

1. Migratie: `rental_bookings` + RLS + trigger updated_at.
2. Server functions + webhook-uitbreiding.
3. UI reserveerblok op advertentiedetail.
4. Dashboard `/mijn/verhuur` met bevestigingsflow.
5. Update voorwaarden + notificaties.

Ga akkoord dan bouw ik het in deze volgorde.
