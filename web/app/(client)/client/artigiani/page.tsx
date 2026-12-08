'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { ArtConfig, ArtRichiesta, errorMessage, eur, statoLabel } from '@/lib/artigiani'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

export default function ArtigianiListPage() {
  const t = useT()
  const [items, setItems] = useState<ArtRichiesta[] | null>(null)
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<ArtRichiesta[]>('/artigiani/richieste')
      .then(setItems)
      .catch((err) => setError(errorMessage(err)))
    api<ArtConfig>('/artigiani/config').then(setConfig).catch(() => {})
  }, [])

  const mestiereLabel = (id: string) => config?.mestieri.find((m) => m.id === id)
  const daFare = (r: ArtRichiesta) =>
    r.stato === 'con_proposte' ||
    r.stato === 'preventivo_inviato' ||
    !!r.extra_richieste?.some((e) => e.stato === 'in_attesa') ||
    r.stato === 'completata'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-jobby-navy">{t('artigiani.client.listTitle')}</h1>
        <Link href="/client/artigiani/new" className="btn-primary text-sm">
          {t('req.newRequest')}
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && <p className="text-gray-500">{t('req.noRequests')}</p>}

      <div className="space-y-3">
        {items?.map((r) => {
          const m = mestiereLabel(r.mestiere)
          return (
            <Link
              key={r.richiesta_id}
              href={`/client/artigiani/${r.richiesta_id}`}
              className="card flex items-center justify-between gap-3 hover:shadow-md transition-shadow"
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  {m?.icon ?? '🛠️'} {m ? loc(m) : r.mestiere}
                  {r.urgente && <span className="ml-2 text-xs text-jobby-accent">{t('artigiani.client.urgentTag')}</span>}
                </p>
                <p className="text-xs text-gray-500 truncate">{r.intervento ? loc(r.intervento) : r.descrizione ?? '—'}</p>
              </div>
              <div className="text-right shrink-0">
                <p className={`text-sm font-medium ${daFare(r) ? 'text-jobby-accent' : 'text-gray-600'}`}>
                  {statoLabel(r.stato)}
                </p>
                {!!r.pagamento?.totale_bloccato && <p className="text-xs text-gray-500">{eur(r.pagamento.totale_bloccato)}</p>}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
