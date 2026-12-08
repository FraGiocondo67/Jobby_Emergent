'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return
    if (!user) router.replace('/login')
    else if (user.role === 'provider') router.replace('/provider')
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
        <Link href="/client" className="font-bold text-lg">
          JOBBY
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {user.role === 'both' && (
            <Link href="/provider" className="text-white/70 hover:text-white">
              Passa a Fornitore
            </Link>
          )}
          {user.role === 'client' && (
            <Link href="/diventa-fornitore" className="text-white/70 hover:text-white">
              Diventa fornitore
            </Link>
          )}
          <span className="text-white/70">{user.full_name || user.email}</span>
          <Link href="/client/impostazioni" className="text-white/70 hover:text-white" title="Impostazioni">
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
