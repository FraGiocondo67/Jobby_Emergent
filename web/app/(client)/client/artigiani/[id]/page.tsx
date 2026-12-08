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
import { useT } from '@/lib/LanguageContext'
import { apiErrorText, loc, localeTag } from '@/lib/i18n'

const APERTI = ['pubblicata', 'in_matching', 'con_proposte']

export default function ArtigianiDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { user } = useAuth()
  const t = useT()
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
  if (!r) return <p className="text-gray-400">{t('common.loading')}</p>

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
    ? t('artigiani.client.holdNoteCard')
    : t('artigiani.client.holdNoteLf')

  return (
    <div className="space-y-4">
      <Link href="/client/artigiani" className="text-sm text-gray-500 hover:underline">
        {t('req.backToList')}
      </Link>

      <RichiestaSummary r={r} config={config} />

      {error && (
        <p className="text-sm text-red-600">
          {error}
          {error === apiErrorText('artigiani', 'client_payment_method_missing') && (
            <>
              {' '}
              <Link href="/client/pagamenti" className="underline">
                {t('req.goToPayments')}
              </Link>
            </>
          )}
        </p>
      )}

      {/* 1. In attesa di proposte / scelta del professionista */}
      {APERTI.includes(stato) && !r.proposte?.length && (
        <div className="card text-sm text-gray-600">
          {t('req.waitingProposals')}
        </div>
      )}

      {APERTI.includes(stato) && !!r.proposte?.length && (
        <>
          {needsCard && <PaymentMethodCard compact />}
          <div className="card space-y-3">
            <p className="font-semibold">{t('req.proposals')}</p>
            <p className="text-xs text-gray-500">
              {r.modalita === 'diagnosi'
                ? t('artigiani.client.proposalsPriceDiag')
                : t('artigiani.client.proposalsPriceFixed')}
              {holdNote}
            </p>
            {r.proposte.map((p) => (
              <div key={p.provider_id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{p.provider_nome || t('req.professional')}</p>
                    <p className="text-xs text-gray-500 space-x-2">
                      {!!p.provider_rating && <span>★ {Number(p.provider_rating).toFixed(1)}</span>}
                      {p.abilitazione_ok && <span className="text-green-700">{t('artigiani.client.licenseOk')}</span>}
                      {p.tariffa_oraria != null && <span>{t('artigiani.client.perHour', { price: eur(p.tariffa_oraria) })}</span>}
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
                      confirm: t('artigiani.client.confirmChoice', { name: p.provider_nome || t('artigiani.client.thisPro'), price: eur(p.prezzo) }),
                    })
                  }
                  disabled={!!busy}
                  className="btn-primary text-sm"
                >
                  {busy === `confirm-${p.provider_id}` ? t('req.confirming') : t('req.chooseConfirm')}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 2. Confermata: attesa del sopralluogo o dell'intervento */}
      {stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('artigiani.client.proConfirmed')}</p>
          <p className="text-sm text-gray-600">
            {r.modalita === 'diagnosi'
              ? t('artigiani.client.afterDiagnosis')
              : t('artigiani.client.afterFixed')}
          </p>
          {r.modalita === 'paniere' && (
            <CompleteButton busy={busy} onClick={() => act('complete', `/artigiani/richieste/${id}/complete`, { body: { foto_dopo: [] }, confirm: t('artigiani.client.confirmComplete') })} />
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
                {t(isImpresa ? 'artigiani.client.quoteAcceptHold' : 'artigiani.client.quoteAcceptLf', { price: eur(r.preventivo.importo_da_autorizzare) })}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => act('accept', `/artigiani/richieste/${id}/preventivo/accept`, { confirm: t('artigiani.client.confirmAccept') })}
                  disabled={!!busy}
                  className="btn-primary text-sm"
                >
                  {busy === 'accept' ? t('artigiani.client.wait') : t('artigiani.client.acceptQuote')}
                </button>
                <button
                  onClick={() =>
                    act('reject', `/artigiani/richieste/${id}/preventivo/reject`, {
                      confirm: t('artigiani.client.confirmReject'),
                    })
                  }
                  disabled={!!busy}
                  className="text-sm text-red-600 underline px-2"
                >
                  {t('req.reject')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. Lavoro in corso: extra da approvare, completamento */}
      {extraPending.length > 0 && (
        <div className="card space-y-3 border-2 border-jobby-accent/30">
          <p className="font-semibold">{t('artigiani.client.extraRequested')}</p>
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
                  {busy === `extra-${e.id}` ? t('artigiani.client.wait') : t('req.approve')}
                </button>
                <button
                  onClick={() => act(`extra-no-${e.id}`, `/artigiani/richieste/${id}/extra/approve`, { body: { extra_id: e.id, approve: false } })}
                  disabled={!!busy}
                  className="text-xs text-red-600 underline px-2"
                >
                  {t('req.reject')}
                </button>
              </div>
            </div>
          ))}
          {needsCard && <PaymentMethodCard compact />}
        </div>
      )}

      {extraDone.length > 0 && (
        <div className="card space-y-1">
          <p className="font-semibold text-sm">{t('artigiani.client.extras')}</p>
          {extraDone.map((e) => (
            <p key={e.id} className="text-sm flex justify-between gap-3">
              <span>{e.descrizione}</span>
              <span className={e.stato === 'approvato' ? '' : 'line-through text-gray-400'}>
                {eur(e.importo)} · {e.stato === 'approvato' ? t('artigiani.client.approved') : t('artigiani.client.rejected')}
              </span>
            </p>
          ))}
        </div>
      )}

      {stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('artigiani.client.inProgress')}</p>
          <p className="text-sm text-gray-600">{t('artigiani.client.inProgressInfo')}</p>
          <CompleteButton
            busy={busy}
            disabled={extraPending.length > 0}
            onClick={() => act('complete', `/artigiani/richieste/${id}/complete`, { body: { foto_dopo: [] }, confirm: t('artigiani.client.confirmComplete') })}
          />
          {extraPending.length > 0 && <p className="text-xs text-gray-500">{t('artigiani.client.answerExtraFirst')}</p>}
        </div>
      )}

      {/* 5. Chiusura: esito, recensione, garanzia */}
      {(stato === 'completata' || stato === 'recensita') && r.esito && r.esito !== 'preventivo' && (
        <div className="card text-sm text-gray-600">
          {t('artigiani.client.outcome')}{' '}
          <strong>{(() => { const es = config?.esiti.find((e) => e.id === r.esito); return es ? loc(es) : r.esito })()}</strong>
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
          <p className="font-semibold">{t('req.reviewTitle')}</p>
          <Stars value={rating} onChange={setRating} />
          <textarea
            className="input min-h-[80px]"
            placeholder={t('req.commentOptional')}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
          />
          <button type="submit" disabled={!!busy} className="btn-primary text-sm">
            {busy === 'review' ? t('req.sending') : t('req.sendReview')}
          </button>
        </form>
      )}

      {stato === 'recensita' && r.recensione && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('req.yourReview')}</p>
          <Stars value={r.recensione.rating} size="text-xl" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}
        </div>
      )}

      {(stato === 'completata' || stato === 'recensita') && (
        <div className="card space-y-2">
          <p className="font-semibold text-sm">{t('artigiani.client.warranty')}</p>
          {r.garanzia_richiesta ? (
            <p className="text-sm text-gray-600">
              {t('artigiani.client.warrantyOpen', { date: new Date(r.garanzia_richiesta.at).toLocaleDateString(localeTag()) })}
            </p>
          ) : garanziaAperta ? (
            <>
              <p className="text-sm text-gray-600">
                {t('artigiani.client.warrantyUntil', { date: garanziaFino!.toLocaleDateString(localeTag()) })}
              </p>
              <button
                onClick={() =>
                  act('garanzia', `/artigiani/richieste/${id}/garanzia`, {
                    confirm: t('artigiani.client.confirmWarranty'),
                  })
                }
                disabled={!!busy}
                className="text-sm text-jobby-accent underline"
              >
                {busy === 'garanzia' ? t('req.sending') : t('artigiani.client.openWarranty')}
              </button>
            </>
          ) : (
            <p className="text-sm text-gray-500">{t('artigiani.client.warrantyEnded', { days: garanziaGiorni })}</p>
          )}
        </div>
      )}

      {canCancel && (
        <button
          onClick={() =>
            act('cancel', `/artigiani/richieste/${id}/cancel`, {
              confirm: APERTI.includes(stato)
                ? t('req.confirmCancel')
                : t('artigiani.client.confirmCancelConfirmed'),
              after: () => router.push('/client/artigiani'),
            })
          }
          disabled={!!busy}
          className="text-sm text-red-600 underline"
        >
          {t('req.cancelRequest')}
        </button>
      )}
    </div>
  )
}

function CompleteButton({ busy, onClick, disabled }: { busy: string | null; onClick: () => void; disabled?: boolean }) {
  const t = useT()
  return (
    <button onClick={onClick} disabled={!!busy || disabled} className="btn-primary text-sm">
      {busy === 'complete' ? t('artigiani.client.wait') : t('artigiani.client.jobDone')}
    </button>
  )
}
