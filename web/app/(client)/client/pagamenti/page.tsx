'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import PaymentMethodCard from '@/components/PaymentMethodCard'

const OUTCOME: Record<string, { text: string; ok: boolean }> = {
  success: { text: 'Carta salvata correttamente.', ok: true },
  failed: { text: 'Stripe non ha confermato il salvataggio della carta. Riprova.', ok: false },
  cancel: { text: 'Operazione annullata: nessuna carta è stata salvata.', ok: false },
}

function Outcome() {
  const setup = useSearchParams().get('setup')
  const o = setup ? OUTCOME[setup] : null
  if (!o) return null
  return <p className={`text-sm ${o.ok ? 'text-green-700' : 'text-amber-700'}`}>{o.text}</p>
}

export default function ClientPagamentiPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Pagamenti</h1>
      <Suspense>
        <Outcome />
      </Suspense>
      <PaymentMethodCard />
      <p className="text-xs text-gray-500">
        Con un professionista che lavora come persona (Libretto Famiglia) non serve la carta: il pagamento avviene
        tramite il Libretto Famiglia INPS.
      </p>
    </div>
  )
}
