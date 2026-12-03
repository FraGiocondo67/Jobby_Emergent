# web/ — sito web JOBBY (ex repository `jobby-web`)

Sito Next.js 14 (App Router) + Supabase + Tailwind + Leaflet. Dal **Blocco 10a**
vive dentro il monorepo `Jobby_Emergent`, accanto a `backend/` (FastAPI su Render),
`frontend/` (app Expo) e `admin-web/`. Importato dallo stato di
`FraGiocondo67/jobby-web` al commit `6d074b9` (Blocco 7c); da qui in poi si
sviluppa solo in questa cartella.

## Avvio in locale (qualsiasi computer)

```bash
git clone https://github.com/FraGiocondo67/Jobby_Emergent.git
cd Jobby_Emergent/web
cp .env.local.example .env.local   # poi inserire SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev                        # http://localhost:3000
```

## Variabili d'ambiente

| Variabile | Dove | Note |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `netlify.toml` / `.env.local` | pubbliche |
| `SUPABASE_SERVICE_ROLE_KEY` | **solo** pannello Netlify / `.env.local` | segreta, mai nel repo |
| `BACKEND_URL`, `NEXT_PUBLIC_BACKEND_URL` | pannello Netlify / `.env.local` | backend FastAPI su Render |

## Deploy su Netlify

Site configuration → Build & deploy → **Base directory = `web`**. Netlify legge
`web/netlify.toml` e builda solo questa cartella.
