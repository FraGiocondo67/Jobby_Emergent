'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { DriverRichiesta, errorMessage, eur, quando, statoLabel } from '@/lib/driver'
import { useT } from '@/lib/LanguageContext'

export default function DriverListPage() {
  const t = useT()
  const [items, setItems] = useState<DriverRichiesta[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<DriverRichiesta[]>('/driver/richieste')
      .then(setItems)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const daFare = (r: DriverRichiesta) =>
    r.stato === 'con_proposte' ||
    r.stato === 'in_pagamento' ||
    r.stato === 'completata' ||
    !!r.extra?.some((e) => e.stato === 'pending')

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-jobby-navy">{t('driver.client.listTitle')}</h1>
        <Link href="/client/driver/new" className="btn-primary text-sm">
          {t('driver.client.newRide')}
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && <p className="text-gray-500">{t('driver.client.noRides')}</p>}

      <div className="space-y-3">
        {items?.map((r) => (
          <Link
            key={r.richiesta_id}
            href={`/client/driver/${r.richiesta_id}`}
            className="card flex items-center justify-between gap-3 hover:shadow-md transition-shadow"
          >
            <div className="min-w-0">
              <p className="font-semibold">
                {r.tipo === 'taxi' ? '🚕 TAXI' : '🚘 NCC'} · {quando(r.pickup_at)}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {r.partenza?.label} → {r.destinazione?.label}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className={`text-sm font-medium ${daFare(r) ? 'text-jobby-accent' : 'text-gray-600'}`}>{statoLabel(r.stato)}</p>
              {typeof r.prezzo_finale === 'number' ? (
                <p className="text-xs text-gray-500">{eur(r.prezzo_finale)}</p>
              ) : r.tipo === 'taxi' && r.taxi_estimate != null ? (
                <p className="text-xs text-gray-500">{t('driver.client.estimateShort', { price: eur(r.taxi_estimate) })}</p>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
