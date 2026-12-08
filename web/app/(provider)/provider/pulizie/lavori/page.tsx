'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { errorMessage, statoLabel } from '@/lib/pulizie'
import { useT } from '@/lib/LanguageContext'
import { localeTag } from '@/lib/i18n'

/** Riga di GET /provider/jobs (backend/routers/richieste.py, cruscotto cross-categoria). */
interface Job {
  richiesta_id: string
  cat?: string | null
  stato?: string
  data_ora?: string
  prezzo_finale?: number | null
  cliente_nome?: string | null
  is_chosen?: boolean
}

const ATTIVI = ['confermata', 'in_corso']

export default function MieiLavoriPage() {
  const t = useT()
  const [items, setItems] = useState<Job[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<Job[]>('/provider/jobs')
      .then((rows) => setItems(rows.filter((j) => j.cat === 'pulizie' && j.is_chosen)))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const attivi = items?.filter((j) => ATTIVI.includes(j.stato ?? '')) ?? []
  const altri = items?.filter((j) => !ATTIVI.includes(j.stato ?? '')) ?? []

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.pul.jobsTitle')}</h1>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && (
        <p className="text-gray-500">{t('provider.pul.noJobs')}</p>
      )}

      {attivi.length > 0 && <JobList title={t('provider.job.toDo')} jobs={attivi} />}
      {altri.length > 0 && <JobList title={t('provider.job.history')} jobs={altri} />}
    </div>
  )
}

function JobList({ title, jobs }: { title: string; jobs: Job[] }) {
  const t = useT()
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{title}</h2>
      {jobs.map((j) => (
        <Link
          key={j.richiesta_id}
          href={`/provider/pulizie/${j.richiesta_id}`}
          className="card flex items-center justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <p className="font-semibold">{j.cliente_nome || t('provider.job.client')}</p>
            <p className="text-xs text-gray-500">{j.data_ora ? new Date(j.data_ora).toLocaleString(localeTag()) : '—'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-jobby-accent">{statoLabel(j.stato)}</p>
            {typeof j.prezzo_finale === 'number' && <p className="text-xs text-gray-500">€{j.prezzo_finale.toFixed(2)}</p>}
          </div>
        </Link>
      ))}
    </section>
  )
}
