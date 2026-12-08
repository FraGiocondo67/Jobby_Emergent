'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import {
  APERTI,
  ATTIVI,
  BsConfigOptions,
  BsRichiesta,
  Child,
  errorMessage,
  etaLabel,
  eur,
  labelOf,
} from '@/lib/babysitting'
import BsSummary from '@/components/babysitting/BsSummary'
import EmergencyButton from '@/components/babysitting/EmergencyButton'
import PaymentMethodCard from '@/components/PaymentMethodCard'
import Stars from '@/components/Stars'

export default function BabysittingClientDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [r, setR] = useState<BsRichiesta | null>(null)
  const [cfg, setCfg] = useState<BsConfigOptions | null>(null)
  const [children, setChildren] = useState<Child[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [mode, setMode] = useState<'video' | 'persona'>('video')
  const [slot, setSlot] = useState('')
  const [code, setCode] = useState('')
  const [addCard, setAddCard] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<BsRichiesta>(`/babysitting/richieste/${id}`))
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
    api<BsConfigOptions>('/babysitting/config').then(setCfg).catch(() => {})
    api<Child[]>('/babysitting/children').then(setChildren).catch(() => {})
  }, [load])

  const stato = r?.stato ?? ''
  // In attesa che la babysitter segni inizio/fine o decida su un bambino in più: aggiorna da solo.
  const waiting =
    ATTIVI.includes(stato) &&
    ((stato === 'confermata' && !r?.inizio?.provider_at) ||
      (stato === 'in_corso' && !r?.fine?.provider_at) ||
      r?.add_child_request?.stato === 'richiesto')
  const waitingProposals = APERTI.includes(stato)
  useEffect(() => {
    if (!waiting && !waitingProposals) return
    const t = setInterval(load, waiting ? 10000 : 30000)
    return () => clearInterval(t)
  }, [waiting, waitingProposals, load])

  async function act(key: string, path: string, opts: { body?: unknown; confirm?: string; after?: () => void } = {}) {
    if (opts.confirm && !confirm(opts.confirm)) return
    setBusy(key)
    setError(null)
    try {
      await api(path, { method: 'POST', body: opts.body })
      opts.after?.()
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (loadError) return <p className="text-sm text-red-600">{loadError}</p>
  if (!r) return <p className="text-gray-400">Caricamento…</p>

  const isPiva = r.binario === 'piva'
  const needsCard = isPiva && !user?.default_payment_method_id
  const inRequest = new Set((r.bambini_full ?? []).map((b) => b.card_id))
  const addable = children.filter((c) => !inRequest.has(c.card_id) && c.eta_mesi >= (cfg?.min_child_age_months ?? 12))
  const chosen = r.proposte?.find((p) => p.provider_id === r.provider_scelto)
  const codeValid = /^\d{4}$/.test(code)
  const cancelPath = r.incontro ? `/babysitting/richieste/${id}/incontro/cancel-refund` : `/babysitting/richieste/${id}/cancel`
  const cancelConfirm = ATTIVI.includes(stato)
    ? 'Annullare la richiesta? Il rimborso dipende da quanto manca all’inizio del servizio.'
    : 'Annullare la richiesta?'

  return (
    <div className="space-y-4">
      <Link href="/client/babysitting" className="text-sm text-gray-500 hover:underline">
        ← Le tue richieste
      </Link>

      <BsSummary r={r} cfg={cfg} />

      {ATTIVI.includes(stato) && <EmergencyButton rid={id} showParent={false} />}

      {error && (
        <p className="text-sm text-red-600">
          {error}
          {error.includes('Pagamenti') && (
            <>
              {' '}
              <Link href="/client/pagamenti" className="underline">
                Vai a Pagamenti
              </Link>
            </>
          )}
        </p>
      )}

      {/* 1. Proposte */}
      {APERTI.includes(stato) && !r.proposte?.length && (
        <div className="card text-sm text-gray-600">
          Richiesta inviata alle babysitter in zona. Riceverai una notifica quando qualcuna è disponibile.
        </div>
      )}
      {APERTI.includes(stato) && !!r.proposte?.length && (
        <>
          {needsCard && <PaymentMethodCard compact />}
          <div className="card space-y-3">
            <p className="font-semibold">Babysitter disponibili</p>
            <p className="text-xs text-gray-500">
              {isPiva
                ? 'Alla conferma l’importo viene bloccato sulla tua carta e pagato solo a fine servizio.'
                : 'Alla conferma l’importo viene registrato sul tuo Libretto Famiglia.'}
            </p>
            {r.proposte.map((p) => (
              <div key={p.provider_id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{p.provider_nome || 'Babysitter'}</p>
                    <p className="text-xs text-gray-500 flex flex-wrap gap-x-2">
                      {!!p.provider_rating && <span>★ {Number(p.provider_rating).toFixed(1)}</span>}
                      {!!p.esperienza_anni && <span>{p.esperienza_anni} anni di esperienza</span>}
                      {p.casellario_ok && <span className="text-green-700">✓ Controlli superati</span>}
                    </p>
                    {!!p.certificazioni?.length && (
                      <p className="text-xs text-gray-600">{p.certificazioni.map((c) => labelOf(cfg?.certifications, c)).join(' · ')}</p>
                    )}
                    {!!p.lingue?.length && (
                      <p className="text-xs text-gray-600">Lingue: {p.lingue.map((l) => labelOf(cfg?.languages, l)).join(', ')}</p>
                    )}
                  </div>
                  <p className="text-lg font-bold text-jobby-navy">{eur(p.price)}</p>
                </div>
                {p.presentazione && Object.values(p.presentazione).some(Boolean) && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-jobby-accent">Presentazione</summary>
                    <div className="mt-2 space-y-2">
                      {Object.entries(p.presentazione)
                        .filter(([, v]) => v)
                        .map(([k, v]) => (
                          <div key={k}>
                            <p className="text-xs text-gray-500">{labelOf(cfg?.guided_questions, k)}</p>
                            <p className="text-gray-700">{v}</p>
                          </div>
                        ))}
                    </div>
                  </details>
                )}
                {p.message && <p className="text-sm text-gray-600 italic">“{p.message}”</p>}
                <button
                  onClick={() =>
                    act(`confirm-${p.provider_id}`, `/babysitting/richieste/${id}/confirm`, {
                      body: { provider_id: p.provider_id },
                      confirm: `Confermare ${p.provider_nome || 'questa babysitter'} per ${eur(p.price)}?`,
                    })
                  }
                  disabled={!!busy}
                  className="btn-primary text-sm"
                >
                  {busy === `confirm-${p.provider_id}` ? 'Conferma…' : 'Scegli e conferma'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {chosen && ATTIVI.includes(stato) && (
        <div className="card text-sm">
          <p>
            <span className="text-gray-500">La tua babysitter:</span> <strong>{chosen.provider_nome || 'Babysitter'}</strong>
          </p>
        </div>
      )}

      {/* 2. Incontro conoscitivo (dopo la conferma, prima dell'inizio) */}
      {stato === 'confermata' && !r.inizio?.provider_at && (
        <div className="card space-y-3">
          <p className="font-semibold">Incontro conoscitivo</p>
          {r.incontro ? (
            <div className="text-sm space-y-2">
              <p>
                {r.incontro.mode === 'video' ? '📹 Videochiamata' : '🤝 Di persona'}
                {r.incontro.slot && ` · ${r.incontro.slot}`}
              </p>
              {r.incontro.link && (
                <a href={r.incontro.link} target="_blank" rel="noopener noreferrer" className="btn-primary inline-block text-sm">
                  Apri la videochiamata
                </a>
              )}
              <p className="text-xs text-gray-500">Se dopo l’incontro non ti senti sicuro/a, puoi annullare qui sotto.</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-500">Facoltativo: conosci la babysitter prima del primo servizio.</p>
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={mode === 'video'} onChange={() => setMode('video')} /> Videochiamata
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={mode === 'persona'} onChange={() => setMode('persona')} /> Di persona
                </label>
              </div>
              <input
                className="input"
                placeholder="Quando? (es. domani alle 18:00)"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
              />
              <button
                onClick={() => act('incontro', `/babysitting/richieste/${id}/incontro`, { body: { mode, slot }, after: () => setSlot('') })}
                disabled={!!busy || !slot.trim()}
                className="btn-primary text-sm"
              >
                {busy === 'incontro' ? 'Invio…' : 'Proponi l’incontro'}
              </button>
            </>
          )}
        </div>
      )}

      {/* 3. Codice di inizio */}
      {stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="font-semibold">Inizio del servizio</p>
          {r.inizio?.provider_at ? (
            <>
              <p className="text-sm text-gray-600">La babysitter è arrivata: inserisci il codice a 4 cifre che ti dice.</p>
              <CodeForm
                code={code}
                setCode={setCode}
                valid={codeValid}
                busy={busy === 'inizio'}
                label="Conferma inizio"
                onSubmit={() => act('inizio', `/babysitting/richieste/${id}/inizio/confirm`, { body: { code }, after: () => setCode('') })}
              />
            </>
          ) : (
            <p className="text-sm text-gray-600">Quando la babysitter arriva ti darà un codice da inserire qui.</p>
          )}
        </div>
      )}

      {/* 4. Codice di fine */}
      {stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">Fine del servizio</p>
          {r.fine?.provider_at ? (
            <>
              <p className="text-sm text-gray-600">
                Inserisci il codice di fine che ti dice la babysitter. Confermando, il pagamento viene liberato.
              </p>
              <CodeForm
                code={code}
                setCode={setCode}
                valid={codeValid}
                busy={busy === 'fine'}
                label="Conferma fine"
                onSubmit={() =>
                  act('fine', `/babysitting/richieste/${id}/fine/confirm`, {
                    body: { code },
                    confirm: 'Confermi la fine del servizio? Il pagamento verrà liberato alla babysitter.',
                    after: () => setCode(''),
                  })
                }
              />
            </>
          ) : (
            <p className="text-sm text-gray-600">Servizio in corso. A fine servizio la babysitter ti darà un codice di fine.</p>
          )}
        </div>
      )}

      {/* 5. Aggiunta bambino */}
      {ATTIVI.includes(stato) && (
        <div className="card space-y-2">
          <p className="font-semibold">Aggiungi un bambino</p>
          {r.add_child_request?.stato === 'richiesto' ? (
            <p className="text-sm text-gray-600">Richiesta inviata: in attesa della risposta della babysitter.</p>
          ) : (
            <>
              {r.add_child_request?.stato === 'accettato' && (
                <p className="text-sm text-green-700">
                  Bambino aggiunto{r.supplemento_applicato ? ` (+${eur(r.supplemento_applicato)})` : ''}.
                </p>
              )}
              {r.add_child_request?.stato === 'rifiutato' && (
                <p className="text-sm text-gray-600">La babysitter non ha potuto accogliere il bambino aggiuntivo.</p>
              )}
              {addable.length === 0 ? (
                <p className="text-xs text-gray-500">
                  Nessun’altra scheda disponibile.{' '}
                  <Link href="/client/babysitting/bambini" className="text-jobby-accent underline">
                    Crea una scheda
                  </Link>
                </p>
              ) : (
                <div className="flex gap-2">
                  <select className="input" value={addCard} onChange={(e) => setAddCard(e.target.value)}>
                    <option value="">Scegli…</option>
                    {addable.map((c) => (
                      <option key={c.card_id} value={c.card_id}>
                        {c.nome} · {etaLabel(c.eta_mesi)}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() =>
                      act('add', `/babysitting/richieste/${id}/add-child`, { body: { card_id: addCard }, after: () => setAddCard('') })
                    }
                    disabled={!addCard || !!busy}
                    className="btn-primary text-sm whitespace-nowrap"
                  >
                    {busy === 'add' ? '…' : 'Chiedi'}
                  </button>
                </div>
              )}
              <p className="text-xs text-gray-500">Se la babysitter accetta, il supplemento per bambino viene addebitato subito.</p>
            </>
          )}
        </div>
      )}

      {/* 6. Recensione */}
      {stato === 'completata' && (
        <div className="card space-y-3">
          <p className="font-semibold">Com’è andata?</p>
          <Stars value={rating} onChange={setRating} />
          <textarea className="input" rows={3} placeholder="Commento (facoltativo)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <button
            onClick={() => act('review', `/babysitting/richieste/${id}/review`, { body: { rating, comment } })}
            disabled={!!busy}
            className="btn-primary text-sm"
          >
            {busy === 'review' ? 'Invio…' : 'Invia recensione'}
          </button>
        </div>
      )}
      {r.recensione && (
        <div className="card space-y-1">
          <p className="font-semibold">La tua recensione</p>
          <Stars value={r.recensione.rating} size="text-lg" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}
        </div>
      )}

      {/* Annulla */}
      {(APERTI.includes(stato) || stato === 'confermata') && (
        <button
          onClick={() => act('cancel', cancelPath, { confirm: cancelConfirm })}
          disabled={!!busy}
          className="text-sm text-gray-500 hover:text-red-600"
        >
          {busy === 'cancel' ? 'Annullamento…' : ATTIVI.includes(stato) ? 'Annulla con rimborso' : 'Annulla la richiesta'}
        </button>
      )}
    </div>
  )
}

function CodeForm({
  code,
  setCode,
  valid,
  busy,
  label,
  onSubmit,
}: {
  code: string
  setCode: (v: string) => void
  valid: boolean
  busy: boolean
  label: string
  onSubmit: () => void
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSubmit()
      }}
      className="flex gap-2"
    >
      <input
        className="input text-center text-2xl tracking-[0.5em] font-bold max-w-[10rem]"
        inputMode="numeric"
        maxLength={4}
        placeholder="0000"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
      />
      <button type="submit" disabled={!valid || busy} className="btn-primary text-sm">
        {busy ? '…' : label}
      </button>
    </form>
  )
}
