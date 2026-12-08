'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'
import { api } from '@/lib/api'

export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut, refresh } = useAuth()
  const router = useRouter()
  const [addingClient, setAddingClient] = useState(false)

  // Fornitore puro → aggiunge anche il profilo cliente (role "both"): il
  // backend crea profiles_client e non tocca il profilo fornitore né lo
  // stato di approvazione (routers/onboarding.py).
  async function becomeClient() {
    if (!window.confirm('Vuoi attivare anche l’area Cliente per richiedere servizi?')) return
    setAddingClient(true)
    try {
      await api('/onboarding/complete', { method: 'POST', body: { role: 'both' } })
      await refresh()
      router.push('/client')
    } catch {
      window.alert('Non è stato possibile attivare l’area Cliente. Riprova.')
    } finally {
      setAddingClient(false)
    }
  }

  useEffect(() => {
    if (loading) return
    if (!user) router.replace('/login')
    else if (user.role === 'client') router.replace('/client')
  }, [user, loading, router])

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">Caricamento…</p>
      </main>
    )
  }
  if (!user) return null

  return (
    <div className="min-h-screen">
      <header className="bg-jobby-navy text-white px-6 py-4 flex items-center justify-between">
        <Link href="/provider" className="font-bold text-lg">
          JOBBY <span className="text-white/50 font-normal text-sm">Fornitore</span>
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {user.role === 'both' && (
            <Link href="/client" className="text-white/70 hover:text-white">
              Passa a Cliente
            </Link>
          )}
          {user.role === 'provider' && (
            <button onClick={becomeClient} disabled={addingClient} className="text-white/70 hover:text-white disabled:opacity-50">
              {addingClient ? 'Attivazione…' : 'Diventa anche cliente'}
            </button>
          )}
          <span className="text-white/70">{user.full_name || user.email}</span>
          <Link href="/provider/impostazioni" className="text-white/70 hover:text-white" title="Impostazioni">
            ⚙ Impostazioni
          </Link>
          <button
            onClick={async () => {
              await signOut()
              router.replace('/login')
            }}
            className="text-white/70 hover:text-white"
          >
            Esci
          </button>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6">{children}</main>
    </div>
  )
}
