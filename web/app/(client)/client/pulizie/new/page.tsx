'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'
import AddressField, { AddressValue, EMPTY_ADDRESS, addressCoords } from '@/components/AddressField'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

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


export default function NuovaRichiestaPulizie() {
  const router = useRouter()
  const t = useT()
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
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const indirizzo = address.text
  const [dataOra, setDataOra] = useState('')
  const [note, setNote] = useState('')
  const coords = addressCoords(address)

  const [estimate, setEstimate] = useState<{ min: number | null; max: number | null } | null>(null)

  useEffect(() => {
    api<PulizieConfig>('/pulizie/config')
      .then((c) => {
        setConfig(c)
        setDurataOre(c.ore_table?.[mqBand]?.[tipoPulizia] ?? 3)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : t('errors.network')))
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
    const timer = setTimeout(() => {
      api<{ ranges: Record<string, { min: number | null; max: number | null }> }>('/pulizie/estimate', {
        method: 'POST',
        body: cfgBody,
      })
        .then((res) => setEstimate(res.ranges[binario] ?? null))
        .catch(() => setEstimate(null))
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, binario, homeType, mqBand, tipoPulizia, extra, durataOre, ricorrenza, coords?.lat, coords?.lng])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!coords) {
      setError(t('req.verifyAddressBeforePublish'))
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
      setError(err instanceof ApiError ? err.message : t('errors.network'))
      setSubmitting(false)
    }
  }

  if (error && !config) return <p className="text-sm text-red-600">{error}</p>
  if (!config) return <p className="text-gray-400">{t('common.loading')}</p>

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">{t('pulizie.client.newTitle')}</h1>

      <div className="card space-y-3">
        <label className="block text-sm font-medium">{t('pulizie.client.homeType')}</label>
        <select className="input" value={homeType} onChange={(e) => setHomeType(e.target.value)}>
          {config.home_types.map((o) => (
            <option key={o.id} value={o.id}>
              {loc(o)}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">{t('pulizie.client.size')}</label>
        <select className="input" value={mqBand} onChange={(e) => setMqBand(e.target.value)}>
          {config.mq_bands.map((o) => (
            <option key={o.id} value={o.id}>
              {loc(o)}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">{t('pulizie.client.cleaningType')}</label>
        <select className="input" value={tipoPulizia} onChange={(e) => setTipoPulizia(e.target.value)}>
          {config.tipi_pulizia.map((o) => (
            <option key={o.id} value={o.id}>
              {loc(o)}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">{t('pulizie.client.extra')}</label>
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
              {loc(it)} (+€{it.price})
            </label>
          ))}
        </div>
      </div>

      <div className="card space-y-3">
        <label className="block text-sm font-medium">{t('pulizie.client.mode')}</label>
        {config.binari.map((b) => (
          <label key={b.id} className="flex items-start gap-2 text-sm">
            <input type="radio" name="binario" checked={binario === b.id} onChange={() => setBinario(b.id)} className="mt-1" />
            <span>
              <strong>{loc(b)}</strong> — <span className="text-gray-500">{loc({ it: b.desc_it, en: (b as { desc_en?: string }).desc_en })}</span>
            </span>
          </label>
        ))}

        <label className="block text-sm font-medium">{t('pulizie.client.recurrence')}</label>
        <select className="input" value={ricorrenza} onChange={(e) => setRicorrenza(e.target.value)}>
          {config.ricorrenze.map((o) => (
            <option key={o.id} value={o.id}>
              {loc(o)}
            </option>
          ))}
        </select>

        <label className="block text-sm font-medium">{t('pulizie.client.flexibility')}</label>
        <select className="input" value={flessibilita} onChange={(e) => setFlessibilita(e.target.value)}>
          {config.flessibilita.map((o) => (
            <option key={o.id} value={o.id}>
              {loc(o)}
            </option>
          ))}
        </select>
      </div>

      <div className="card space-y-3">
        <AddressField value={address} onChange={setAddress} />

        <label className="block text-sm font-medium">{t('req.dateTime')}</label>
        <input className="input" type="datetime-local" value={dataOra} onChange={(e) => setDataOra(e.target.value)} required />

        <label className="block text-sm font-medium">{t('req.notesForPro')}</label>
        <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
      </div>

      <div className="card flex items-center justify-between">
        <span className="text-sm text-gray-500">{t('req.estimate')}</span>
        <span className="text-lg font-bold text-jobby-navy">
          {!coords
            ? <span className="text-sm font-normal text-gray-400">{t('req.verifyAddressFirst')}</span>
            : estimate?.min != null
              ? `€${estimate.min.toFixed(2)} – €${estimate.max?.toFixed(2)}`
              : '—'}
        </span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={submitting || !coords} className="btn-primary w-full">
        {submitting ? t('req.sending') : t('req.publish')}
      </button>
    </form>
  )
}
