'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { APERTI, ATTIVI, Breakdown, BsConfigOptions, BsRichiesta, errorMessage, eur } from '@/lib/babysitting'
import BsSummary from '@/components/babysitting/BsSummary'
import EmergencyButton from '@/components/babysitting/EmergencyButton'
import Stars from '@/components/Stars'

export default function BsProviderDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [r, setR] = useState<BsRichiesta | null>(null)
  const [cfg, setCfg] = useState<BsConfigOptions | null>(null)
  const [myPrice, setMyPrice] = useState<Breakdown | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [declined, setDeclined] = useState(false)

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
    // Il prezzo calcolato col MIO listino arriva solo dalla lista "in arrivo".
    api<BsRichiesta[]>('/babysitting/incoming')
      .then((rows) => setMyPrice(rows.find((x) => x.richiesta_id === id)?.price ?? null))
      .catch(() => {})
  }, [load, id])

  const stato = r?.stato ?? ''
  const isChosen = !!user && r?.provider_scelto === user.id
  // Servizio attivo: aggiorna da solo (codici confermati, bambino aggiunto, annullamento).
  const waiting = isChosen && ATTIVI.includes(stato)
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [waiting, load])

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
  if (!r || !user) return <p className="text-gray-400">Caricamento…</p>

  const mine = r.proposte?.find((p) => p.provider_id === user.id)
  const assignedToOther = !!r.provider_scelto && !isChosen

  return (
    <div className="space-y-4">
      <Link href={isChosen ? '/provider/babysitting/lavori' : '/provider/babysitting/incoming'} className="text-sm text-gray-500 hover:underline">
        ← {isChosen ? 'I miei lavori' : 'Richieste in arrivo'}
      </Link>

      <BsSummary r={r} cfg={cfg} />
      {!isChosen && (
        <p className="text-xs text-gray-500">
          Indirizzo e dettagli dei bambini diventano visibili se la famiglia ti conferma.
        </p>
      )}

      {isChosen && ATTIVI.includes(stato) && <EmergencyButton rid={id} showParent />}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {assignedToOther && <div className="card text-sm text-gray-600">La famiglia ha scelto un’altra babysitter.</div>}

      {/* 1. Proposta */}
      {APERTI.includes(stato) && !r.provider_scelto && (
        <div className="card space-y-3">
          {declined ? (
            <p className="text-sm text-gray-600">Hai rifiutato questa richiesta.</p>
          ) : mine ? (
            <>
              <p className="font-semibold">Proposta inviata</p>
              <p className="text-sm">
                Prezzo per la famiglia: <strong>{eur(mine.price)}</strong>
              </p>
              {mine.message && <p className="text-sm italic text-gray-600">“{mine.message}”</p>}
              <p className="text-xs text-gray-500">Riceverai una notifica se la famiglia ti sceglie.</p>
            </>
          ) : (
            <>
              <p className="font-semibold">Sei disponibile?</p>
              {myPrice && (
                <div className="text-sm space-y-0.5">
                  <p className="flex justify-between">
                    <span className="text-gray-500">Prezzo per la famiglia (col tuo listino)</span>
                    <strong>{eur(myPrice.total_client)}</strong>
                  </p>
                  <p className="flex justify-between text-gray-500">
                    <span>Compenso lavoro</span>
                    <span>{eur(myPrice.lf_netto_lavoratrice ?? myPrice.work_total)}</span>
                  </p>
                </div>
              )}
              <textarea
                className="input"
                rows={2}
                placeholder="Messaggio per la famiglia (facoltativo)"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => act('propose', `/babysitting/richieste/${id}/propose`, { body: { accept: true, message } })}
                  disabled={!!busy}
                  className="btn-primary text-sm"
                >
                  {busy === 'propose' ? 'Invio…' : 'Mi propongo'}
                </button>
                <button
                  onClick={() =>
                    act('decline', `/babysitting/richieste/${id}/propose`, {
                      body: { accept: false, message: '' },
                      confirm: 'Rifiutare questa richiesta?',
                      after: () => setDeclined(true),
                    })
                  }
                  disabled={!!busy}
                  className="text-sm text-gray-500 px-3"
                >
                  Rifiuta
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 2. Incontro conoscitivo */}
      {isChosen && stato === 'confermata' && r.incontro && (
        <div className="card space-y-2 text-sm">
          <p className="font-semibold">Incontro conoscitivo</p>
          <p>
            {r.incontro.mode === 'video' ? '📹 Videochiamata' : '🤝 Di persona'}
            {r.incontro.slot && ` · ${r.incontro.slot}`}
          </p>
          {r.incontro.link && (
            <a href={r.incontro.link} target="_blank" rel="noopener noreferrer" className="btn-primary inline-block text-sm">
              Apri la videochiamata
            </a>
          )}
        </div>
      )}

      {/* 3. Codice inizio */}
      {isChosen && stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="font-semibold">Inizio del servizio</p>
          {r.inizio?.provider_at ? (
            <BigCode code={r.inizio.code} hint="Comunica questo codice alla famiglia: lo inserisce per confermare l’inizio." />
          ) : (
            <>
              <p className="text-sm text-gray-600">Quando arrivi, genera il codice di inizio e comunicalo alla famiglia.</p>
              <button
                onClick={() => act('inizio', `/babysitting/richieste/${id}/inizio`, { confirm: 'Sei arrivata/o dalla famiglia?' })}
                disabled={!!busy}
                className="btn-primary text-sm"
              >
                {busy === 'inizio' ? '…' : 'Sono arrivata/o — genera codice'}
              </button>
            </>
          )}
        </div>
      )}

      {/* 4. Codice fine */}
      {isChosen && stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">Fine del servizio</p>
          {r.fine?.provider_at ? (
            <BigCode code={r.fine.code} hint="Comunica questo codice alla famiglia: confermandolo il pagamento viene liberato." />
          ) : (
            <>
              <p className="text-sm text-gray-600">Servizio in corso. A fine servizio genera il codice di fine.</p>
              <button
                onClick={() => act('fine', `/babysitting/richieste/${id}/fine`, { confirm: 'Hai finito il servizio?' })}
                disabled={!!busy}
                className="btn-primary text-sm"
              >
                {busy === 'fine' ? '…' : 'Fine servizio — genera codice'}
              </button>
            </>
          )}
        </div>
      )}

      {/* 5. Bambino aggiuntivo */}
      {isChosen && r.add_child_request?.stato === 'richiesto' && (
        <div className="card border-2 border-jobby-accent space-y-2">
          <p className="font-semibold">La famiglia chiede di aggiungere un bambino</p>
          <p className="text-xs text-gray-500">
            Se accetti, il supplemento per bambino del tuo listino viene addebitato subito alla famiglia.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => act('add-yes', `/babysitting/richieste/${id}/add-child/decision`, { body: { accept: true } })}
              disabled={!!busy}
              className="btn-primary text-sm"
            >
              {busy === 'add-yes' ? '…' : 'Accetto'}
            </button>
            <button
              onClick={() => act('add-no', `/babysitting/richieste/${id}/add-child/decision`, { body: { accept: false } })}
              disabled={!!busy}
              className="text-sm text-gray-500 px-3"
            >
              Rifiuto
            </button>
          </div>
        </div>
      )}

      {/* 6. Chiusura */}
      {isChosen && stato === 'completata' && (
        <div className="card text-sm text-gray-600">Servizio completato. In attesa della recensione della famiglia.</div>
      )}
      {isChosen && r.recensione && (
        <div className="card space-y-1">
          <p className="font-semibold">Recensione della famiglia</p>
          <Stars value={r.recensione.rating} size="text-lg" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}
        </div>
      )}
    </div>
  )
}

function BigCode({ code, hint }: { code?: string; hint: string }) {
  return (
    <div className="text-center space-y-1">
      <p className="text-4xl font-bold tracking-[0.4em] text-jobby-accent">{code ?? '----'}</p>
      <p className="text-xs text-gray-500">{hint}</p>
    </div>
  )
}
