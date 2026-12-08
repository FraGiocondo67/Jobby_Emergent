'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { RichiestaDetail, errorMessage, statoLabel } from '@/lib/pulizie'
import DeliveryConfirm from '@/components/DeliveryConfirm'
import Stars from '@/components/Stars'
import { useT } from '@/lib/LanguageContext'
import { localeTag } from '@/lib/i18n'

export default function ProviderLavoroPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const t = useT()
  const [r, setR] = useState<RichiestaDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState('')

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

  async function act(path: string, confirmText?: string, body?: unknown) {
    if (confirmText && !confirm(confirmText)) return
    setBusy(true)
    setError(null)
    try {
      await api(path, { method: 'POST', body })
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
  const isMine = !!user && r.provider_scelto === user.id

  return (
    <div className="space-y-4">
      <Link href="/provider/pulizie/lavori" className="text-sm text-gray-500 hover:underline">
        {t('provider.job.backToJobs')}
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.pul.detailTitle')}</h1>

      <div className="card space-y-2">
        <p>
          <span className="text-gray-500">{t('provider.job.dateTime')}</span>{' '}
          {r.data_ora ? new Date(r.data_ora).toLocaleString(localeTag()) : '—'}
        </p>
        <p>
          <span className="text-gray-500">{t('provider.job.status')}</span> {statoLabel(stato, r.conferma_pending)}
        </p>
        {typeof r.prezzo_finale === 'number' && (
          <p>
            <span className="text-gray-500">{t('provider.job.agreedPrice')}</span> €{r.prezzo_finale.toFixed(2)}
          </p>
        )}
        {r.note && (
          <p>
            <span className="text-gray-500">{t('provider.job.notes')}</span> {r.note}
          </p>
        )}
      </div>

      {!isMine && (
        <p className="text-sm text-gray-500">{t('provider.job.notAssigned')}</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {isMine && stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="text-sm text-gray-600">{t('provider.pul.startHint')}</p>
          <button
            onClick={() => act(`/pulizie/richieste/${id}/start`, t('provider.pul.confirmStart'))}
            disabled={busy}
            className="btn-primary text-sm"
          >
            {busy ? t('provider.job.wait') : t('provider.pul.start')}
          </button>
        </div>
      )}

      {isMine && stato === 'in_corso' && !r.conferma_pending && (
        <div className="card space-y-2">
          <p className="text-sm text-gray-600">
            {t('provider.pul.doneHint')}
          </p>
          <button
            onClick={() => act(`/pulizie/richieste/${id}/complete`, t('provider.pul.confirmDone'))}
            disabled={busy}
            className="btn-primary text-sm"
          >
            {busy ? t('provider.job.wait') : t('provider.pul.done')}
          </button>
        </div>
      )}

      {isMine && r.conferma_pending && <DeliveryConfirm refId={id} onConfirmed={load} />}

      {isMine && stato === 'completata' && (
        <div className="card text-sm text-gray-600">
          {t('provider.pul.paidOut')}
        </div>
      )}

      {stato === 'recensita' && r.recensione && (
        <div className="card space-y-3">
          <p className="font-semibold">{t('provider.job.clientReview')}</p>
          <Stars value={r.recensione.rating} size="text-xl" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}

          {r.recensione.reply ? (
            <div className="border-l-4 border-jobby-accent/40 pl-3">
              <p className="text-xs text-gray-500">{t('provider.job.yourReply')}</p>
              <p className="text-sm text-gray-700">{r.recensione.reply}</p>
            </div>
          ) : (
            isMine && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  act(`/pulizie/richieste/${id}/review/reply`, undefined, { reply })
                }}
                className="space-y-2"
              >
                <textarea
                  className="input min-h-[70px]"
                  placeholder={t('provider.job.replyPh')}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  maxLength={1000}
                />
                <button type="submit" disabled={busy || !reply.trim()} className="btn-primary text-sm">
                  {busy ? t('provider.job.sending') : t('provider.job.sendReply')}
                </button>
              </form>
            )
          )}
        </div>
      )}
    </div>
  )
}
