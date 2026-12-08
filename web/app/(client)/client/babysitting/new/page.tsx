'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import AddressField, { AddressValue, EMPTY_ADDRESS, addressCoords } from '@/components/AddressField'
import {
  Binario,
  BINARIO_LABEL,
  BsConfigOptions,
  BsJobConfig,
  BsRichiesta,
  Child,
  errorMessage,
  etaLabel,
  eur,
} from '@/lib/babysitting'
import { useT } from '@/lib/LanguageContext'
import { loc, tt } from '@/lib/i18n'

interface Range {
  providers: number
  min: number | null
  max: number | null
}
interface Estimate {
  fee_pct: number
  ranges: Record<Binario, Range>
}

const GIORNI = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

function tomorrow(): string {
  const d = new Date(Date.now() + 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Ore tra due "HH:MM" dello stesso giorno, arrotondate al quarto d'ora (come il backend). */
function durata(start: string, end: string): number {
  const [h1, m1] = start.split(':').map(Number)
  const [h2, m2] = end.split(':').map(Number)
  const min = h2 * 60 + m2 - (h1 * 60 + m1)
  if (!(min > 0)) return 0
  return Math.round(min / 15) / 4
}

function rangeText(r?: Range): string {
  if (!r || r.min == null) return tt('babysitting.client.noneNearby')
  return r.min === r.max ? eur(r.min) : `${eur(r.min)} – ${eur(r.max)}`
}

export default function NewBabysittingPage() {
  const router = useRouter()
  const t = useT()
  const [cfg, setCfg] = useState<BsConfigOptions | null>(null)
  const [children, setChildren] = useState<Child[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [date, setDate] = useState(tomorrow())
  const [start, setStart] = useState('15:00')
  const [end, setEnd] = useState('18:00')
  const [urgente, setUrgente] = useState(false)
  const [serale, setSerale] = useState(false)
  const [festivo, setFestivo] = useState(false)
  const [ripOn, setRipOn] = useState(false)
  const [ripMaterie, setRipMaterie] = useState<string[]>([])
  const [ripOre, setRipOre] = useState(1)
  const [ripLivello, setRipLivello] = useState('medie')
  const [ricorrenza, setRicorrenza] = useState('una_tantum')
  const [giorni, setGiorni] = useState<string[]>([])
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const [accesso, setAccesso] = useState('')
  const [note, setNote] = useState('')
  const [binario, setBinario] = useState<Binario>('persona_lf')
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<BsConfigOptions>('/babysitting/config').then(setCfg).catch((err) => setError(errorMessage(err)))
    api<Child[]>('/babysitting/children')
      .then(setChildren)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const minMesi = cfg?.min_child_age_months ?? 12
  const ore = durata(start, end)
  const coords = addressCoords(address)

  // Suggerimento automatico serale/festivo, sempre modificabile a mano.
  useEffect(() => {
    setSerale(Number(end.split(':')[0]) >= 20 || Number(end.split(':')[0]) < 6)
  }, [end])
  useEffect(() => {
    const d = new Date(`${date}T12:00:00`)
    setFestivo(d.getDay() === 0)
  }, [date])

  const config: BsJobConfig = useMemo(
    () => ({
      n_bambini: Math.max(1, selected.length),
      durata_ore: ore,
      ripetizioni_attiva: ripOn,
      ripetizioni_materie: ripOn ? ripMaterie : [],
      ripetizioni_ore: ripOn ? Math.min(ripOre, ore) : 0,
      ripetizioni_livello: ripLivello,
      serale,
      festivo,
    }),
    [selected.length, ore, ripOn, ripMaterie, ripOre, ripLivello, serale, festivo],
  )

  // Stima per entrambi i binari in una sola chiamata (POST /babysitting/estimate).
  useEffect(() => {
    if (!coords || ore <= 0) {
      setEstimate(null)
      return
    }
    setEstimating(true)
    const timer = setTimeout(() => {
      api<Estimate>('/babysitting/estimate', { method: 'POST', body: { binario, config, lat: coords.lat, lng: coords.lng } })
        .then(setEstimate)
        .catch(() => setEstimate(null))
        .finally(() => setEstimating(false))
    }, 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, coords?.lat, coords?.lng])

  function toggle(list: string[], set: (v: string[]) => void, id: string) {
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  }

  const valid =
    selected.length > 0 && ore > 0 && !!coords && (!ripOn || ripMaterie.length > 0) && (ricorrenza === 'una_tantum' || giorni.length > 0)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!coords || !valid) return
    setBusy(true)
    setError(null)
    try {
      const created = await api<BsRichiesta>('/babysitting/richieste', {
        method: 'POST',
        body: {
          binario,
          bambini: selected,
          config,
          indirizzo: address.text,
          lat: coords.lat,
          lng: coords.lng,
          data_ora: `${date}T${start}:00`,
          ora_fine: `${date}T${end}:00`,
          urgente,
          ricorrenza,
          giorni_preferiti: ricorrenza === 'una_tantum' ? [] : giorni,
          note,
          accesso,
        },
      })
      router.push(`/client/babysitting/${created.richiesta_id}`)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  if (!cfg || children === null) {
    return error ? <p className="text-sm text-red-600">{error}</p> : <p className="text-gray-400">{t('common.loading')}</p>
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Link href="/client/babysitting" className="text-sm text-gray-500 hover:underline">
        {t('babysitting.client.back')}
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">{t('babysitting.client.newTitle')}</h1>

      {/* 1. Bambini */}
      <section className="card space-y-2">
        <p className="font-semibold">{t('babysitting.client.forWhom')}</p>
        {children.length === 0 ? (
          <p className="text-sm text-gray-600">
            {t('babysitting.client.createCardFirst')}{' '}
            <Link href="/client/babysitting/bambini" className="text-jobby-accent underline">
              {t('babysitting.client.goToChildren')}
            </Link>
          </p>
        ) : (
          <>
            {children.map((c) => {
              const tooYoung = c.eta_mesi < minMesi
              return (
                <label key={c.card_id} className={`flex items-center gap-2 text-sm ${tooYoung ? 'opacity-50' : ''}`}>
                  <input
                    type="checkbox"
                    disabled={tooYoung}
                    checked={selected.includes(c.card_id)}
                    onChange={() => toggle(selected, setSelected, c.card_id)}
                  />
                  <span>
                    {c.nome} · {etaLabel(c.eta_mesi)}
                    {tooYoung && t('babysitting.client.tooYoung')}
                  </span>
                </label>
              )
            })}
            <Link href="/client/babysitting/bambini" className="text-xs text-jobby-accent">
              {t('babysitting.client.manageCards')}
            </Link>
          </>
        )}
      </section>

      {/* 2. Quando */}
      <section className="card space-y-3">
        <p className="font-semibold">{t('babysitting.client.when')}</p>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm col-span-3 sm:col-span-1">
            {t('babysitting.client.day')}
            <input className="input mt-1" type="date" value={date} min={tomorrow()} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="text-sm">
            {t('babysitting.client.from')}
            <input className="input mt-1" type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label className="text-sm">
            {t('babysitting.client.to')}
            <input className="input mt-1" type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} required />
          </label>
        </div>
        {ore > 0 ? (
          <p className="text-xs text-gray-500">{t('babysitting.client.duration', { n: ore })}</p>
        ) : (
          <p className="text-xs text-red-600">{t('babysitting.client.endAfterStart')}</p>
        )}
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} /> {t('babysitting.client.urgent')}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={serale} onChange={(e) => setSerale(e.target.checked)} /> {t('babysitting.summary.evening')}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={festivo} onChange={(e) => setFestivo(e.target.checked)} /> {t('babysitting.summary.holiday')}
          </label>
        </div>
        <label className="text-sm block">
          {t('babysitting.client.recurrence')}
          <select className="input mt-1" value={ricorrenza} onChange={(e) => setRicorrenza(e.target.value)}>
            {cfg.ricorrenze.map((r) => (
              <option key={r.id} value={r.id}>
                {loc(r)}
              </option>
            ))}
          </select>
        </label>
        {ricorrenza !== 'una_tantum' && (
          <div className="flex flex-wrap gap-2">
            {GIORNI.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => toggle(giorni, setGiorni, g)}
                className={`px-3 py-1.5 rounded-lg border text-sm ${giorni.includes(g) ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
              >
                {t(`babysitting.days.${g}`)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3. Aiuto compiti */}
      <section className="card space-y-3">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={ripOn} onChange={(e) => setRipOn(e.target.checked)} /> {t('babysitting.client.homeworkToo')}
        </label>
        {ripOn && (
          <>
            <div className="flex flex-wrap gap-2">
              {cfg.subjects.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggle(ripMaterie, setRipMaterie, s.id)}
                  className={`px-3 py-1.5 rounded-lg border text-sm ${ripMaterie.includes(s.id) ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
                >
                  {loc(s)}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">
                {t('babysitting.client.level')}
                <select className="input mt-1" value={ripLivello} onChange={(e) => setRipLivello(e.target.value)}>
                  {cfg.school_levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {loc(l)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                {t('babysitting.client.homeworkHours')}
                <input
                  className="input mt-1"
                  type="number"
                  min={0.5}
                  step={0.5}
                  max={ore || undefined}
                  value={ripOre}
                  onChange={(e) => setRipOre(Number(e.target.value) || 0)}
                />
              </label>
            </div>
            <p className="text-xs text-gray-500">{t('babysitting.client.homeworkRate')}</p>
          </>
        )}
      </section>

      {/* 4. Dove */}
      <section className="card space-y-3">
        <p className="font-semibold">{t('babysitting.client.where')}</p>
        <AddressField value={address} onChange={setAddress} />
        <input
          className="input"
          placeholder={t('babysitting.client.accessPh')}
          value={accesso}
          onChange={(e) => setAccesso(e.target.value)}
        />
        <textarea className="input" rows={2} placeholder={t('babysitting.client.notesPh2')} value={note} onChange={(e) => setNote(e.target.value)} />
      </section>

      {/* 5. Binario + stima */}
      <section className="card space-y-3">
        <p className="font-semibold">{t('babysitting.client.howPay')}</p>
        {!coords && <p className="text-xs text-gray-500">{t('babysitting.client.verifyForPrices')}</p>}
        {(['persona_lf', 'piva'] as Binario[]).map((b) => {
          const info = cfg.binari.find((x) => x.id === b)
          const r = estimate?.ranges[b]
          return (
            <label
              key={b}
              className={`flex items-start justify-between gap-3 rounded-xl border-2 p-3 cursor-pointer ${
                binario === b ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'
              }`}
            >
              <span className="flex items-start gap-2">
                <input type="radio" name="binario" className="mt-1" checked={binario === b} onChange={() => setBinario(b)} />
                <span>
                  <span className="block font-medium">{info ? loc(info) : BINARIO_LABEL[b]}</span>
                  {info?.desc_it && <span className="block text-xs text-gray-500">{loc({ it: info.desc_it, en: (info as { desc_en?: string }).desc_en })}</span>}
                  {r && (
                    <span className="block text-xs text-gray-500">
                      {r.providers === 1 ? t('babysitting.client.availableOne') : t('babysitting.client.availableMany', { n: r.providers })}
                    </span>
                  )}
                </span>
              </span>
              <span className="text-right text-sm font-semibold text-jobby-navy whitespace-nowrap">
                {coords ? (estimating && !r ? '…' : rangeText(r)) : '—'}
              </span>
            </label>
          )
        })}
        <p className="text-xs text-gray-500">
          {binario === 'piva'
            ? t('babysitting.client.payPiva')
            : t('babysitting.client.payLf')}
        </p>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={!valid || busy} className="btn-primary w-full">
        {busy ? t('req.sending') : t('babysitting.client.publish')}
      </button>
    </form>
  )
}
