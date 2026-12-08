# jobby-web-v2

Nuovo frontend web di JOBBY, dentro il monorepo `Jobby_Emergent` (insieme a
`backend/` e `frontend/`, l'app Expo). Sostituisce nel tempo il vecchio repo
separato `jobby-web`, che resta attivo solo come ponte finché questo non copre
le stesse funzionalità e i dati storici reali non sono stati migrati su
Supabase (vedi `JOBBY_piano_migrazione_emergent_claude.md` e
`JOBBY_jobbyweb_backend_mapping.md` nel progetto Claude).

## Decisioni di architettura

- **Un solo database**: Supabase Postgres, lo stesso progetto di
  `backend/`/`frontend/` (`axiemfglsjknecvwtypm`). Nessun dato duplicato.
- **Nessuna query Supabase diretta per dati applicativi.** A differenza del
  vecchio `jobby-web` (25 pagine leggevano/scrivevano Supabase dal browser,
  bypassando ogni backend), qui l'unico uso di Supabase lato client è
  l'autenticazione (`lib/supabase.ts`). Tutto il resto passa dal backend
  FastAPI condiviso (`lib/api.ts`), lo stesso già usato da app mobile e
  `jobby-admin`.
- **Un solo backend**: `https://jobby-backend-a2s1.onrender.com` (Render,
  repo `backend/` di questo stesso monorepo). Nessuna chiamata al vecchio
  backend Netlify Functions (`jobby-platform-app.netlify.app`) — quel
  "terzo sistema" non esiste in questo frontend.

## Stato — un pilota, non un redesign completo

Costruito un blocco alla volta, su indicazione esplicita (stesso pattern già
in uso per `jobby-admin`). Questo primo giro collega **solo l'area Cliente →
Pulizie**, end-to-end:

- autenticazione (Supabase Auth, signup client-side + `POST /onboarding/complete`)
- `GET /auth/me`
- `GET /pulizie/config` (opzioni del form)
- `POST /pulizie/estimate` (stima prezzo live mentre si compila il form)
- `POST /pulizie/richieste` (creazione)
- `GET /pulizie/richieste` (lista) e `GET /pulizie/richieste/{id}` (dettaglio)
- `POST /pulizie/richieste/{id}/cancel`

**Ciclo di vita completo Pulizie (Blocco 10c)** — cliente e fornitore:

- Fornitore: `/provider/pulizie/lavori` (lista da `GET /provider/jobs`,
  filtrata su Pulizie assegnate a lui) e `/provider/pulizie/[id]`:
  `POST /pulizie/richieste/{id}/start` → `POST .../complete` (arma la
  conferma, NON rilascia il pagamento) → conferma con fotocamera
  (`POST /delivery/confirm`, QR letto con `jsqr`) o codice a 6 cifre
  (`POST /delivery/confirm-code`) → risposta alla recensione
  (`POST .../review/reply`).
- Cliente: `/client/pulizie/[id]` mostra QR + codice
  (`GET /delivery/ref/{id}`, QR generato con `qrcode`) con polling su
  `GET /delivery/status/{id}`, poi la recensione
  (`POST .../review`) e la risposta del fornitore.
- Il QR usa lo stesso formato dell'app mobile (`JOBBY:<token>`): un QR
  mostrato sul sito si scansiona dall'app e viceversa.
- Componenti: `components/DeliveryQR.tsx` (cliente),
  `components/DeliveryConfirm.tsx` (fornitore), `components/Stars.tsx`;
  tipi/etichette/errori in `lib/pulizie.ts`.
- Fuori scope: valutazione del cliente da parte del fornitore
  (`rate-client`, Spec 4), no-show e cancellazione lato fornitore.

**Artigiani (Blocco 11)** — porting completo di `backend/routers/artigiani.py`,
contratto in `lib/artigiani.ts` (nessun QR: fase 2 preventivo + extra, hold
in più fasi liberati tutti al complete):

- Cliente: `/client/artigiani` (lista), `/new` (mestiere → diagnosi con
  parametri o intervento a prezzo fisso → quando → indirizzo geocodificato →
  binario solo per mestieri `libretto` → stima live con `POST /estimate`),
  `/[id]` (proposte → conferma, preventivo accetta/rifiuta, extra
  approva/rifiuta, completa, recensione, garanzia entro `garanzia_giorni`).
- Fornitore: `/provider/artigiani/listino` (un listino per mestiere +
  upload abilitazione/F-Gas come data URL), `/incoming` (proponiti al prezzo
  del listino o rifiuta), `/lavori` (da `GET /provider/jobs`), `/[id]`
  (esito sopralluogo o preventivo a voci, extra, completa).
- Indirizzo: componente condiviso `components/AddressField.tsx` (estratto
  dal form Pulizie, stesso proxy `/api/geocode`), usato da entrambe le
  verticali.

**Pagamenti binario impresa (condivisi da tutte le verticali)**:

- Cliente `/client/pagamenti`: `POST /pay/setup-card` → Stripe Checkout
  (setup) → ritorno su `/portafoglio` (percorso fissato dal backend) →
  `GET /pay/setup-card/status/{session_id}`.
- Fornitore `/provider/pagamenti`: `POST /connect/onboarding-link` →
  onboarding Stripe → ritorno su `/payments-settings` → `GET /connect/status`.
- Le pagine di dettaglio mostrano l'invito a salvare la carta / attivare
  Stripe solo quando serve (binario impresa).

**Babysitting (Blocco 13)** — porting di `backend/routers/babysitting.py`,
contratto in `lib/babysitting.ts` (binari `persona_lf` / `piva`, NON "impresa"):

- Cliente: `/client/babysitting/bambini` (schede bambino, consenso
  obbligatorio), `/client/babysitting` (lista), `/new` (bambini → orari →
  serale/festivo → ricorrenza → aiuto compiti → indirizzo → binario con stima
  di ENTRAMBI i binari in una chiamata), `/[id]` (proposte → conferma,
  incontro video/di persona, codice inizio e fine a 4 cifre, aggiungi bambino,
  SOS, recensione, annulla con rimborso a scaglioni).
- Fornitore: `/provider/babysitting/profilo` (profilo esteso + upload
  casellario), `/listino`, `/incoming`, `/lavori` (da `GET /provider/jobs`),
  `/[id]` (proponi/rifiuta, genera codici, accetta/rifiuta bambino in più, SOS).
- Componenti: `components/babysitting/BsSummary.tsx` (mostra `bambini_full`
  solo se il backend lo manda, altrimenti `bambini_generic`),
  `components/babysitting/EmergencyButton.tsx`.
- Matching (RPC `babysitting_compatible_providers`): solo fornitori con
  `users.status = 'active'` (i nuovi fornitori `pending` non ricevono
  richieste) e, per `persona_lf`, con `documents.babysitting_lf_inps_registered`
  — chiave che nessun endpoint scrive oggi (vedi nota nel commit).

**Verifica documenti fornitore (08/12/2026)** — `/diventa-fornitore/documenti`,
equivalente dell'onboarding KYC dell'app (`frontend/app/provider-onboarding.tsx`):
profilo fiscale (`POST /onboarding/provider/profile`: tipo impresa/piva/persona_lf,
data di nascita ≥ 18, P.IVA/CF, indirizzo, IBAN) → documenti
(`POST /onboarding/provider/document`; casellario con `POST /babysitting/casellario`)
→ solo Libretto Famiglia: delega firmata (`POST /onboarding/lf/delega`,
`components/SignaturePad.tsx`) → invio (`POST /email/send-otp`, che come nell'app
marca l'email verificata, poi `POST /onboarding/provider/submit`). Le foto sono
ridimensionate lato client (`lib/uploads.ts`). Dopo l'invio il fornitore è nella
coda "Provider in approvazione" di jobby-admin. Disponibilità settimanale e
schermata commissioni dell'app non sono portate: il matching non le usa.

**Registrazione fornitore e cambio ruolo (Blocco 12)** — nessuna modifica backend:

- `/register`: scelta ruolo Cliente / Fornitore / Entrambi (telefono
  obbligatorio per i fornitori), salvata in `user_metadata.onboarding` e
  applicata al primo login con `POST /onboarding/complete`
  (`lib/onboarding.ts`). Chi si iscrive come fornitore viene mandato a
  `/diventa-fornitore?nuovo=1`.
- `/diventa-fornitore`: per un cliente aggiunge il profilo fornitore
  (`POST /onboarding/complete` con `role: "both"`, il profilo cliente resta),
  poi salva servizi (`skills`, da `GET /categories/home`) e raggio operativo
  con `PATCH /profile`. Il raggio NON passa da `/onboarding/complete`: con
  `both` sovrascriverebbe anche il raggio di ricerca del cliente. Per chi è
  già fornitore la stessa pagina modifica servizi/raggio/contatti; le
  categorie di prossimità già salvate si conservano.
- Link: "Diventa fornitore" (header + dashboard cliente, solo `role: client`),
  "Diventa anche cliente" (header fornitore, solo `role: provider`),
  "Profilo fornitore" e avviso "completa il profilo" se non ci sono servizi
  (dashboard fornitore).
- Stato `pending`: il primo passaggio a fornitore mette `users.status =
  'pending'` (coda jobby-admin), ma oggi nessun endpoint lo fa rispettare —
  il nuovo fornitore lavora subito. Da decidere prima degli utenti reali.

**Non ancora fatto, prossimi blocchi**: Driver, le 5 categorie generiche
(`generic_requests.py`), l'area Business/Prossimità,
pagamenti/portafoglio reali (nel vecchio `jobby-web` erano solo vetrina, qui
non ancora costruiti), e la UI di scelta ruolo/registrazione provider.

## Sviluppo locale

```bash
cd web
cp .env.example .env.local   # e compila NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```
