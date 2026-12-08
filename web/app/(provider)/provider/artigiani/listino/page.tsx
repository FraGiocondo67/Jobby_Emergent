'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { ArtConfig, errorMessage } from '@/lib/artigiani'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

/** Stesso shape di MestiereListino (backend/routers/artigiani.py). */
interface Listino {
  binario: string
  chiamata_fee: number
  chiamata_base: number
  chiamata_per_km: number
  chiamata_km_inclusi: number
  chiamata_urgenza_pct: number
  chiamata_minimo: number
  tariffa_oraria: number
  paniere: { id: string; prezzo: number }[]
  urgenze: boolean
  urgenze_pct: number
  fasce_urgenza: string[]
  raggio_km: number
  tempi_tipici: string
  abilitazione_numero: string
}

interface ListinoResp {
  art_listini: Record<string, Partial<Listino>>
  abilitazioni: { verified: boolean; fgas: boolean; uploaded: boolean }
}

const DEFAULT: Listino = {
  binario: 'impresa',
  chiamata_fee: 50,
  chiamata_base: 40,
  chiamata_per_km: 1.5,
  chiamata_km_inclusi: 5,
  chiamata_urgenza_pct: 20,
  chiamata_minimo: 40,
  tariffa_oraria: 35,
  paniere: [],
  urgenze: false,
  urgenze_pct: 0,
  fasce_urgenza: [],
  raggio_km: 20,
  tempi_tipici: '',
  abilitazione_numero: '',
}

const MAX_DOC_BYTES = 4 * 1024 * 1024

