/**
 * Proxy di geocoding verso Nominatim (OpenStreetMap).
 *
 * Perché un proxy e non una fetch diretta dal browser:
 *  - la usage policy di Nominatim chiede uno User-Agent identificativo, che il
 *    browser non permette di impostare;
 *  - centralizza provider e limiti: per passare a Google Geocoding basta
 *    sostituire le due funzioni qui sotto, il client non cambia.
 *
 * GET /api/geocode?q=<indirizzo>          → geocoding diretto (solo Italia)
 * GET /api/geocode?lat=<lat>&lng=<lng>    → reverse geocoding ("usa la mia posizione")
 *
 * Risposta 200: { lat, lng, label }  ·  404: indirizzo non trovato  ·  4xx/5xx: { error }
 */
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const NOMINATIM = 'https://nominatim.openstreetmap.org'
const USER_AGENT = 'jobby-web/1.0 (geocoding indirizzi richieste)'

export interface GeocodeResult {
  lat: number
  lng: number
  label: string
}

interface NominatimPlace {
  lat: string
  lon: string
  display_name: string
}

async function nominatim(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(path, NOMINATIM)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('accept-language', 'it')
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    // Stesso indirizzo → stesso risultato: cache lato server per ridurre le chiamate (rate limit 1 req/s).
    next: { revalidate: 60 * 60 * 24 },
  })
  if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`)
  return res.json()
}

function toResult(p: NominatimPlace): GeocodeResult {
  return { lat: parseFloat(p.lat), lng: parseFloat(p.lon), label: p.display_name }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const q = sp.get('q')?.trim()
  const lat = sp.get('lat')
  const lng = sp.get('lng')

  try {
    if (q) {
      if (q.length < 5 || q.length > 300) {
        return NextResponse.json({ error: 'Indirizzo non valido' }, { status: 400 })
      }
      const search = (query: string) =>
        nominatim('/search', { q: query, countrycodes: 'it', limit: '1' }) as Promise<NominatimPlace[]>
      let data = await search(q)
      // Nominatim non trova strade il cui nome in OSM non inizia con "Via" se il cliente lo
      // aggiunge (es. "Via Riviera XVIII Giugno, Meolo"): riprova senza il prefisso.
      const senzaVia = q.replace(/^via\s+/i, '')
      if ((!Array.isArray(data) || data.length === 0) && senzaVia !== q) {
        await new Promise((r) => setTimeout(r, 1000)) // rate limit Nominatim: 1 req/s
        data = await search(senzaVia)
      }
      if (!Array.isArray(data) || data.length === 0) {
        return NextResponse.json({ error: 'Indirizzo non trovato' }, { status: 404 })
      }
      return NextResponse.json(toResult(data[0]))
    }

    if (lat && lng) {
      const la = Number(lat)
      const lo = Number(lng)
      if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) {
        return NextResponse.json({ error: 'Coordinate non valide' }, { status: 400 })
      }
      const data = (await nominatim('/reverse', { lat: String(la), lon: String(lo), zoom: '18' })) as
        | (NominatimPlace & { error?: string })
        | null
      if (!data || data.error) {
        return NextResponse.json({ error: 'Nessun indirizzo per questa posizione' }, { status: 404 })
      }
      // In reverse si tengono le coordinate del dispositivo (più precise), non quelle dell'edificio.
      return NextResponse.json({ lat: la, lng: lo, label: data.display_name } satisfies GeocodeResult)
    }

    return NextResponse.json({ error: 'Parametro q oppure lat/lng obbligatorio' }, { status: 400 })
  } catch {
    return NextResponse.json({ error: 'Servizio di geocoding non disponibile, riprova tra poco' }, { status: 502 })
  }
}
