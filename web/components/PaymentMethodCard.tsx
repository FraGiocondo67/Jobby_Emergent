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
import { useAuth } from '@/lib/AuthContext'
import { stripeErrorMessage } from '@/lib/payments'

export default function PaymentMethodCard({ compact = false }: { compact?: boolean }) {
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
      <p className="font-semibold">💳 Metodo di pagamento</p>
      <p className="text-sm text-gray-600">
        {hasCard
          ? 'Hai una carta salvata. Viene usata per bloccare in garanzia l’importo dei lavori con professionisti con P.IVA; l’addebito definitivo avviene solo a lavoro concluso.'
          : 'Per confermare un professionista con P.IVA serve una carta salvata: l’importo resta bloccato in garanzia fino a fine lavoro.'}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="button" onClick={startSetup} disabled={busy} className="btn-primary text-sm">
        {busy ? 'Apertura di Stripe…' : hasCard ? 'Sostituisci carta' : 'Aggiungi una carta'}
      </button>
      <p className="text-xs text-gray-400">I dati della carta vengono inseriti su Stripe, non su JOBBY.</p>
    </div>
  )
}
