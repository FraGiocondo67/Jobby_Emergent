'use client'

/**
 * Cliente — metodo di pagamento salvato per i lavori "impresa" (P.IVA).
 * Il backend blocca l'importo in garanzia con la carta salvata
 * (users.default_payment_method_id): senza, ogni conferma su binario impresa
 * fallisce con `client_payment_method_missing`.
 *
 * Flusso "redirect e torna": POST /pay/setup-card → Stripe Checkout in
 * modalità setup → ritorno su /portafoglio (pagina di ritorno di questo
 * sito, vedi app/portafoglio) che verifica con GET /pay/setup-card/status.
 */
import { useState } from 'react'
import { api } from '@/lib/api'
import { useT } from '@/lib/LanguageContext'
import { useAuth } from '@/lib/AuthContext'
import { stripeErrorMessage } from '@/lib/payments'

export default function PaymentMethodCard({ compact = false }: { compact?: boolean }) {
  const t = useT()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasCard = !!user?.default_payment_method_id

  async function startSetup() {
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ url: string }>('/pay/setup-card', {
        method: 'POST',
        body: { origin_url: window.location.origin },
      })
      window.location.assign(r.url)
    } catch (err) {
      setError(stripeErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className={`card space-y-2 ${compact ? 'border border-amber-200 bg-amber-50' : ''}`}>
      <p className="font-semibold">{t('ui.card.title')}</p>
      <p className="text-sm text-gray-600">
        {hasCard ? t('ui.card.hasCard') : t('ui.card.noCard')}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="button" onClick={startSetup} disabled={busy} className="btn-primary text-sm">
        {busy ? t('ui.card.opening') : hasCard ? t('ui.card.replace') : t('ui.card.add')}
      </button>
      <p className="text-xs text-gray-400">{t('ui.card.stripeNote')}</p>
    </div>
  )
}
