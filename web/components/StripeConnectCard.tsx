'use client'

/**
 * Fornitore — attivazione dei pagamenti (Stripe Connect) per i lavori come
 * impresa/P.IVA. Senza `stripe_payouts_enabled` il backend rifiuta la
 * conferma del cliente (`provider_not_onboarded`) e non può trasferire il
 * compenso a fine lavoro.
 *
 * Flusso "redirect e torna": POST /connect/onboarding-link → onboarding
 * Stripe → ritorno su /payments-settings (pagina di ritorno di questo sito,
 * vedi app/payments-settings) → GET /connect/status per lo stato aggiornato.
 */
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { ConnectStatus, stripeErrorMessage } from '@/lib/payments'

export default function StripeConnectCard({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<ConnectStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setStatus(await api<ConnectStatus>('/connect/status'))
    } catch (err) {
      setError(stripeErrorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function startOnboarding() {
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ url: string }>('/connect/onboarding-link', {
        method: 'POST',
        body: { origin_url: window.location.origin },
      })
      window.location.assign(r.url)
    } catch (err) {
      setError(stripeErrorMessage(err))
      setBusy(false)
    }
  }

  if (compact && status?.payouts_enabled) return null

  return (
    <div className={`card space-y-2 ${compact ? 'border border-amber-200 bg-amber-50' : ''}`}>
      <p className="font-semibold">🏦 Pagamenti come impresa / P.IVA</p>
      {!status && !error && <p className="text-sm text-gray-400">Verifica stato…</p>}
      {status?.payouts_enabled && (
        <p className="text-sm text-green-700">✓ Pagamenti attivi: puoi ricevere i compensi dei lavori come impresa.</p>
      )}
      {status && !status.payouts_enabled && (
        <p className="text-sm text-gray-600">
          {status.details_submitted
            ? 'Dati inviati a Stripe: la verifica è in corso. Se Stripe chiede altre informazioni, completale qui sotto.'
            : 'Per ricevere i compensi dei lavori come impresa devi attivare i pagamenti su Stripe (dati fiscali e IBAN). Senza, i clienti non possono confermare le tue proposte con P.IVA.'}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {status && !status.payouts_enabled && (
        <button onClick={startOnboarding} disabled={busy} className="btn-primary text-sm">
          {busy ? 'Apertura di Stripe…' : status.connected ? 'Completa l’attivazione' : 'Attiva i pagamenti'}
        </button>
      )}
      {status?.payouts_enabled && !compact && (
        <button onClick={startOnboarding} disabled={busy} className="text-sm text-jobby-accent underline">
          Aggiorna dati su Stripe
        </button>
      )}
    </div>
  )
}
