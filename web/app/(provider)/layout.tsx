'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'

export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()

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
          <span className="text-white/70">{user.full_name || user.email}</span>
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
