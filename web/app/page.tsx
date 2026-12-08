'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import { useT } from '@/lib/LanguageContext'

/**
 * Landing / router iniziale. Pilota di questo primo giro (vedi
 * JOBBY_jobbyweb_backend_mapping.md): solo l'area Cliente → Pulizie è
 * collegata al backend reale per dimostrare il pattern end-to-end
 * (auth Supabase → GET /api/auth/me → form categoria-specifico → stima
 * prezzo → creazione richiesta → lista/dettaglio). Le altre aree (Fornitore,
 * Business, le altre 3 verticali) seguono una alla volta.
 */
export default function Home() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const t = useT()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace('/login')
      return
    }
    // "both" (cliente+fornitore) atterra sul lato cliente per default, con
    // un link per passare a Fornitore nell'header — stessa convenzione
    // dell'app mobile (default alla home cliente anche per i doppio-ruolo).
    router.replace(user.role === 'provider' ? '/provider' : '/client')
  }, [user, loading, router])

  return (
    <main className="min-h-screen flex items-center justify-center">
      <p className="text-gray-400">{t('common.loading')}</p>
    </main>
  )
}
