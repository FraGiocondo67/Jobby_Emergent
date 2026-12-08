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
  return s < 60 ? `${s} s fa` : `${Math.round(s / 60)} min fa`
}

export default function DriverDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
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
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, ms)
    return () => clearInterval(t)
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
  if (!r) return <p className="text-gray-400">Caricamento…</p>

  const isTaxi = r.tipo === 'taxi'
  const needsCard = !user?.default_payment_method_id
  const classe = config?.vehicle_classes.find((c) => c.id === r.classe)
  const motivo = (mid: string) => config?.ritocco_motivi.find((m) => m.id === mid)?.it ?? mid
  const specialLabel = (sid: string) => config?.special_needs.find((s) => s.id === sid)?.it ?? sid
  const scelto = r.proposte?.find((p) => p.provider_id === r.provider_scelto)
  const extraPending = r.extra?.filter((e) => e.stato === 'pending') ?? []
  const extraDone = r.extra?.filter((e) => e.stato !== 'pending') ?? []
  const held = r.pagamento?.stato === 'held'
  const bloccato = r.pagamento?.totale_bloccato ?? 0
  const canCancel = !CHIUSI.includes(stato) && stato !== 'in_pagamento'

  async function cancel() {
    let msg = 'Vuoi annullare la corsa?'
    if (held && r) {
      const prev = cancellationPreview(r.pickup_at, bloccato, config?.cancellation)
      msg +=
        `\n\nStai annullando ${prev.band} della partenza.` +
        (prev.refundPct === 100
          ? `\nRiceverai il rimborso completo di ${eur(prev.refund)}.`
          : prev.refundPct === 0
            ? `\nNessun rimborso: l’intero importo di ${eur(prev.charge)} va al driver come indennizzo.`
            : `\nRimborso ${eur(prev.refund)} (${prev.refundPct}%); ${eur(prev.charge)} vanno al driver come indennizzo.`)
    } else {
      msg += '\n\nNon è stato ancora bloccato nessun importo: non ti verrà addebitato nulla.'
    }
    const out = await act<{ settlement?: { refund_amount: number; indennizzo: number } | null }>('cancel', `/driver/richieste/${id}/cancel`, {
      confirm: msg,
    })
    if (out?.settlement) {
      setNotice(`Corsa annullata. Rimborso: ${eur(out.settlement.refund_amount)}; indennizzo al driver: ${eur(out.settlement.indennizzo)}.`)
    } else if (out) {
      setNotice('Corsa annullata.')
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/client/driver" className="text-sm text-gray-500 hover:underline">
        ← Le tue corse
      </Link>

      {/* Riepilogo */}
      <div className="card space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-lg">
              {isTaxi ? '🚕 TAXI' : '🚘 NCC'} · {classe ? `${classe.icon} ${classe.it}` : r.classe}
            </p>
            <p className="text-sm text-gray-600">{quando(r.pickup_at)}</p>
          </div>
          <span className="text-sm font-medium text-jobby-accent">{statoLabel(stato)}</span>
        </div>
        <p className="text-sm">
          <span className="text-gray-500">Da </span>
          {r.partenza?.label}
          <br />
          <span className="text-gray-500">A </span>
          {r.destinazione?.label}
        </p>
        <p className="text-xs text-gray-500">
          ~{r.route?.distance_km} km · {r.route?.duration_min} min · {r.passeggeri} passegger{r.passeggeri === 1 ? 'o' : 'i'}
          {r.bagagli ? ` · ${r.bagagli} bagagli` : ''}
          {r.flight_number ? ` · volo ${r.flight_number}` : ''}
        </p>
        {r.ritorno && <p className="text-xs text-gray-500">Ritorno: {quando(r.ritorno.pickup_at)}</p>}
        {r.passeggero && (
          <p className="text-xs text-gray-500">
            Passeggero: {r.passeggero.nome} ({r.passeggero.tel})
          </p>
        )}
        {r.minore && <p className="text-xs text-amber-700">Minorenne non accompagnato (consenso registrato)</p>}
        {!!r.special?.length && <p className="text-xs text-gray-500">Esigenze: {r.special.map(specialLabel).join(', ')}</p>}
        {r.note && <p className="text-sm text-gray-600 italic">“{r.note}”</p>}
        <p className="text-sm">
          {typeof r.prezzo_finale === 'number' ? (
            <>
              <span className="text-gray-500">{isTaxi ? 'Tassametro: ' : 'Prezzo: '}</span>
              <strong>{eur(r.prezzo_finale)}</strong>
            </>
          ) : isTaxi ? (
            <>
              <span className="text-gray-500">Stima: </span>
              <strong>{eur(r.taxi_estimate)}</strong>
              <span className="text-xs text-gray-500"> — l’importo finale lo decide il tassametro</span>
            </>
          ) : null}
          {held && bloccato > 0 && <span className="text-xs text-gray-500"> · bloccati in garanzia {eur(bloccato)}</span>}
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-600">
          {error}
          {(error.includes('carta') || error.includes('Pagamenti')) && (
            <>
              {' '}
              <Link href="/client/pagamenti" className="underline">
                Vai a Pagamenti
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
            ? `Richiesta inviata a ${r.provider_invitati.length} driver in zona. Riceverai una notifica quando arriva una proposta.`
            : 'Al momento nessun driver compatibile in zona: la richiesta resta visibile a JOBBY, che può assegnarne uno.'}
          {r.scade_at && <span className="block text-xs text-gray-400 mt-1">Proposte aperte fino a {quando(r.scade_at)}</span>}
        </div>
      )}

      {STATI_APERTI.includes(stato) && !!r.proposte?.length && (
        <>
          {needsCard && <PaymentMethodCard compact />}
          <div className="card space-y-3">
            <p className="font-semibold">Proposte ricevute</p>
            <p className="text-xs text-gray-500">
              {isTaxi
                ? 'Corsa TAXI: alla conferma non viene bloccato nulla. A fine corsa paghi l’importo del tassametro.'
                : 'Corsa NCC: alla conferma il prezzo viene bloccato in garanzia sulla tua carta e pagato al driver a corsa conclusa.'}
            </p>
            {r.proposte.map((p) => (
              <div key={p.provider_id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{p.provider_nome || 'Driver'}</p>
                    <p className="text-xs text-gray-500 space-x-2">
                      {!!p.provider_rating && <span>★ {Number(p.provider_rating).toFixed(1)}</span>}
                      {p.vehicle?.modello && <span>{p.vehicle.modello}</span>}
                      {p.vehicle?.posti && <span>{p.vehicle.posti} posti</span>}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-jobby-navy">
                      {p.is_estimate ? 'stima ' : ''}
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
                        ? `Confermare ${p.provider_nome || 'questo driver'}? Pagherai a fine corsa l’importo del tassametro (stima ${eur(p.prezzo)}).`
                        : `Confermare ${p.provider_nome || 'questo driver'} per ${eur(p.prezzo)}? L’importo viene bloccato subito sulla tua carta.`,
                    })
                  }
                  disabled={!!busy || (!isTaxi && needsCard)}
                  className="btn-primary text-sm"
                >
                  {busy === `confirm-${p.provider_id}` ? 'Conferma…' : 'Scegli e conferma'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 2. Confermata / in corso */}
      {['confermata', 'in_corso', 'in_pagamento', 'completata', 'recensita'].includes(stato) && scelto && (
        <div className="card space-y-1 text-sm">
          <p className="font-semibold">Il tuo driver</p>
          <p>
            {scelto.provider_nome || 'Driver'}
            {scelto.vehicle?.modello ? ` · ${scelto.vehicle.modello}` : ''}
            {scelto.vehicle?.targa ? ` · targa ${scelto.vehicle.targa}` : ''}
          </p>
          {stato === 'confermata' && <p className="text-gray-500">Riceverai una notifica quando il driver parte verso di te.</p>}
        </div>
      )}

      {stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">Corsa in corso</p>
          {r.tracking?.lat != null && r.tracking?.lng != null ? (
            <>
              <iframe
                key={`${r.tracking.lat},${r.tracking.lng}`}
                title="Posizione del driver"
                src={mapUrl(r.tracking.lat, r.tracking.lng)}
                className="h-64 w-full rounded border-0"
              />
              <p className="text-xs text-gray-500">
                Posizione del driver aggiornata {secondsAgo(r.tracking.updated_at)}. La pagina si aggiorna da sola.
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500">Il driver è partito: la posizione comparirà appena il telefono la invia.</p>
          )}
        </div>
      )}

      {/* Extra */}
      {extraPending.length > 0 && (
        <div className="card space-y-3 border border-amber-200">
          <p className="font-semibold">Extra da approvare</p>
          <p className="text-xs text-gray-500">Se approvi, l’importo viene bloccato subito sulla tua carta e pagato al driver a fine corsa.</p>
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
                      confirm: 'Rifiutare questo extra?',
                    })
                  }
                >
                  Rifiuta
                </button>
                <button
                  className="btn-primary text-sm"
                  disabled={!!busy || needsCard}
                  onClick={() =>
                    act(`ok-${e.extra_id}`, `/driver/richieste/${id}/extra/approve`, {
                      body: { extra_id: e.extra_id, approve: true },
                      confirm: `Approvare ${eur(e.importo)} per ${EXTRA_LABEL[e.tipo] ?? e.tipo}? L’importo viene bloccato subito.`,
                    })
                  }
                >
                  {busy === `ok-${e.extra_id}` ? 'Approvo…' : 'Approva'}
                </button>
              </div>
            </div>
          ))}
          {needsCard && <PaymentMethodCard compact />}
        </div>
      )}
      {extraDone.length > 0 && (
        <div className="card text-sm space-y-1">
          <p className="font-semibold">Extra</p>
          {extraDone.map((e) => (
            <p key={e.extra_id} className="text-gray-600">
              {EXTRA_LABEL[e.tipo] ?? e.tipo} · {eur(e.importo)} — {e.stato}
            </p>
          ))}
        </div>
      )}

      {/* 3. TAXI: pagamento del tassametro */}
      {stato === 'in_pagamento' && isTaxi && (
        <div className="card space-y-2 border border-jobby-accent">
          <p className="font-semibold">Corsa terminata</p>
          <p className="text-sm">
            Importo del tassametro: <strong>{eur(r.taxi_meter_finale ?? r.prezzo_finale)}</strong>
          </p>
          {needsCard && <PaymentMethodCard compact />}
          <button
            className="btn-primary text-sm"
            disabled={!!busy || needsCard}
            onClick={async () => {
              const out = await act('pay', `/driver/richieste/${id}/pay`, {
                confirm: `Pagare ${eur(r.taxi_meter_finale ?? r.prezzo_finale)} con la carta salvata?`,
              })
              if (out) setNotice('Pagamento completato. Grazie!')
            }}
          >
            {busy === 'pay' ? 'Pagamento…' : `Paga ${eur(r.taxi_meter_finale ?? r.prezzo_finale)}`}
          </button>
        </div>
      )}

      {/* 4. Completata / recensione */}
      {stato === 'completata' && r.noshow && (
        <div className="card text-sm text-amber-800 bg-amber-50">
          Il driver ha segnalato che il passeggero non si è presentato: la corsa è stata chiusa con addebito.
        </div>
      )}
      {stato === 'completata' && !r.recensione && (
        <div className="card space-y-3">
          <p className="font-semibold">Com’è andata la corsa?</p>
          <Stars value={rating} onChange={setRating} />
          <textarea
            className="input min-h-[72px]"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Un commento per il driver (facoltativo)"
            maxLength={500}
          />
          <button
            className="btn-primary text-sm"
            disabled={!!busy}
            onClick={() => act('review', `/driver/richieste/${id}/review`, { body: { rating, comment: comment.trim() } })}
          >
            {busy === 'review' ? 'Invio…' : 'Invia recensione'}
          </button>
        </div>
      )}
      {r.recensione && (
        <div className="card space-y-1">
          <p className="font-semibold">La tua recensione</p>
          <Stars value={r.recensione.rating} size="text-lg" />
          {r.recensione.comment && <p className="text-sm text-gray-600 italic">“{r.recensione.comment}”</p>}
        </div>
      )}

      {stato === 'annullata' && (
        <div className="card text-sm text-gray-600">
          Corsa annullata.
          {r.cancellazione && (r.pagamento?.stato ?? 'none') !== 'none' && (
            <span> Rimborso applicato: {r.cancellazione.refund_pct}% dell’importo bloccato.</span>
          )}
        </div>
      )}

      {canCancel && (
        <button onClick={cancel} disabled={!!busy} className="text-sm text-red-600 underline disabled:opacity-50">
          {busy === 'cancel' ? 'Annullamento…' : 'Annulla la corsa'}
        </button>
      )}
    </div>
  )
}
