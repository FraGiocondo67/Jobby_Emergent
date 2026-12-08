'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'
import { api } from '@/lib/api'
import { useT } from '@/lib/LanguageContext'
import LanguageSwitcher from '@/components/LanguageSwitcher'

export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut, refresh } = useAuth()
  const router = useRouter()
  const t = useT()
  const [addingClient, setAddingClient] = useState(false)

  // Fornitore puro → aggiunge anche il profilo cliente (role "both"): il
  // backend crea profiles_client e non tocca il profilo fornitore né lo
  // stato di approvazione (routers/onboarding.py).
  async function becomeClient() {
    if (!window.confirm(t('common.confirmBecomeClient'))) return
    setAddingClient(true)
    try {
      await api('/onboarding/complete', { method: 'POST', body: { role: 'both' } })
      await refresh()
      router.push('/client')
    } catch {
      window.alert(t('common.becomeClientError'))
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
        <p className="text-gray-400">{t('common.loading')}</p>
      </main>
    )
  }
  if (!user) return null

  return (
    <div className="min-h-screen">
      <header className="bg-jobby-navy text-white px-6 py-4 flex items-center justify-between">
        <Link href="/provider" className="font-bold text-lg">
          JOBBY <span className="text-white/50 font-normal text-sm">{t('common.providerTag')}</span>
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {user.role === 'both' && (
            <Link href="/client" className="text-white/70 hover:text-white">
              {t('common.switchToClient')}
            </Link>
          )}
          {user.role === 'provider' && (
            <button onClick={becomeClient} disabled={addingClient} className="text-white/70 hover:text-white disabled:opacity-50">
              {addingClient ? t('common.activating') : t('common.becomeClient')}
            </button>
          )}
          <span className="text-white/70">{user.full_name || user.email}</span>
          <Link href="/provider/impostazioni" className="text-white/70 hover:text-white" title={t('common.settings')}>
            ⚙ {t('common.settings')}
          </Link>
          <LanguageSwitcher dark />
          <button
            onClick={async () => {
              await signOut()
              router.replace('/login')
            }}
            className="text-white/70 hover:text-white"
          >
            {t('common.logout')}
          </button>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6">{children}</main>
    </div>
  )
}
