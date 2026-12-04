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

const TREVISO = { lat: 45.6669, lng: 12.2433 }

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
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(TREVISO)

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
    if (!config) return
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
  }, [config, binario, homeType, mqBand, tipoPulizia, extra, durataOre, ricorrenza, coords])

  function useMyLocation() {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        /* permesso negato o non disponibile — resta il default Treviso */
      },
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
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
        <input className="input" value={indirizzo} onChange={(e) => setIndirizzo(e.target.value)} placeholder="Via, città" required />
        <button type="button" onClick={useMyLocation} className="text-xs text-jobby-accent underline">
          Usa la mia posizione attuale
        </button>

        <label className="block text-sm font-medium">Data e ora</label>
        <input className="input" type="datetime-local" value={dataOra} onChange={(e) => setDataOra(e.target.value)} required />

        <label className="block text-sm font-medium">Note per il professionista</label>
        <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
      </div>

      <div className="card flex items-center justify-between">
        <span className="text-sm text-gray-500">Stima prezzo</span>
        <span className="text-lg font-bold text-jobby-navy">
          {estimate?.min != null ? `€${estimate.min.toFixed(2)} – €${estimate.max?.toFixed(2)}` : '—'}
        </span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={submitting} className="btn-primary w-full">
        {submitting ? 'Invio…' : 'Pubblica richiesta'}
      </button>
    </form>
  )
}
