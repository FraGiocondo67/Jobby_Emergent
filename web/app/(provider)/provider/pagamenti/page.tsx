'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import StripeConnectCard from '@/components/StripeConnectCard'

function Outcome() {
  const v = useSearchParams().get('stripe_connect')
  if (v === 'return') return <p className="text-sm text-gray-600">Sei tornato da Stripe: qui sotto lo stato aggiornato.</p>
  if (v === 'refresh')
    return <p className="text-sm text-amber-700">Il link di Stripe era scaduto: premi di nuovo il pulsante per continuare.</p>
  return null
}

export default function ProviderPagamentiPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Pagamenti</h1>
      <Suspense>
        <Outcome />
      </Suspense>
      <StripeConnectCard />
      <p className="text-xs text-gray-500">
        Se lavori come persona con il Libretto Famiglia INPS non serve attivare Stripe.
      </p>
    </div>
  )
}
