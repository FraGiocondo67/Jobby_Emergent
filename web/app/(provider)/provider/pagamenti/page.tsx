'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import StripeConnectCard from '@/components/StripeConnectCard'
import { useT } from '@/lib/LanguageContext'

function Outcome() {
  const t = useT()
  const v = useSearchParams().get('stripe_connect')
  if (v === 'return') return <p className="text-sm text-gray-600">{t('provider.payments.returned')}</p>
  if (v === 'refresh')
    return <p className="text-sm text-amber-700">{t('provider.payments.expired')}</p>
  return null
}

export default function ProviderPagamentiPage() {
  const t = useT()
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.payments.title')}</h1>
      <Suspense>
        <Outcome />
      </Suspense>
      <StripeConnectCard />
      <p className="text-xs text-gray-500">
        {t('provider.payments.lfNote')}
      </p>
    </div>
  )
}
