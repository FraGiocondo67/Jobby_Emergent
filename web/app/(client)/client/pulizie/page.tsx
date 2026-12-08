'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { errorMessage, statoLabel } from '@/lib/pulizie'
import { useT } from '@/lib/LanguageContext'
import { localeTag } from '@/lib/i18n'

interface Richiesta {
  richiesta_id: string
  indirizzo?: string
  data_ora?: string
  stato?: string
  prezzo_finale?: number | null
  conferma_pending?: boolean
  created_at?: string
}


export default function PulizieListPage() {
  const t = useT()
  const [items, setItems] = useState<Richiesta[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<Richiesta[]>('/pulizie/richieste')
      .then(setItems)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-jobby-navy">{t('pulizie.client.listTitle')}</h1>
        <Link href="/client/pulizie/new" className="btn-primary text-sm">
          {t('req.newRequest')}
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && <p className="text-gray-500">{t('req.noRequests')}</p>}

      <div className="space-y-3">
        {items?.map((r) => (
          <Link key={r.richiesta_id} href={`/client/pulizie/${r.richiesta_id}`} className="card flex items-center justify-between block hover:shadow-md transition-shadow">
            <div>
              <p className="font-semibold">{r.indirizzo || t('req.addressMissing')}</p>
              <p className="text-xs text-gray-500">{r.data_ora ? new Date(r.data_ora).toLocaleString(localeTag()) : '—'}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-jobby-accent">{statoLabel(r.stato, r.conferma_pending)}</p>
              {typeof r.prezzo_finale === 'number' && <p className="text-xs text-gray-500">€{r.prezzo_finale.toFixed(2)}</p>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
