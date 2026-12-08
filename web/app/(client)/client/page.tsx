'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'
import { useT } from '@/lib/LanguageContext'

/**
 * Dashboard cliente — Pulizie, Artigiani e Babysitting sono collegate al backend reale
 * (vedi JOBBY_jobbyweb_backend_mapping.md). Driver e le 5
 * categorie generiche seguono lo stesso pattern, una alla volta.
 */
export default function ClientHome() {
  const { user } = useAuth()
  const t = useT()
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-jobby-navy">{t('client.home.title')}</h1>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/client/pulizie" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🧹</div>
          <p className="font-semibold">{t('client.home.pulizie')}</p>
          <p className="text-xs text-gray-500">{t('client.home.pulizieDesc')}</p>
        </Link>
        <Link href="/client/artigiani" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🔧</div>
          <p className="font-semibold">{t('client.home.artigiani')}</p>
          <p className="text-xs text-gray-500">{t('client.home.artigianiDesc')}</p>
        </Link>
        <Link href="/client/babysitting" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">👶</div>
          <p className="font-semibold">{t('client.home.babysitting')}</p>
          <p className="text-xs text-gray-500">{t('client.home.babysittingDesc')}</p>
        </Link>
        <Link href="/client/driver" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🚗</div>
          <p className="font-semibold">{t('client.home.driver')}</p>
          <p className="text-xs text-gray-500">{t('client.home.driverDesc')}</p>
        </Link>
      </div>
      <Link href="/client/pagamenti" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">{t('client.home.payments')}</span>
          <span className="block text-xs text-gray-500">{t('client.home.paymentsDesc')}</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>
      {user?.role === 'client' && (
        <Link href="/diventa-fornitore" className="card flex items-center justify-between hover:shadow-md transition-shadow">
          <span>
            <span className="font-semibold">{t('client.home.becomeProvider')}</span>
            <span className="block text-xs text-gray-500">{t('client.home.becomeProviderDesc')}</span>
          </span>
          <span className="text-gray-400">›</span>
        </Link>
      )}
    </div>
  )
}
