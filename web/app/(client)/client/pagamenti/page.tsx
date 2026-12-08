'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import PaymentMethodCard from '@/components/PaymentMethodCard'
import { useT } from '@/lib/LanguageContext'

const OUTCOME: Record<string, boolean> = { success: true, failed: false, cancel: false }

function Outcome() {
  const t = useT()
  const setup = useSearchParams().get('setup')
  if (!setup || !(setup in OUTCOME)) return null
  return <p className={`text-sm ${OUTCOME[setup] ? 'text-green-700' : 'text-amber-700'}`}>{t(`client.payments.${setup}`)}</p>
}

export default function ClientPagamentiPage() {
  const t = useT()
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('client.payments.title')}</h1>
      <Suspense>
        <Outcome />
      </Suspense>
      <PaymentMethodCard />
      <p className="text-xs text-gray-500">{t('client.payments.lfNote')}</p>
    </div>
  )
}
