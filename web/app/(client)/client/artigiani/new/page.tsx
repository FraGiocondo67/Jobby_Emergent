'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { ArtConfig, describeParams, errorMessage, eur, paramsValid } from '@/lib/artigiani'
import AddressField, { AddressValue, EMPTY_ADDRESS, addressCoords } from '@/components/AddressField'
import ParamField from '@/components/ParamField'

interface Estimate {
  providers: number
  min: number | null
  max: number | null
}

function todayIso() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export default function NuovaRichiestaArtigiani() {
  const router = useRouter()
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [mestiere, setMestiere] = useState('')
  const [modalita, setModalita] = useState<'diagnosi' | 'paniere'>('diagnosi')
  const [interventoId, setInterventoId] = useState('')
  const [params, setParams] = useState<Record<string, unknown>>({})
  const [descrizione, setDescrizione] = useState('')
  const [urgente, setUrgente] = useState(false)
  const [fasciaUrgenza, setFasciaUrgenza] = useState('immediato')
  const [giorno, setGiorno] = useState('')
  const [fasciaOraria, setFasciaOraria] = useState('')
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const [accesso, setAccesso] = useState('')
  const [binario, setBinario] = useState('impresa')
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [routeHint, setRouteHint] = useState<string | null>(null)

  const coords = addressCoords(address)
  const m = config?.mestieri.find((x) => x.id === mestiere)
  const paramDefs = useMemo(() => (config && mestiere ? config.parametri[mestiere] ?? [] : []), [config, mestiere])
  const paniere = config && mestiere ? config.paniere[mestiere] ?? [] : []
  const isTuttofare = mestiere === 'tuttofare'

  useEffect(() => {
    api<ArtConfig>('/artigiani/config')
      .then(setConfig)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  function pickMestiere(id: string) {
    setMestiere(id)
    setModalita('diagnosi')
    setInterventoId('')
    setParams({})
    setRouteHint(null)
    const next = config?.mestieri.find((x) => x.id === id)
    if (!next?.libretto) setBinario('impresa')
  }

  // Tuttofare: se la descrizione riguarda un impianto, suggerisci il mestiere abilitato.
  useEffect(() => {
    const txt = String(params.descrizione ?? '')
    if (!isTuttofare || modalita !== 'diagnosi' || txt.length <= 8) {
      setRouteHint(null)
      return
    }
    const t = setTimeout(() => {
      api<{ suggested_mestiere: string | null; mestiere_label: string | null }>('/artigiani/route-check', {
        method: 'POST',
        body: { descrizione: txt },
      })
        .then((r) => setRouteHint(r.suggested_mestiere ? (r.mestiere_label ?? r.suggested_mestiere) : null))
        .catch(() => setRouteHint(null))
    }, 600)
    return () => clearTimeout(t)
  }, [params.descrizione, isTuttofare, modalita])

  // Stima live: solo con mestiere, indirizzo verificato e (se a prezzo fisso) intervento scelto.
  useEffect(() => {
    if (!mestiere || !coords || (modalita === 'paniere' && !interventoId)) {
      setEstimate(null)
      return
    }
    const t = setTimeout(() => {
      api<Estimate>('/artigiani/estimate', {
        method: 'POST',
        body: { mestiere, modalita, intervento_id: interventoId, binario, urgente, lat: coords.lat, lng: coords.lng },
      })
        .then(setEstimate)
        .catch(() => setEstimate(null))
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mestiere, modalita, interventoId, binario, urgente, coords?.lat, coords?.lng])

  const problemaOk = modalita === 'paniere' ? !!interventoId : paramsValid(paramDefs, params)
  const quandoOk = urgente ? !!fasciaUrgenza : !!(giorno && fasciaOraria)
  const canSubmit = !!mestiere && problemaOk && quandoOk && !!coords

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || !coords) return
    setSubmitting(true)
    setError(null)
    const descFinal =
      modalita === 'diagnosi'
        ? [describeParams(paramDefs, params), isTuttofare ? '' : descrizione.trim()].filter(Boolean).join(' — ')
        : descrizione.trim()
    try {
      const created = await api<{ richiesta_id: string }>('/artigiani/richieste', {
        method: 'POST',
        body: {
          mestiere,
          modalita,
          intervento_id: modalita === 'paniere' ? interventoId : '',
          parametri: modalita === 'diagnosi' ? params : {},
          descrizione: descFinal,
          foto: [],
          binario,
          urgente,
          fascia_urgenza: urgente ? fasciaUrgenza : '',
          fascia_oraria: urgente ? '' : fasciaOraria,
          data_ora: urgente ? '' : giorno,
          indirizzo: address.text,
          accesso,
          lat: coords.lat,
          lng: coords.lng,
        },
      })
      router.push(`/client/artigiani/${created.richiesta_id}`)
    } catch (err) {
      setError(errorMessage(err))
      setSubmitting(false)
    }
  }

  if (error && !config) return <p className="text-sm text-red-600">{error}</p>
  if (!config) return <p className="text-gray-400">Caricamento…</p>

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">Nuova richiesta Artigiani</h1>

      <section className="card space-y-3">
        <p className="text-sm font-medium">Di chi hai bisogno?</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {config.mestieri.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => pickMestiere(x.id)}
              aria-pressed={mestiere === x.id}
              className={`rounded-xl border p-3 text-left ${mestiere === x.id ? 'border-jobby-accent bg-jobby-accent/10' : 'border-gray-200'}`}
            >
              <span className="text-2xl">{x.icon ?? '🛠️'}</span>
              <p className="font-medium text-sm mt-1">{x.it}</p>
              {x.abilitazione && <p className="text-[11px] text-gray-500">Professionista abilitato</p>}
            </button>
          ))}
        </div>
      </section>

      {m && (
        <section className="card space-y-3">
          <p className="text-sm font-medium">Cosa serve?</p>
          {paniere.length > 0 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalita('diagnosi')}
                aria-pressed={modalita === 'diagnosi'}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm ${modalita === 'diagnosi' ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
              >
                🔍 Sopralluogo / diagnosi
              </button>
              <button
                type="button"
                onClick={() => setModalita('paniere')}
                aria-pressed={modalita === 'paniere'}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm ${modalita === 'paniere' ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
              >
                📋 Intervento a prezzo fisso
              </button>
            </div>
          )}

          {modalita === 'paniere' ? (
            <div className="space-y-2">
              {paniere.map((it) => (
                <label key={it.id} className="flex items-center justify-between gap-2 text-sm border rounded-lg px-3 py-2">
                  <span className="flex items-center gap-2">
                    <input type="radio" name="intervento" checked={interventoId === it.id} onChange={() => setInterventoId(it.id)} />
                    {it.it}
                  </span>
                  <span className="text-gray-500">da {eur(it.prezzo)}</span>
                </label>
              ))}
              <textarea
                className="input"
                rows={2}
                placeholder="Dettagli utili (facoltativo)"
                value={descrizione}
                onChange={(e) => setDescrizione(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-gray-500">
                Il tecnico viene a vedere il problema: paghi il diritto di chiamata e, se serve un lavoro più grande, ti
                invia un preventivo da accettare o rifiutare.
              </p>
              {paramDefs.map((d) => (
                <ParamField key={d.id} def={d} value={params[d.id]} onChange={(v) => setParams((p) => ({ ...p, [d.id]: v }))} />
              ))}
              {routeHint && (
                <p className="text-sm text-amber-700 bg-amber-50 rounded-lg p-2">
                  Sembra un lavoro da <strong>{routeHint}</strong>: per impianti serve un professionista abilitato.
                  Valuta di scegliere quel mestiere.
                </p>
              )}
              {!isTuttofare && (
                <textarea
                  className="input"
                  rows={2}
                  placeholder="Altri dettagli (facoltativo)"
                  value={descrizione}
                  onChange={(e) => setDescrizione(e.target.value)}
                />
              )}
            </div>
          )}
        </section>
      )}

      {m && (
        <section className="card space-y-3">
          <p className="text-sm font-medium">Quando?</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setUrgente(false)}
              aria-pressed={!urgente}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm ${!urgente ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
            >
              📅 Programmato
            </button>
            <button
              type="button"
              onClick={() => setUrgente(true)}
              aria-pressed={urgente}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm ${urgente ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
            >
              ⚡ Urgente
            </button>
          </div>
          {urgente ? (
            <select className="input" value={fasciaUrgenza} onChange={(e) => setFasciaUrgenza(e.target.value)}>
              {config.fasce_urgenza.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.it}
                </option>
              ))}
            </select>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2">
              <input className="input" type="date" min={todayIso()} value={giorno} onChange={(e) => setGiorno(e.target.value)} aria-label="Giorno" />
              <select className="input" value={fasciaOraria} onChange={(e) => setFasciaOraria(e.target.value)} aria-label="Fascia oraria">
                <option value="">Fascia oraria…</option>
                {config.fasce_orarie.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.it}
                  </option>
                ))}
              </select>
            </div>
          )}
          {urgente && <p className="text-xs text-gray-500">Gli interventi urgenti possono avere una maggiorazione.</p>}
        </section>
      )}

      {m && (
        <section className="card space-y-3">
          <AddressField value={address} onChange={setAddress} />
          <label className="block text-sm font-medium">Indicazioni di accesso (facoltativo)</label>
          <input
            className="input"
            placeholder="Es. citofono Rossi, 2° piano, parcheggio in cortile"
            value={accesso}
            onChange={(e) => setAccesso(e.target.value)}
          />
          <p className="text-xs text-gray-500">L’indirizzo e le indicazioni li vede solo il professionista che confermi.</p>
        </section>
      )}

      {m?.libretto && (
        <section className="card space-y-2">
          <p className="text-sm font-medium">Con chi vuoi lavorare?</p>
          {config.binari.map((b) => (
            <label key={b.id} className="flex items-start gap-2 text-sm">
              <input type="radio" name="binario" checked={binario === b.id} onChange={() => setBinario(b.id)} className="mt-1" />
              <span>{b.it}</span>
            </label>
          ))}
        </section>
      )}

      {m && (
        <section className="card space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">
              {modalita === 'paniere' ? 'Prezzo dell’intervento' : 'Diritto di chiamata'}
            </span>
            <span className="text-lg font-bold text-jobby-navy">
              {!coords ? (
                <span className="text-sm font-normal text-gray-400">verifica l&apos;indirizzo</span>
              ) : estimate?.min != null ? (
                estimate.min === estimate.max ? eur(estimate.min) : `${eur(estimate.min)} – ${eur(estimate.max)}`
              ) : (
                '—'
              )}
            </span>
          </div>
          {estimate && coords && (
            <p className="text-xs text-gray-500">
              {estimate.providers > 0
                ? `${estimate.providers} professionist${estimate.providers === 1 ? 'a' : 'i'} disponibil${estimate.providers === 1 ? 'e' : 'i'} in zona.`
                : 'Al momento nessun professionista in zona: puoi pubblicare comunque, ti avviseremo quando arriva una proposta.'}
            </p>
          )}
          {modalita === 'diagnosi' && (
            <p className="text-xs text-gray-500">
              Se poi accetti un preventivo, di solito il diritto di chiamata viene scalato dal totale.
            </p>
          )}
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {m && (
        <button type="submit" disabled={submitting || !canSubmit} className="btn-primary w-full">
          {submitting ? 'Invio…' : 'Pubblica richiesta'}
        </button>
      )}
      {m && !canSubmit && (
        <p className="text-xs text-gray-500 text-center">
          {!problemaOk
            ? modalita === 'paniere'
              ? 'Scegli l’intervento.'
              : 'Compila i campi obbligatori (*).'
            : !quandoOk
              ? 'Indica quando.'
              : 'Verifica l’indirizzo.'}
        </p>
      )}
    </form>
  )
}
