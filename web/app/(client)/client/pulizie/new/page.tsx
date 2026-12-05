'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'

interface Option {
  id: string
  it: string
  en: string
}
interface ExtraItem extends Option {
  price: number
}
interface PulizieConfig {
  home_types: Option[]
  mq_bands: Option[]
  tipi_pulizia: Option[]
  extra_items: ExtraItem[]
  ricorrenze: Option[]
  flessibilita: Option[]
  binari: (Option & { desc_it?: string })[]
  ore_table: Record<string, Record<string, number>>
}

/**
 * Coordinate confermate per l'indirizzo. `forAddress` è il testo del campo
 * indirizzo al momento della conferma: se il cliente lo modifica, le coordinate
 * non valgono più e vanno riconfermate (niente più fallback silenzioso).
 */
interface Geo {
  lat: number
  lng: number
  label: string
  forAddress: string
  source: 'address' | 'device'
}

function mapEmbedUrl(lat: number, lng: number) {
  const d = 0.004
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`
}

async function geocode(params: Record<string, string>): Promise<{ lat: number; lng: number; label: string }> {
  const res = await fetch(`/api/geocode?${new URLSearchParams(params)}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'Geocoding non riuscito')
  return data
}

export default function NuovaRichiestaPulizie() {
  const router = useRouter()
  const [config, setConfig] = useState<PulizieConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [homeType, setHomeType] = useState('appartamento')
  const [mqBand, setMqBand] = useState('80_120')
  const [tipoPulizia, setTipoPulizia] = useState('ordinaria')
  const [extra, setExtra] = useState<string[]>([])
  const [durataOre, setDurataOre] = useState(3)
  const [binario, setBinario] = useState('impresa')
  const [ricorrenza, setRicorrenza] = useState('una_tantum')
  const [flessibilita, setFlessibilita] = useState('fascia')
  const [indirizzo, setIndirizzo] = useState('')
  const [dataOra, setDataOra] = useState('')
  const [note, setNote] = useState('')
  const [geo, setGeo] = useState<Geo | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  // Coordinate valide solo se riferite esattamente al testo attuale del campo indirizzo.
  const coords = geo && geo.forAddress === indirizzo ? { lat: geo.lat, lng: geo.lng } : null

  const [estimate, setEstimate] = useState<{ min: number | null; max: number | null } | null>(null)

  useEffect(() => {
    api<PulizieConfig>('/pulizie/config')
      .then((c) => {
        setConfig(c)
        setDurataOre(c.ore_table?.[mqBand]?.[tipoPulizia] ?? 3)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Errore di rete'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Stima prezzo live — richiamata ad ogni variazione dei parametri che la influenzano.
  useEffect(() => {
    if (!config || !coords) {
      setEstimate(null)
      return
    }
    const cfgBody = {
      binario,
      config: {
        home_type: homeType,
        mq_band: mqBand,
        tipo_pulizia: tipoPulizia,
        extra,
        stiro_ore: 0,
        prodotti: 'cliente',
        durata_ore: durataOre,
        animali: false,
      },
      lat: coords.lat,
      lng: coords.lng,
      ricorrenza,
    }
    const t = setTimeout(() => {
      api<{ ranges: Record<string, { min: number | null; max: number | null }> }>('/pulizie/estimate', {
        method: 'POST',
        body: cfgBody,
      })
        .then((res) => setEstimate(res.ranges[binario] ?? null))
        .catch(() => setEstimate(null))
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, binario, homeType, mqBand, tipoPulizia, extra, durataOre, ricorrenza, coords?.lat, coords?.lng])

  async function confirmAddress() {
    const q = indirizzo.trim()
    if (q.length < 5) {
      setGeoError('Scrivi un indirizzo completo (via, numero civico, città)')
      return
    }
    setGeoLoading(true)
    setGeoError(null)
    try {
      const r = await geocode({ q })
      setGeo({ ...r, forAddress: indirizzo, source: 'address' })
    } catch (err) {
      setGeo(null)
      setGeoError(err instanceof Error ? err.message : 'Geocoding non riuscito')
    } finally {
      setGeoLoading(false)
    }
  }

  // Scorciatoia opzionale: posizione del dispositivo → indirizzo normalizzato nel campo.
  function useMyLocation() {
    if (!navigator.geolocation) {
      setGeoError('Geolocalizzazione non disponibile su questo dispositivo')
      return
    }
    setGeoLoading(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await geocode({ lat: String(pos.coords.latitude), lng: String(pos.coords.longitude) })
          setIndirizzo(r.label)
          setGeo({ ...r, forAddress: r.label, source: 'device' })
        } catch (err) {
          setGeoError(err instanceof Error ? err.message : 'Geocoding non riuscito')
        } finally {
          setGeoLoading(false)
        }
      },
      () => {
        setGeoLoading(false)
        setGeoError('Permesso di posizione negato: inserisci l\'indirizzo a mano e premi "Verifica indirizzo"')
      },
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!coords) {
      setError('Verifica l\'indirizzo prima di pubblicare la richiesta')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const created = await api<{ richiesta_id: string }>('/pulizie/richieste', {
        method: 'POST',
        body: {
          binario,
          config: {
            home_type: homeType,
            mq_band: mqBand,
            tipo_pulizia: tipoPulizia,
            extra,
            stiro_ore: 0,
            prodotti: 'cliente',
            durata_ore: durataOre,
            animali: false,
          },
          indirizzo,
          lat: coords.lat,
          lng: coords.lng,
          data_ora: dataOra,
          flessibilita,
          ricorrenza,
          giorni_preferiti: [],
          note,
          foto: [],
          parcheggio: '',
          publish: true,
        },
      })
      router.push(`/client/pulizie/${created.richiesta_id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Errore di rete')
      setSubmitting(false)
    }
  }

  if (error && !config) return <p className="text-sm text-red-600">{error}</p>
  if (!config) return <p className="text-gray-400">Caricamento…</p>

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">Nuova richiesta Pulizie</h1>

      <div className="card space-y-3">
        <label className="block text-sm font-medium">Tipo di abitazione</label>
        <select className="input" value={homeType} onChange={(e) => setHomeType(e.target.value)}>
          {config.home_types.map((o) => (
            <option key={o.id} value={o.id}>
              {o.it}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">Metratura</label>
        <select className="input" value={mqBand} onChange={(e) => setMqBand(e.target.value)}>
          {config.mq_bands.map((o) => (
            <option key={o.id} value={o.id}>
              {o.it}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">Tipo di pulizia</label>
        <select className="input" value={tipoPulizia} onChange={(e) => setTipoPulizia(e.target.value)}>
          {config.tipi_pulizia.map((o) => (
            <option key={o.id} value={o.id}>
              {o.it}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">Extra</label>
        <div className="flex flex-wrap gap-2">
          {config.extra_items.map((it) => (
            <label key={it.id} className="flex items-center gap-1.5 text-sm border rounded-lg px-2.5 py-1.5">
              <input
                type="checkbox"
                checked={extra.includes(it.id)}
                onChange={(e) =>
                  setExtra((prev) => (e.target.checked ? [...prev, it.id] : prev.filter((x) => x !== it.id)))
                }
              />
              {it.it} (+€{it.price})
            </label>
          ))}
        </div>
      </div>

      <div className="card space-y-3">
        <label className="block text-sm font-medium">Modalità</label>
        {config.binari.map((b) => (
          <label key={b.id} className="flex items-start gap-2 text-sm">
            <input type="radio" name="binario" checked={binario === b.id} onChange={() => setBinario(b.id)} className="mt-1" />
            <span>
              <strong>{b.it}</strong> — <span className="text-gray-500">{b.desc_it}</span>
            </span>
          </label>
        ))}

        <label className="block text-sm font-medium">Ricorrenza</label>
        <select className="input" value={ricorrenza} onChange={(e) => setRicorrenza(e.target.value)}>
          {config.ricorrenze.map((o) => (
            <option key={o.id} value={o.id}>
              {o.it}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">Flessibilità orario</label>
        <select className="input" value={flessibilita} onChange={(e) => setFlessibilita(e.target.value)}>
          {config.flessibilita.map((o) => (
            <option key={o.id} value={o.id}>
              {o.it}
            </option>
          ))}
        </select>
      </div>

      <div className="card space-y-3">
        <label className="block text-sm font-medium">Indirizzo</label>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            value={indirizzo}
            onChange={(e) => setIndirizzo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                confirmAddress()
              }
            }}
            placeholder="Via, numero civico, città"
            required
          />
          <button
            type="button"
            onClick={confirmAddress}
            disabled={geoLoading || !!coords}
            className="btn-primary whitespace-nowrap px-3 text-sm disabled:opacity-50"
          >
            {geoLoading ? 'Verifico…' : coords ? 'Verificato' : 'Verifica indirizzo'}
          </button>
        </div>
        <button type="button" onClick={useMyLocation} disabled={geoLoading} className="text-xs text-jobby-accent underline">
          Oppure usa la mia posizione attuale
        </button>

        {geoError && <p className="text-sm text-red-600">{geoError}</p>}
        {geo && !coords && !geoError && (
          <p className="text-sm text-amber-600">Hai modificato l&apos;indirizzo: premi &quot;Verifica indirizzo&quot; per aggiornare la posizione.</p>
        )}
        {coords && geo && (
          <div className="space-y-2 rounded-lg border border-gray-200 p-2">
            <p className="text-sm">
              <span className="text-gray-500">Posizione trovata: </span>
              <strong>{geo.label}</strong>
            </p>
            <iframe
              title="Mappa posizione richiesta"
              src={mapEmbedUrl(geo.lat, geo.lng)}
              className="h-48 w-full rounded border-0"
              loading="lazy"
            />
            <p className="text-xs text-gray-500">
              Se il punto sulla mappa non è corretto, correggi l&apos;indirizzo (es. aggiungi numero civico o CAP) e verifica di nuovo.
            </p>
          </div>
        )}

        <label className="block text-sm font-medium">Data e ora</label>
        <input className="input" type="datetime-local" value={dataOra} onChange={(e) => setDataOra(e.target.value)} required />

        <label className="block text-sm font-medium">Note per il professionista</label>
        <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
      </div>

      <div className="card flex items-center justify-between">
        <span className="text-sm text-gray-500">Stima prezzo</span>
        <span className="text-lg font-bold text-jobby-navy">
          {!coords
            ? <span className="text-sm font-normal text-gray-400">verifica l&apos;indirizzo</span>
            : estimate?.min != null
              ? `€${estimate.min.toFixed(2)} – €${estimate.max?.toFixed(2)}`
              : '—'}
        </span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={submitting || !coords} className="btn-primary w-full">
        {submitting ? 'Invio…' : 'Pubblica richiesta'}
      </button>
    </form>
  )
}
