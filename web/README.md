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

**Non ancora fatto, prossimi blocchi**: le altre 3 verticali dedicate
(Artigiani, Babysitting, Driver), le 5 categorie generiche
(`generic_requests.py`), l'area Fornitore, l'area Business/Prossimità,
pagamenti/portafoglio reali (nel vecchio `jobby-web` erano solo vetrina, qui
non ancora costruiti), e la UI di scelta ruolo/registrazione provider.

## Sviluppo locale

```bash
cd web
cp .env.example .env.local   # e compila NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```
