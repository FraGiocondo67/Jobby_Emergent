'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { Binario, BINARIO_LABEL, BsConfigOptions, BsListino, DEFAULT_LISTINO, errorMessage } from '@/lib/babysitting'
import StripeConnectCard from '@/components/StripeConnectCard'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

/**
 * Listino babysitting (GET/PUT /babysitting/listino). Il binario qui si chiama
 * `piva` (non "impresa" come in Pulizie/Artigiani). Salvare il listino
 * aggiunge anche "babysitting" alle skills del fornitore (lo fa il backend).
 */
export default function BsListinoPage() {
  const { user } = useAuth()
  const t = useT()
  const [cfg, setCfg] = useState<BsConfigOptions | null>(null)
  const [l, setL] = useState<BsListino>(DEFAULT_LISTINO)
  const [exists, setExists] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api<BsConfigOptions>('/babysitting/config').then(setCfg),
      api<{ bs_binario: Binario; listino: Partial<BsListino> | null }>('/babysitting/listino').then((out) => {
        if (out.listino) {
          setExists(true)
          setL({
            ...DEFAULT_LISTINO,
            ...out.listino,
            tariffa_ripetizioni: { ...DEFAULT_LISTINO.tariffa_ripetizioni, ...(out.listino.tariffa_ripetizioni ?? {}) },
            binario: out.bs_binario,
          })
        }
      }),
    ])
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoaded(true))
  }, [])

  function num(key: keyof BsListino, v: string) {
    setL({ ...l, [key]: Number(v) || 0 })
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      await api('/babysitting/listino', { method: 'PUT', body: { binario: l.binario, listino: l } })
      setExists(true)
      setMsg(t('provider.bs.listSaved'))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!loaded) return <p className="text-gray-400">{t('common.loading')}</p>
  if (!cfg) return <p className="text-sm text-red-600">{error ?? t('provider.bs.noConfig')}</p>

  return (
    <form onSubmit={save} className="space-y-4">
      <Link href="/provider" className="text-sm text-gray-500 hover:underline">
        {t('provider.bs.backToArea')}
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.bs.listTitle')}</h1>
      <p className="text-sm text-gray-500">
        {t('provider.bs.listIntro')}{' '}
        <Link href="/provider/babysitting/profilo" className="text-jobby-accent">
          {t('provider.bs.bsProfileLink')}
        </Link>
        .
      </p>

      {user?.status === 'pending' && (
        <div className="card border-2 border-amber-400 text-sm">
          {t('provider.bs.pendingApproval')}{' '}
          <Link href="/diventa-fornitore/documenti" className="text-jobby-accent underline">
            {t('provider.bs.verifyStatus')}
          </Link>
        </div>
      )}

      <div className="card space-y-2">
        <p className="font-semibold">{t('provider.bs.howYouWork')}</p>
        {(['persona_lf', 'piva'] as Binario[]).map((b) => {
          const info = cfg.binari.find((x) => x.id === b)
          return (
            <label
              key={b}
              className={`flex items-start gap-2 rounded-xl border-2 p-3 cursor-pointer ${l.binario === b ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
            >
              <input type="radio" className="mt-1" checked={l.binario === b} onChange={() => setL({ ...l, binario: b })} />
              <span>
                <span className="block font-medium">{info ? loc(info) : BINARIO_LABEL[b]}</span>
                {info?.desc_it && <span className="block text-xs text-gray-500">{loc({ it: info.desc_it, en: (info as { desc_en?: string }).desc_en })}</span>}
              </span>
            </label>
          )
        })}
      </div>
      {l.binario === 'piva' && <StripeConnectCard compact />}

      <div className="card space-y-3">
        <p className="font-semibold">{t('provider.bs.rates')}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('provider.bs.hourly')} value={l.tariffa_oraria} step={0.5} onChange={(v) => num('tariffa_oraria', v)} />
          <Field label={t('provider.bs.minHours')} value={l.minimo_ore} step={0.5} onChange={(v) => num('minimo_ore', v)} />
          <Field label={t('provider.bs.eveningPct')} value={l.maggiorazione_serale_pct} onChange={(v) => num('maggiorazione_serale_pct', v)} />
          <Field label={t('provider.bs.holidayPct')} value={l.maggiorazione_festiva_pct} onChange={(v) => num('maggiorazione_festiva_pct', v)} />
          <Field label={t('provider.bs.extraChild')} value={l.supplemento_bambino} step={0.5} onChange={(v) => num('supplemento_bambino', v)} />
          <Field label={t('provider.bs.radius')} value={l.raggio_km} onChange={(v) => num('raggio_km', v)} />
        </div>
      </div>

      <div className="card space-y-3">
        <p className="font-semibold">{t('provider.bs.homeworkTitle')}</p>
        <p className="text-xs text-gray-500">
          {t('provider.bs.allSubjects')}
        </p>
        <div className="flex flex-wrap gap-2">
          {cfg.subjects.map((s) => {
            const on = l.materie.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => setL({ ...l, materie: on ? l.materie.filter((x) => x !== s.id) : [...l.materie, s.id] })}
                className={`px-3 py-1.5 rounded-lg border text-sm ${on ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
              >
                {loc(s)}
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {cfg.school_levels.map((lv) => (
            <Field
              key={lv.id}
              label={t('provider.bs.perHour', { name: loc(lv) })}
              value={l.tariffa_ripetizioni[lv.id] ?? 0}
              step={0.5}
              onChange={(v) => setL({ ...l, tariffa_ripetizioni: { ...l.tariffa_ripetizioni, [lv.id]: Number(v) || 0 } })}
            />
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? t('provider.job.saving') : exists ? t('provider.job.saveList') : t('provider.bs.activateList')}
      </button>
    </form>
  )
}

function Field({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: string) => void; step?: number }) {
  return (
    <label className="text-sm block">
      {label}
      <input className="input mt-1" type="number" min={0} step={step} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