export default function ArtigianiListinoPage() {
  const t = useT()
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [data, setData] = useState<ListinoResp | null>(null)
  const [mestiere, setMestiere] = useState('')
  const [form, setForm] = useState<Listino>(DEFAULT)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([api<ArtConfig>('/artigiani/config'), api<ListinoResp>('/artigiani/listino')])
      .then(([c, l]) => {
        setConfig(c)
        setData(l)
        const first = Object.keys(l.art_listini)[0] ?? c.mestieri[0]?.id ?? ''
        if (first) selectMestiere(first, c, l)
      })
      .catch((err) => setError(errorMessage(err)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function selectMestiere(id: string, c = config, l = data) {
    if (!c || !l) return
    setMestiere(id)
    setMsg(null)
    setError(null)
    const saved = l.art_listini[id] ?? {}
    const defaults = c.chiamata_default ?? {}
    const paniere = (c.paniere[id] ?? []).map((d) => ({
      id: d.id,
      prezzo: saved.paniere?.find((x) => x.id === d.id)?.prezzo ?? d.prezzo,
    }))
    setForm({ ...DEFAULT, ...defaults, ...saved, paniere } as Listino)
  }

  const m = config?.mestieri.find((x) => x.id === mestiere)
  const num = (k: keyof Listino) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value === '' ? 0 : Number(e.target.value) }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const listino = { ...form, chiamata_fee: form.chiamata_base, binario: m?.libretto ? form.binario : 'impresa' }
      await api('/artigiani/listino', { method: 'PUT', body: { mestiere, listino } })
      setData((d) => (d ? { ...d, art_listini: { ...d.art_listini, [mestiere]: listino } } : d))
      setMsg(t('provider.art.listSavedTrade'))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function upload(kind: 'abilitazione' | 'fgas', file: File | undefined) {
    if (!file) return
    if (file.size > MAX_DOC_BYTES) {
      setError(t('provider.art.fileTooBig'))
      return
    }
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader()
        fr.onload = () => resolve(String(fr.result))
        fr.onerror = () => reject(new Error(t('provider.art.fileReadFail')))
        fr.readAsDataURL(file)
      })
      await api('/artigiani/abilitazione', { method: 'POST', body: { kind, image } })
      setData((d) =>
        d
          ? {
              ...d,
              abilitazioni: {
                ...d.abilitazioni,
                verified: false,
                ...(kind === 'fgas' ? { fgas: true } : { uploaded: true }),
              },
            }
          : d,
      )
      setMsg(t('provider.art.docUploaded'))
    } catch (err) {
      setError(err instanceof Error && !('status' in err) ? err.message : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (error && !config) return <p className="text-sm text-red-600">{error}</p>
  if (!config || !data) return <p className="text-gray-400">{t('common.loading')}</p>

  const paniereDefs = config.paniere[mestiere] ?? []

  return (
    <div className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.art.listTitle')}</h1>
      <p className="text-sm text-gray-600">{t('provider.art.listIntro')}</p>

      <div className="flex flex-wrap gap-2">
        {config.mestieri.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => selectMestiere(x.id)}
            aria-pressed={mestiere === x.id}
            className={`text-sm border rounded-lg px-3 py-1.5 ${mestiere === x.id ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
          >
            {x.icon} {loc(x)}
            {data.art_listini[x.id] && <span className="ml-1 text-green-700">✓</span>}
          </button>
        ))}
      </div>

      {m && (
        <form onSubmit={save} className="space-y-4">
          {(m.abilitazione || m.fgas) && (
            <section className="card space-y-3">
              <p className="font-semibold">{t('provider.art.licences')}</p>
              <p className="text-sm">
                {t('provider.art.statusL')}{' '}
                {data.abilitazioni.verified ? (
                  <span className="text-green-700">{t('provider.art.verified')}</span>
                ) : data.abilitazioni.uploaded ? (
                  <span className="text-amber-700">{t('provider.art.inReview')}</span>
                ) : (
                  <span className="text-gray-500">{t('provider.art.toUpload')}</span>
                )}
              </p>
              {m.abilitazione && (
                <>
                  <label className="block text-sm font-medium">{t('provider.art.licenceNo')}</label>
                  <input
                    className="input"
                    value={form.abilitazione_numero}
                    onChange={(e) => setForm((f) => ({ ...f, abilitazione_numero: e.target.value }))}
                  />
                  <label className="block text-sm">
                    <span className="font-medium">{t('provider.art.licenceDoc')}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      disabled={busy}
                      onChange={(e) => upload('abilitazione', e.target.files?.[0])}
                      className="block mt-1 text-sm"
                    />
                  </label>
                </>
              )}
              {m.fgas && (
                <label className="block text-sm">
                  <span className="font-medium">{t('provider.art.fgas')} {data.abilitazioni.fgas && t('provider.art.uploaded')}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    disabled={busy}
                    onChange={(e) => upload('fgas', e.target.files?.[0])}
                    className="block mt-1 text-sm"
                  />
                </label>
              )}
            </section>
          )}

          <section className="card space-y-3">
            <p className="font-semibold">{t('provider.art.callOutTitle')}</p>
            <div className="grid grid-cols-2 gap-3">
              <NumField label={t('provider.art.base')} value={form.chiamata_base} onChange={num('chiamata_base')} />
              <NumField label={t('provider.art.minimum')} value={form.chiamata_minimo} onChange={num('chiamata_minimo')} />
              <NumField label={t('provider.art.kmIncl')} value={form.chiamata_km_inclusi} onChange={num('chiamata_km_inclusi')} />
              <NumField label={t('provider.art.perKm')} value={form.chiamata_per_km} onChange={num('chiamata_per_km')} step="0.1" />
              <NumField label={t('provider.art.urgentPct')} value={form.chiamata_urgenza_pct} onChange={num('chiamata_urgenza_pct')} />
              <NumField label={t('provider.art.hourly')} value={form.tariffa_oraria} onChange={num('tariffa_oraria')} />
            </div>
          </section>

          {paniereDefs.length > 0 && (
            <section className="card space-y-2">
              <p className="font-semibold">{t('provider.art.fixedJobs')}</p>
              {paniereDefs.map((d) => {
                const cur = form.paniere.find((x) => x.id === d.id)
                return (
                  <label key={d.id} className="flex items-center justify-between gap-3 text-sm">
                    <span>{loc(d)}</span>
                    <input
                      className="input w-28 text-right"
                      type="number"
                      min={0}
                      step="0.5"
                      value={cur?.prezzo ?? d.prezzo}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          paniere: f.paniere.map((x) => (x.id === d.id ? { ...x, prezzo: Number(e.target.value || 0) } : x)),
                        }))
                      }
                    />
                  </label>
                )
              })}
            </section>
          )}

          <section className="card space-y-3">
            <p className="font-semibold">{t('provider.art.availability')}</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.urgenze} onChange={(e) => setForm((f) => ({ ...f, urgenze: e.target.checked }))} />
              {t('provider.art.acceptUrgent')}
            </label>
            {form.urgenze && (
              <NumField label={t('provider.art.urgentFixedPct')} value={form.urgenze_pct} onChange={num('urgenze_pct')} />
            )}
            <NumField label={t('provider.art.radius')} value={form.raggio_km} onChange={num('raggio_km')} />
            <label className="block text-sm font-medium">{t('provider.art.typicalTime')}</label>
            <input
              className="input"
              placeholder={t('provider.art.typicalTimePh')}
              value={form.tempi_tipici}
              onChange={(e) => setForm((f) => ({ ...f, tempi_tipici: e.target.value }))}
            />
            {m.libretto && (
              <>
                <p className="text-sm font-medium">{t('provider.art.workAs')}</p>
                {config.binari.map((b) => (
                  <label key={b.id} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="binario" checked={form.binario === b.id} onChange={() => setForm((f) => ({ ...f, binario: b.id }))} />
                    {loc(b)}
                  </label>
                ))}
              </>
            )}
          </section>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {msg && <p className="text-sm text-green-700">{msg}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? t('provider.job.saving') : t('provider.art.saveTrade', { name: loc(m) })}
          </button>
        </form>
      )}
    </div>
  )
}

function NumField({
  label,
  value,
  onChange,
  step = '1',
}: {
  label: string
  value: number
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  step?: string
}) {
  return (
    <label className="block text-sm">
      <span className="text-gray-600">{label}</span>
      <input className="input mt-1" type="number" min={0} step={step} value={value} onChange={onChange} />
    </label>
  )
}
