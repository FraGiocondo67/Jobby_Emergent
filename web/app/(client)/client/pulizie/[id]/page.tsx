'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { RichiestaDetail, errorMessage, statoLabel } from '@/lib/pulizie'
import DeliveryQR from '@/components/DeliveryQR'
import Stars from '@/components/Stars'
import { useT } from '@/lib/LanguageContext'
import { localeTag } from '@/lib/i18n'

export default function PulizieDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useT()
  const [r, setR] = useState<RichiestaDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<RichiestaDetail>(`/pulizie/richieste/${id}`))
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  async function handleCancel() {
    if (!confirm(t('req.confirmCancel'))) return
    setBusy(true)
    try {
      await api(`/pulizie/richieste/${id}/cancel`, { method: 'POST' })
      router.push('/client/pulizie')
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  async function handleConfirm(providerId: string) {
    if (!confirm(t('pulizie.client.confirmPro'))) return
    setConfirmingId(providerId)
    setError(null)
    try {
      await api(`/pulizie/richieste/${id}/confirm`, { method: 'POST', body: { provider_id: providerId } })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setConfirmingId(null)
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api(`/pulizie/richieste/${id}/review`, { method: 'POST', body: { rating, comment } })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loadError) return <p className="text-sm text-red-600">{loadError}</p>
  if (!r) return <p className="text-gray-400">{t('common.loading')}</p>

  const stato = r.stato ?? ''
  const canCancel = !!stato && !['completata', 'recensita', 'annullata'].includes(stato) && !r.conferma_pending

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('pulizie.client.detailTitle')}</h1>

      <div className="card space-y-2">
        <p>
          <span className="text-gray-500">{t('req.address')}:</span> {r.indirizzo || '—'}
        </p>
        <p>
          <span className="text-gray-500">{t('req.dateTimeShort')}:</span>{' '}
          {r.data_ora ? new Date(r.data_ora).toLocaleString(localeTag()) : '—'}
        </p>
        <p>
          <span className="text-gray-500">{t('req.status')}:</span> {statoLabel(stato, r.conferma_pending)}
        </p>
        {typeof r.prezzo_finale === 'number' && (
          <p>
            <span className="text-gray-500">{t('req.agreedPrice')}:</span> €{r.prezzo_finale.toFixed(2)}
          </p>
        )}
        {r.note && (
          <p>
            <span className="text-gray-500">{t('req.notes')}:</span> {r.note}
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!!r.proposte?.length && !r.provider_scelto && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('req.proposals')}</p>
          {r.proposte.map((p) => (
            <div key={p.provider_id} className="flex items-center justify-between border-b last:border-0 py-2">
              <span>{p.provider_nome || p.provider_id}</span>
              <div className="flex items-center gap-3">
                <span className="font-medium">€{p.price?.toFixed?.(2) ?? p.price}</span>
                <button
                  onClick={() => handleConfirm(p.provider_id)}
                  disabled={confirmingId === p.provider_id}
                  className="btn-primary text-xs"
                >
                  {confirmingId === p.provider_id ? t('req.confirming') : t('req.confirm')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {stato === 'confermata' && (
        <div className="card text-sm text-gray-600">{t('pulizie.client.confirmedInfo')}</div>
      )}
      {stato === 'in_corso' && !r.conferma_pending && (
        <div className="card text-sm text-gray-600">{t('pulizie.client.inProgressInfo')}</div>
      )}

      {r.conferma_pending && <DeliveryQR refId={id} onReleased={load} />}

      {stato === 'completata' && (
        <form onSubmit={handleReview} className="card space-y-3">
          <p className="font-semibold">{t('req.reviewTitle')}</p>
          <Stars value={rating} onChange={setRating} />
          <textarea
            className="input min-h-[80px]"
            placeholder={t('req.commentOptional')}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
          />
          <button type="submit" disabled={busy} className="btn-primary text-sm">
            {busy ? t('req.sending') : t('req.sendReview')}
          </button>
        </form>
      )}

      {stato === 'recensita' && r.recensione && <ReviewCard recensione={r.recensione} />}

      {canCancel && (
        <button onClick={handleCancel} disabled={busy} className="text-sm text-red-600 underline">
          {t('req.cancelRequest')}
        </button>
      )}
    </div>
  )
}

function ReviewCard({ recensione }: { recensione: NonNullable<RichiestaDetail['recensione']> }) {
  const t = useT()
  return (
    <div className="card space-y-2">
      <p className="font-semibold">{t('req.yourReview')}</p>
      <Stars value={recensione.rating} size="text-xl" />
      {recensione.comment && <p className="text-sm text-gray-700">{recensione.comment}</p>}
      {recensione.reply && (
        <div className="border-l-4 border-jobby-accent/40 pl-3 mt-2">
          <p className="text-xs text-gray-500">{t('req.proReply')}</p>
          <p className="text-sm text-gray-700">{recensione.reply}</p>
        </div>
      )}
    </div>
  )
}
