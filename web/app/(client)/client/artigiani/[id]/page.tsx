'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { ArtConfig, ArtRichiesta, errorMessage, eur } from '@/lib/artigiani'
import RichiestaSummary from '@/components/artigiani/RichiestaSummary'
import PreventivoView from '@/components/artigiani/PreventivoView'
import PaymentMethodCard from '@/components/PaymentMethodCard'
import Stars from '@/components/Stars'

const APERTI = ['pubblicata', 'in_matching', 'con_proposte']

export default function ArtigianiDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { user } = useAuth()
  const [r, setR] = useState<ArtRichiesta | null>(null)
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<ArtRichiesta>(`/artigiani/richieste/${id}`))
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
    api<ArtConfig>('/artigiani/config').then(setConfig).catch(() => {})
  }, [load])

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

  const stato = r.stato ?? ''
  const isImpresa = (r.binario ?? 'impresa') === 'impresa'
  const needsCard = isImpresa && !user?.default_payment_method_id
  const extraPending = r.extra_richieste?.filter((e) => e.stato === 'in_attesa') ?? []
  const extraDone = r.extra_richieste?.filter((e) => e.stato !== 'in_attesa') ?? []
  const garanziaGiorni = config?.garanzia_giorni ?? 30
  const garanziaFino = r.completata_at ? new Date(new Date(r.completata_at).getTime() + garanziaGiorni * 86400000) : null
  const garanziaAperta = !!garanziaFino && garanziaFino.getTime() > Date.now()
  const canCancel = !['completata', 'recensita', 'annullata'].includes(stato)
  const holdNote = isImpresa
    ? 'L’importo viene bloccato sulla tua carta in garanzia e pagato al professionista solo a lavoro concluso.'
    : 'L’importo viene registrato sul tuo Libretto Famiglia.'

  return (
    <div className="space-y-4">
      <Link href="/client/artigiani" className="text-sm text-gray-500 hover:underline">
        ← Le tue richieste
      </Link>

      <RichiestaSummary r={r} config={config} />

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

      {/* 1. In attesa di proposte / scelta del professionista */}
      {APERTI.includes(stato) && !r.proposte?.length && (
        <div className="card text-sm text-gray-600">
          Richiesta inviata ai professionisti in zona. Riceverai una notifica quando arriva una proposta.
        </div>
      )}

      {APERTI.includes(stato) && !!r.proposte?.length && (
        <>
          {needsCard && <PaymentMethodCard compact />}
          <div className="card space-y-3">
            <p className="font-semibold">Proposte ricevute</p>
            <p className="text-xs text-gray-500">
              {r.modalita === 'diagnosi'
                ? 'Il prezzo è il diritto di chiamata per il sopralluogo. '
                : 'Il prezzo è quello dell’intervento scelto. '}
              {holdNote}
            </p>
            {r.proposte.map((p) => (
              <div key={p.provider_id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{p.provider_nome || 'Professionista'}</p>
                    <p className="text-xs text-gray-500 space-x-2">
                      {!!p.provider_rating && <span>★ {Number(p.provider_rating).toFixed(1)}</span>}
                      {p.abilitazione_ok && <span className="text-green-700">✓ Abilitazione verificata</span>}
                      {p.tariffa_oraria != null && <span>{eur(p.tariffa_oraria)}/h</span>}
                      {p.tempi_tipici && <span>{p.tempi_tipici}</span>}
                    </p>
                  </div>
                  <p className="text-lg font-bold text-jobby-navy">{eur(p.prezzo)}</p>
                </div>
                {p.message && <p className="text-sm text-gray-600 italic">“{p.message}”</p>}
                <button
                  onClick={() =>
                    act(`confirm-${p.provider_id}`, `/artigiani/richieste/${id}/confirm`, {
                      body: { provider_id: p.provider_id },
                      confirm: `Confermare ${p.provider_nome || 'questo professionista'} per ${eur(p.prezzo)}?`,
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

      {/* 2. Confermata: attesa del sopralluogo o dell'intervento */}
      {stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="font-semibold">Professionista confermato</p>
          <p className="text-sm text-gray-600">
            {r.modalita === 'diagnosi'
              ? 'Dopo il sopralluogo il tecnico chiuderà la chiamata oppure ti invierà un preventivo da valutare qui.'
              : 'A lavoro finito tu o il professionista potete segnarlo come completato.'}
          </p>
          {r.modalita === 'paniere' && (
            <CompleteButton busy={busy} onClick={() => act('complete', `/artigiani/richieste/${id}/complete`, { body: { foto_dopo: [] }, confirm: 'Confermi che il lavoro è stato completato? Il pagamento verrà liberato al professionista.' })} />
          )}
        </div>
      )}

      {/* 3. Preventivo da accettare/rifiutare */}
      {r.preventivo && (
        <div className="card space-y-3">
          <PreventivoView p={r.preventivo} />
          {stato === 'preventivo_inviato' && r.preventivo.stato === 'in_attesa' && (
            <>
              {needsCard && <PaymentMethodCard compact />}
              <p className="text-xs text-gray-500">
                Se accetti, {eur(r.preventivo.importo_da_autorizzare)} {isImpresa ? 'vengono bloccati in garanzia' : 'vengono registrati sul Libretto Famiglia'}. Se rifiuti, la richiesta si chiude e resta dovuto solo il diritto di chiamata.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => act('accept', `/artigiani/richieste/${id}/preventivo/accept`, { confirm: 'Accettare il preventivo?' })}
                  disabled={!!busy}
                  className="btn-primary text-sm"
                >
                  {busy === 'accept' ? 'Attendi…' : 'Accetta preventivo'}
                </button>
                <button
                  onClick={() =>
                    act('reject', `/artigiani/richieste/${id}/preventivo/reject`, {
                      confirm: 'Rifiutare il preventivo? La richiesta verrà chiusa e il diritto di chiamata pagato al tecnico.',
                    })
                  }
                  disabled={!!busy}
                  className="text-sm text-red-600 underline px-2"
                >
                  Rifiuta
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. Lavoro in corso: extra da approvare, completamento */}
      {extraPending.length > 0 && (
        <div className="card space-y-3 border-2 border-jobby-accent/30">
          <p className="font-semibold">Il tecnico chiede un extra</p>
          {extraPending.map((e) => (
            <div key={e.id} className="border rounded-lg p-3 space-y-2">
              <div className="flex justify-between gap-3">
                <p className="text-sm">{e.descrizione}</p>
                <p className="font-bold">{eur(e.importo)}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => act(`extra-${e.id}`, `/artigiani/richieste/${id}/extra/approve`, { body: { extra_id: e.id, approve: true } })}
                  disabled={!!busy}
                  className="btn-primary text-xs"
                >
                  {busy === `extra-${e.id}` ? 'Attendi…' : 'Approva'}
                </button>
                <button
                  onClick={() => act(`extra-no-${e.id}`, `/artigiani/richieste/${id}/extra/approve`, { body: { extra_id: e.id, approve: false } })}
                  disabled={!!busy}
                  className="text-xs text-red-600 underline px-2"
                >
                  Rifiuta
                </button>
              </div>
            </div>
          ))}
          {needsCard && <PaymentMethodCard compact />}
        </div>
      )}

      {extraDone.length > 0 && (
        <div className="card space-y-1">
          <p className="font-semibold text-sm">Extra</p>
          {extraDone.map((e) => (
            <p key={e.id} className="text-sm flex justify-between gap-3">
              <span>{e.descrizione}</span>
              <span className={e.stato === 'approvato' ? '' : 'line-through text-gray-400'}>
                {eur(e.importo)} · {e.stato === 'approvato' ? 'approvato' : 'rifiutato'}
              </span>
            </p>
          ))}
        </div>
      )}

      {stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">Lavoro in corso</p>
          <p className="text-sm text-gray-600">Quando il lavoro è finito, segnalo come completato per liberare il pagamento.</p>
          <CompleteButton
            busy={busy}
            disabled={extraPending.length > 0}
            onClick={() => act('complete', `/artigiani/richieste/${id}/complete`, { body: { foto_dopo: [] }, confirm: 'Confermi che il lavoro è stato completato? Il pagamento verrà liberato al professionista.' })}
          />
          {extraPending.length > 0 && <p className="text-xs text-gray-500">Prima rispondi alla richiesta di extra.</p>}
        </div>
      )}

      {/* 5. Chiusura: esito, recensione, garanzia */}
      {(stato === 'completata' || stato === 'recensita') && r.esito && r.esito !== 'preventivo' && (
        <div className="card text-sm text-gray-600">
          Esito del sopralluogo: <strong>{config?.esiti.find((e) => e.id === r.esito)?.it ?? r.esito}</strong>
        </div>
      )}

      {stato === 'completata' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            act('review', `/artigiani/richieste/${id}/review`, { body: { rating, comment } })
          }}
          className="card space-y-3"
        >
          <p className="font-semibold">Com’è andata? Lascia una recensione</p>
          <Stars value={rating} onChange={setRating} />
          <textarea
            className="input min-h-[80px]"
            placeholder="Commento (facoltativo)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
          />
          <button type="submit" disabled={!!busy} className="btn-primary text-sm">
            {busy === 'review' ? 'Invio…' : 'Invia recensione'}
          </button>
        </form>
      )}

      {stato === 'recensita' && r.recensione && (
        <div className="card space-y-2">
          <p className="font-semibold">La tua recensione</p>
          <Stars value={r.recensione.rating} size="text-xl" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}
        </div>
      )}

      {(stato === 'completata' || stato === 'recensita') && (
        <div className="card space-y-2">
          <p className="font-semibold text-sm">Garanzia</p>
          {r.garanzia_richiesta ? (
            <p className="text-sm text-gray-600">
              Richiesta di garanzia aperta il {new Date(r.garanzia_richiesta.at).toLocaleDateString('it-IT')}. Il
              team JOBBY ti contatterà.
            </p>
          ) : garanziaAperta ? (
            <>
              <p className="text-sm text-gray-600">
                Problemi con il lavoro? Puoi aprire una richiesta di garanzia fino al{' '}
                {garanziaFino!.toLocaleDateString('it-IT')}.
              </p>
              <button
                onClick={() =>
                  act('garanzia', `/artigiani/richieste/${id}/garanzia`, {
                    confirm: 'Aprire una richiesta di garanzia? Il professionista e il team JOBBY verranno avvisati.',
                  })
                }
                disabled={!!busy}
                className="text-sm text-jobby-accent underline"
              >
                {busy === 'garanzia' ? 'Invio…' : 'Apri richiesta di garanzia'}
              </button>
            </>
          ) : (
            <p className="text-sm text-gray-500">Il periodo di garanzia ({garanziaGiorni} giorni) è terminato.</p>
          )}
        </div>
      )}

      {canCancel && (
        <button
          onClick={() =>
            act('cancel', `/artigiani/richieste/${id}/cancel`, {
              confirm: APERTI.includes(stato)
                ? 'Annullare questa richiesta?'
                : 'Annullare? Il professionista è già confermato: potrebbe essere trattenuta una parte dell’importo in base all’anticipo con cui annulli.',
              after: () => router.push('/client/artigiani'),
            })
          }
          disabled={!!busy}
          className="text-sm text-red-600 underline"
        >
          Annulla richiesta
        </button>
      )}
    </div>
  )
}

function CompleteButton({ busy, onClick, disabled }: { busy: string | null; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={!!busy || disabled} className="btn-primary text-sm">
      {busy === 'complete' ? 'Attendi…' : 'Lavoro completato'}
    </button>
  )
}
