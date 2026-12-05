'use client'

/**
 * Pagina di RITORNO da Stripe Checkout (salvataggio carta cliente).
 * Il percorso è fissato dal backend (stripe_pg.create_setup_session:
 * {origin}/portafoglio?setup=success&session_id=...), lo stesso dell'app
 * mobile: qui si verifica l'esito e si torna in /client/pagamenti.
 */
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { stripeErrorMessage } from '@/lib/payments'

function SetupReturn() {
  const params = useSearchParams()
  const router = useRouter()
  const { user, loading, refresh } = useAuth()
  const [message, setMessage] = useState('Verifica della carta in corso…')
  const done = useRef(false)

  useEffect(() => {
    if (loading || done.current) return
    if (!user) {
      router.replace('/login')
      return
    }
    done.current = true
    const setup = params.get('setup')
    const sessionId = params.get('session_id')
    if (setup !== 'success' || !sessionId) {
      router.replace('/client/pagamenti?setup=cancel')
      return
    }
    api<{ saved: boolean }>(`/pay/setup-card/status/${encodeURIComponent(sessionId)}`)
      .then(async (r) => {
        await refresh()
        router.replace(`/client/pagamenti?setup=${r.saved ? 'success' : 'failed'}`)
      })
      .catch((err) => setMessage(stripeErrorMessage(err)))
  }, [loading, user, params, router, refresh])

  return <p className="text-gray-500">{message}</p>
}

export default function PortafoglioReturnPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Suspense fallback={<p className="text-gray-400">Caricamento…</p>}>
        <SetupReturn />
      </Suspense>
    </main>
  )
}
