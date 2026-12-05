'use client'

/**
 * Pagina di RITORNO dall'onboarding Stripe Connect del fornitore.
 * Il percorso è fissato dal backend (stripe_pg.create_onboarding_link:
 * {origin}/payments-settings?stripe_connect=return|refresh), lo stesso
 * dell'app mobile: qui si rimanda a /provider/pagamenti, che rilegge lo
 * stato con GET /connect/status.
 */
import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

function ConnectReturn() {
  const params = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const outcome = params.get('stripe_connect') === 'refresh' ? 'refresh' : 'return'
    router.replace(`/provider/pagamenti?stripe_connect=${outcome}`)
  }, [params, router])

  return <p className="text-gray-500">Ritorno da Stripe…</p>
}

export default function PaymentsSettingsReturnPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Suspense fallback={<p className="text-gray-400">Caricamento…</p>}>
        <ConnectReturn />
      </Suspense>
    </main>
  )
}
