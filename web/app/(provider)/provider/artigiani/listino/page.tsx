'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { ArtConfig, errorMessage } from '@/lib/artigiani'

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
      setMsg('Listino salvato. Riceverai le richieste compatibili per questo mestiere.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function upload(kind: 'abilitazione' | 'fgas', file: File | undefined) {
    if (!file) return
    if (file.size > MAX_DOC_BYTES) {
      setError('File troppo grande (massimo 4 MB): fai una foto più leggera o un PDF compresso.')
      return
    }
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader()
        fr.onload = () => resolve(String(fr.result))
        fr.onerror = () => reject(new Error('Lettura del file non riuscita'))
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
      setMsg('Documento caricato: verrà verificato dal team JOBBY.')
    } catch (err) {
      setError(err instanceof Error && !('status' in err) ? err.message : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (error && !config) return <p className="text-sm text-red-600">{error}</p>
  if (!config || !data) return <p className="text-gray-400">Caricamento…</p>

  const paniereDefs = config.paniere[mestiere] ?? []

  return (
    <div className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">Il tuo listino Artigiani</h1>
      <p className="text-sm text-gray-600">Configura un listino per ogni mestiere che svolgi.</p>

      <div className="flex flex-wrap gap-2">
        {config.mestieri.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => selectMestiere(x.id)}
            aria-pressed={mestiere === x.id}
            className={`text-sm border rounded-lg px-3 py-1.5 ${mestiere === x.id ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
          >
            {x.icon} {x.it}
            {data.art_listini[x.id] && <span className="ml-1 text-green-700">✓</span>}
          </button>
        ))}
      </div>

      {m && (
        <form onSubmit={save} className="space-y-4">
          {(m.abilitazione || m.fgas) && (
            <section className="card space-y-3">
              <p className="font-semibold">Abilitazioni</p>
              <p className="text-sm">
                Stato:{' '}
                {data.abilitazioni.verified ? (
                  <span className="text-green-700">✓ verificata</span>
                ) : data.abilitazioni.uploaded ? (
                  <span className="text-amber-700">in verifica</span>
                ) : (
                  <span className="text-gray-500">da caricare</span>
                )}
              </p>
              {m.abilitazione && (
                <>
                  <label className="block text-sm font-medium">Numero di abilitazione (DM 37/08)</label>
                  <input
                    className="input"
                    value={form.abilitazione_numero}
                    onChange={(e) => setForm((f) => ({ ...f, abilitazione_numero: e.target.value }))}
                  />
                  <label className="block text-sm">
                    <span className="font-medium">Documento di abilitazione</span>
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
                  <span className="font-medium">Patentino F-Gas {data.abilitazioni.fgas && '✓ caricato'}</span>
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
            <p className="font-semibold">Diritto di chiamata (sopralluogo)</p>
            <div className="grid grid-cols-2 gap-3">
              <NumField label="Base (€)" value={form.chiamata_base} onChange={num('chiamata_base')} />
              <NumField label="Minimo (€)" value={form.chiamata_minimo} onChange={num('chiamata_minimo')} />
              <NumField label="Km inclusi" value={form.chiamata_km_inclusi} onChange={num('chiamata_km_inclusi')} />
              <NumField label="€/km oltre" value={form.chiamata_per_km} onChange={num('chiamata_per_km')} step="0.1" />
              <NumField label="Maggiorazione urgenza (%)" value={form.chiamata_urgenza_pct} onChange={num('chiamata_urgenza_pct')} />
              <NumField label="Tariffa oraria (€)" value={form.tariffa_oraria} onChange={num('tariffa_oraria')} />
            </div>
          </section>

          {paniereDefs.length > 0 && (
            <section className="card space-y-2">
              <p className="font-semibold">Interventi a prezzo fisso</p>
              {paniereDefs.map((d) => {
                const cur = form.paniere.find((x) => x.id === d.id)
                return (
                  <label key={d.id} className="flex items-center justify-between gap-3 text-sm">
                    <span>{d.it}</span>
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
            <p className="font-semibold">Disponibilità</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.urgenze} onChange={(e) => setForm((f) => ({ ...f, urgenze: e.target.checked }))} />
              Accetto interventi urgenti
            </label>
            {form.urgenze && (
              <NumField label="Maggiorazione urgenze sugli interventi fissi (%)" value={form.urgenze_pct} onChange={num('urgenze_pct')} />
            )}
            <NumField label="Raggio d’azione (km)" value={form.raggio_km} onChange={num('raggio_km')} />
            <label className="block text-sm font-medium">Tempi tipici</label>
            <input
              className="input"
              placeholder="es. entro 48h"
              value={form.tempi_tipici}
              onChange={(e) => setForm((f) => ({ ...f, tempi_tipici: e.target.value }))}
            />
            {m.libretto && (
              <>
                <p className="text-sm font-medium">Lavori come</p>
                {config.binari.map((b) => (
                  <label key={b.id} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="binario" checked={form.binario === b.id} onChange={() => setForm((f) => ({ ...f, binario: b.id }))} />
                    {b.it}
                  </label>
                ))}
              </>
            )}
          </section>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {msg && <p className="text-sm text-green-700">{msg}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Salvataggio…' : `Salva listino ${m.it}`}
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
