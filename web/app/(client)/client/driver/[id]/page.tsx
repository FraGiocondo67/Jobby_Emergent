'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import PaymentMethodCard from '@/components/PaymentMethodCard'
import Stars from '@/components/Stars'
import {
  DriverConfig,
  DriverRichiesta,
  EXTRA_LABEL,
  STATI_APERTI,
  cancellationPreview,
  errorMessage,
  eur,
  quando,
  statoLabel,
} from '@/lib/driver'
import { useT } from '@/lib/LanguageContext'
import { apiErrorText, loc, tt } from '@/lib/i18n'

const CHIUSI = ['completata', 'recensita', 'annullata']

/** Polling: ogni 10 s durante la corsa (posizione del driver), ogni 30 s
 * mentre si aspetta qualcosa dal driver; nessun polling a corsa chiusa. */
function pollMs(stato: string): number | null {
  if (stato === 'in_corso') return 10000
  if (STATI_APERTI.includes(stato) || stato === 'confermata' || stato === 'in_pagamento') return 30000
  return null
}

function mapUrl(lat: number, lng: number) {
  const d = 0.01
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`
}

function secondsAgo(iso?: string): string {
  if (!iso) return ''
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  return s < 60 ? tt('driver.client.secAgo', { n: s }) : tt('driver.client.minAgo', { n: Math.round(s / 60) })
}

export default function DriverDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const t = useT()
  const [r, setR] = useState<DriverRichiesta | null>(null)
  const [config, setConfig] = useState<DriverConfig | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<DriverRichiesta>(`/driver/richieste/${id}`))
      setLoadError(null)
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
    api<DriverConfig>('/driver/config').then(setConfig).catch(() => {})
  }, [load])

  const stato = r?.stato ?? ''
  useEffect(() => {
    const ms = pollMs(stato)
    if (!ms) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, ms)
    return () => clearInterval(timer)
  }, [stato, load])

  async function act<T = unknown>(key: string, path: string, opts: { body?: unknown; confirm?: string } = {}): Promise<T | null> {
    if (opts.confirm && !window.confirm(opts.confirm)) return null
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      const out = await api<T>(path, { method: 'POST', body: opts.body })
      await load()
      return out
    } catch (err) {
      setError(errorMessage(err))
      return null
    } finally {
      setBusy(null)
    }
  }

  if (loadError && !r) return <p className="text-sm text-red-600">{loadError}</p>
  if (!r) return <p className="text-gray-400">{t('common.loading')}</p>

  const isTaxi = r.tipo === 'taxi'
  const needsCard = !user?.default_payment_method_id
  const classe = config?.vehicle_classes.find((c) => c.id === r.classe)
  const motivo = (mid: string) => {
    const m = config?.ritocco_motivi.find((x) => x.id === mid)
    return m ? loc(m) : mid
  }
  const specialLabel = (sid: string) => {
    const x = config?.special_needs.find((y) => y.id === sid)
    return x ? loc(x) : sid
  }
  const scelto = r.proposte?.find((p) => p.provider_id === r.provider_scelto)
  const extraPending = r.extra?.filter((e) => e.stato === 'pending') ?? []
  const extraDone = r.extra?.filter((e) => e.stato !== 'pending') ?? []
  const held = r.pagamento?.stato === 'held'
  const bloccato = r.pagamento?.totale_bloccato ?? 0
  const canCancel = !CHIUSI.includes(stato) && stato !== 'in_pagamento'

  async function cancel() {
    let msg = t('driver.client.confirmCancel')
    if (held && r) {
      const prev = cancellationPreview(r.pickup_at, bloccato, config?.cancellation)
      msg +=
        '\n\n' +
        t('driver.client.cancellingBand', { band: prev.band }) +
        '\n' +
        (prev.refundPct === 100
          ? t('driver.client.fullRefund', { price: eur(prev.refund) })
          : prev.refundPct === 0
            ? t('driver.client.noRefund', { price: eur(prev.charge) })
            : t('driver.client.partialRefund', { refund: eur(prev.refund), pct: prev.refundPct, charge: eur(prev.charge) }))
    } else {
      msg += '\n\n' + t('driver.client.nothingHeld')
    }
    const out = await act<{ settlement?: { refund_amount: number; indennizzo: number } | null }>('cancel', `/driver/richieste/${id}/cancel`, {
      confirm: msg,
    })
    if (out?.settlement) {
      setNotice(t('driver.client.cancelledSettlement', { refund: eur(out.settlement.refund_amount), fee: eur(out.settlement.indennizzo) }))
    } else if (out) {
      setNotice(t('driver.client.cancelled'))
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/client/driver" className="text-sm text-gray-500 hover:underline">
        {t('driver.client.backToList')}
      </Link>

      {/* Riepilogo */}
      <div className="card space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-lg">
              {isTaxi ? '🚕 TAXI' : '🚘 NCC'} · {classe ? `${classe.icon} ${loc(classe)}` : r.classe}
            </p>
            <p className="text-sm text-gray-600">{quando(r.pickup_at)}</p>
          </div>
          <span className="text-sm font-medium text-jobby-accent">{statoLabel(stato)}</span>
        </div>
        <p className="text-sm">
          <span className="text-gray-500">{t('driver.client.fromShort')}</span>
          {r.partenza?.label}
          <br />
          <span className="text-gray-500">{t('driver.client.toShort')}</span>
          {r.destinazione?.label}
        </p>
        <p className="text-xs text-gray-500">
          ~{r.route?.distance_km} km · {r.route?.duration_min} min ·{' '}
          {r.passeggeri === 1 ? t('driver.client.passengersOne') : t('driver.client.passengersMany', { n: r.passeggeri })}
          {r.bagagli ? t('driver.client.bags', { n: r.bagagli }) : ''}
          {r.flight_number ? t('driver.client.flightV', { v: r.flight_number }) : ''}
        </p>
        {r.ritorno && <p className="text-xs text-gray-500">{t('driver.client.returnV', { v: quando(r.ritorno.pickup_at) })}</p>}
        {r.passeggero && (
          <p className="text-xs text-gray-500">
            {t('driver.client.passengerV', { name: r.passeggero.nome, tel: r.passeggero.tel })}
          </p>
        )}
        {r.minore && <p className="text-xs text-amber-700">{t('driver.client.minorRecorded')}</p>}
        {!!r.special?.length && <p className="text-xs text-gray-500">{t('driver.client.needsV', { v: r.special.map(specialLabel).join(', ') })}</p>}
        {r.note && <p className="text-sm text-gray-600 italic">“{r.note}”</p>}
        <p className="text-sm">
          {typeof r.prezzo_finale === 'number' ? (
            <>
              <span className="text-gray-500">{isTaxi ? t('driver.client.meter') : t('driver.client.price')}</span>
              <strong>{eur(r.prezzo_finale)}</strong>
            </>
          ) : isTaxi ? (
            <>
              <span className="text-gray-500">{t('driver.client.estimateColon')}</span>
              <strong>{eur(r.taxi_estimate)}</strong>
              <span className="text-xs text-gray-500">{t('driver.client.meterDecides')}</span>
            </>
          ) : null}
          {held && bloccato > 0 && <span className="text-xs text-gray-500">{t('driver.client.heldV', { price: eur(bloccato) })}</span>}
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-600">
          {error}
          {error === apiErrorText('driver', 'client_payment_method_missing') && (
            <>
              {' '}
              <Link href="/client/pagamenti" className="underline">
                {t('req.goToPayments')}
              </Link>
            </>
          )}
        </p>
      )}
      {notice && <p className="text-sm text-green-700">{notice}</p>}

      {/* 1. In attesa / proposte */}
      {STATI_APERTI.includes(stato) && !r.proposte?.length && (
        <div className="card text-sm text-gray-600">
          {r.provider_invitati?.length
            ? t('driver.client.sentTo', { n: r.provider_invitati.length })
            : t('driver.client.noneCompatible')}
          {r.scade_at && <span className="block text-xs text-gray-400 mt-1">{t('driver.client.openUntil', { v: quando(r.scade_at) })}</span>}
        </div>
      )}

      {STATI_APERTI.includes(stato) && !!r.proposte?.length && (
        <>
          {needsCard && <PaymentMethodCard compact />}
          <div className="card space-y-3">
            <p className="font-semibold">{t('req.proposals')}</p>
            <p className="text-xs text-gray-500">
              {isTaxi
                ? t('driver.client.taxiConfirmInfo')
                : t('driver.client.nccConfirmInfo')}
            </p>
            {r.proposte.map((p) => (
              <div key={p.provider_id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{p.provider_nome || t('driver.client.driver')}</p>
                    <p className="text-xs text-gray-500 space-x-2">
                      {!!p.provider_rating && <span>★ {Number(p.provider_rating).toFixed(1)}</span>}
                      {p.vehicle?.modello && <span>{p.vehicle.modello}</span>}
                      {p.vehicle?.posti && <span>{t('driver.client.seats', { n: p.vehicle.posti })}</span>}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-jobby-navy">
                      {p.is_estimate ? t('driver.client.estPrefix') : ''}
                      {eur(p.prezzo)}
                    </p>
                    {p.ritocco && (
                      <p className="text-xs text-amber-700">
                        +{eur(p.ritocco.delta)} · {motivo(p.ritocco.motivo)}
                      </p>
                    )}
                  </div>
                </div>
                {p.message && <p className="text-sm text-gray-600 italic">“{p.message}”</p>}
                <button
                  onClick={() =>
                    act(`confirm-${p.provider_id}`, `/driver/richieste/${id}/confirm`, {
                      body: { provider_id: p.provider_id },
                      confirm: isTaxi
                        ? t('driver.client.confirmTaxi', { name: p.provider_nome || t('driver.client.thisDriver'), price: eur(p.prezzo) })
                        : t('driver.client.confirmNcc', { name: p.provider_nome || t('driver.client.thisDriver'), price: eur(p.prezzo) }),
                    })
                  }
                  disabled={!!busy || (!isTaxi && needsCard)}
                  className="btn-primary text-sm"
                >
                  {busy === `confirm-${p.provider_id}` ? t('req.confirming') : t('req.chooseConfirm')}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 2. Confermata / in corso */}
      {['confermata', 'in_corso', 'in_pagamento', 'completata', 'recensita'].includes(stato) && scelto && (
        <div className="card space-y-1 text-sm">
          <p className="font-semibold">{t('driver.client.yourDriver')}</p>
          <p>
            {scelto.provider_nome || t('driver.client.driver')}
            {scelto.vehicle?.modello ? ` · ${scelto.vehicle.modello}` : ''}
            {scelto.vehicle?.targa ? t('driver.client.plate', { v: scelto.vehicle.targa }) : ''}
          </p>
          {stato === 'confermata' && <p className="text-gray-500">{t('driver.client.notifyDeparture')}</p>}
        </div>
      )}

      {stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('driver.client.rideInProgress')}</p>
          {r.tracking?.lat != null && r.tracking?.lng != null ? (
            <>
              <iframe
                key={`${r.tracking.lat},${r.tracking.lng}`}
                title={t('driver.client.driverPosition')}
                src={mapUrl(r.tracking.lat, r.tracking.lng)}
                className="h-64 w-full rounded border-0"
              />
              <p className="text-xs text-gray-500">
                {t('driver.client.positionUpdated', { ago: secondsAgo(r.tracking.updated_at) })}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500">{t('driver.client.positionSoon')}</p>
          )}
        </div>
      )}

      {/* Extra */}
      {extraPending.length > 0 && (
        <div className="card space-y-3 border border-amber-200">
          <p className="font-semibold">{t('driver.client.extrasToApprove')}</p>
          <p className="text-xs text-gray-500">{t('driver.client.extrasHold')}</p>
          {extraPending.map((e) => (
            <div key={e.extra_id} className="flex flex-wrap items-center justify-between gap-2 border rounded-lg p-3">
              <div>
                <p className="font-medium">
                  {EXTRA_LABEL[e.tipo] ?? e.tipo} · {eur(e.importo)}
                </p>
                {e.motivo && <p className="text-xs text-gray-500">{e.motivo}</p>}
              </div>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border px-3 py-1.5 text-sm"
                  disabled={!!busy}
                  onClick={() =>
                    act(`rej-${e.extra_id}`, `/driver/richieste/${id}/extra/approve`, {
                      body: { extra_id: e.extra_id, approve: false },
                      confirm: t('driver.client.confirmRejectExtra'),
                    })
                  }
                >
                  {t('req.reject')}
                </button>
                <button
                  className="btn-primary text-sm"
                  disabled={!!busy || needsCard}
                  onClick={() =>
                    act(`ok-${e.extra_id}`, `/driver/richieste/${id}/extra/approve`, {
                      body: { extra_id: e.extra_id, approve: true },
                      confirm: t('driver.client.confirmApproveExtra', { price: eur(e.importo), label: EXTRA_LABEL[e.tipo] ?? e.tipo }),
                    })
                  }
                >
                  {busy === `ok-${e.extra_id}` ? t('driver.client.approving') : t('req.approve')}
                </button>
              </div>
            </div>
          ))}
          {needsCard && <PaymentMethodCard compact />}
        </div>
      )}
      {extraDone.length > 0 && (
        <div className="card text-sm space-y-1">
          <p className="font-semibold">{t('driver.client.extras')}</p>
          {extraDone.map((e) => (
            <p key={e.extra_id} className="text-gray-600">
              {EXTRA_LABEL[e.tipo] ?? e.tipo} · {eur(e.importo)} — {e.stato === 'approvato' || e.stato === 'rifiutato' ? t(`driver.extra.${e.stato}`) : e.stato}
            </p>
          ))}
        </div>
      )}

      {/* 3. TAXI: pagamento del tassametro */}
      {stato === 'in_pagamento' && isTaxi && (
        <div className="card space-y-2 border border-jobby-accent">
          <p className="font-semibold">{t('driver.client.rideEnded')}</p>
          <p className="text-sm">
            {t('driver.client.meterAmount')} <strong>{eur(r.taxi_meter_finale ?? r.prezzo_finale)}</strong>
          </p>
          {needsCard && <PaymentMethodCard compact />}
          <button
            className="btn-primary text-sm"
            disabled={!!busy || needsCard}
            onClick={async () => {
              const out = await act('pay', `/driver/richieste/${id}/pay`, {
                confirm: t('driver.client.confirmPay', { price: eur(r.taxi_meter_finale ?? r.prezzo_finale) }),
              })
              if (out) setNotice(t('driver.client.paid'))
            }}
          >
            {busy === 'pay' ? t('driver.client.paying') : t('driver.client.pay', { price: eur(r.taxi_meter_finale ?? r.prezzo_finale) })}
          </button>
        </div>
      )}

      {/* 4. Completata / recensione */}
      {stato === 'completata' && r.noshow && (
        <div className="card text-sm text-amber-800 bg-amber-50">
          {t('driver.client.noshow')}
        </div>
      )}
      {stato === 'completata' && !r.recensione && (
        <div className="card space-y-3">
          <p className="font-semibold">{t('driver.client.howWasRide')}</p>
          <Stars value={rating} onChange={setRating} />
          <textarea
            className="input min-h-[72px]"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('driver.client.commentPh')}
            maxLength={500}
          />
          <button
            className="btn-primary text-sm"
            disabled={!!busy}
            onClick={() => act('review', `/driver/richieste/${id}/review`, { body: { rating, comment: comment.trim() } })}
          >
            {busy === 'review' ? t('req.sending') : t('req.sendReview')}
          </button>
        </div>
      )}
      {r.recensione && (
        <div className="card space-y-1">
          <p className="font-semibold">{t('req.yourReview')}</p>
          <Stars value={r.recensione.rating} size="text-lg" />
          {r.recensione.comment && <p className="text-sm text-gray-600 italic">“{r.recensione.comment}”</p>}
        </div>
      )}

      {stato === 'annullata' && (
        <div className="card text-sm text-gray-600">
          {t('driver.client.cancelled')}
          {r.cancellazione && (r.pagamento?.stato ?? 'none') !== 'none' && (
            <span>{t('driver.client.refundApplied', { pct: r.cancellazione.refund_pct })}</span>
          )}
        </div>
      )}

      {canCancel && (
        <button onClick={cancel} disabled={!!busy} className="text-sm text-red-600 underline disabled:opacity-50">
          {busy === 'cancel' ? t('req.cancelling') : t('driver.client.cancelRide')}
        </button>
      )}
    </div>
  )
}
