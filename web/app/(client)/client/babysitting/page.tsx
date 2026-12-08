'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { BsRichiesta, errorMessage, quando, statoLabel } from '@/lib/babysitting'
import { useT } from '@/lib/LanguageContext'

export default function BabysittingListPage() {
  const t = useT()
  const [items, setItems] = useState<BsRichiesta[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<BsRichiesta[]>('/babysitting/richieste')
      .then(setItems)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-jobby-navy">Babysitting</h1>
        <Link href="/client/babysitting/new" className="btn-primary text-sm">
          {t('req.newRequest')}
        </Link>
      </div>
      <Link href="/client/babysitting/bambini" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">{t('babysitting.client.myChildren')}</span>
          <span className="block text-xs text-gray-500">{t('babysitting.client.myChildrenHint')}</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && <p className="text-gray-500">{t('req.noRequests')}</p>}
      {items?.map((r) => (
        <Link
          key={r.richiesta_id}
          href={`/client/babysitting/${r.richiesta_id}`}
          className="card flex items-center justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <p className="font-semibold">
              {(r.bambini_generic?.length ?? 1) === 1
                ? t('babysitting.client.childrenOne')
                : t('babysitting.client.childrenMany', { n: r.bambini_generic?.length ?? 1 })}
              {r.config?.ripetizioni_attiva && <span className="text-xs text-gray-500">{t('babysitting.client.withHomework')}</span>}
            </p>
            <p className="text-xs text-gray-500">{quando(r)}</p>
          </div>
          <p className="text-sm font-medium text-jobby-accent text-right">{statoLabel(r)}</p>
        </Link>
      ))}
    </div>
  )
}
