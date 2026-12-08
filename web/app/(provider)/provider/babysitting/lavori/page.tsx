'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { ATTIVI, STATO_LABEL, errorMessage, eur } from '@/lib/babysitting'

/** Riga di GET /provider/jobs (cruscotto cross-categoria, backend/routers/richieste.py). */
interface Job {
  richiesta_id: string
  cat?: string | null
  stato?: string
  data_ora?: string
  importo_totale?: number | null
  cliente_nome?: string | null
  is_chosen?: boolean
  urgente?: boolean
}

export default function BsLavoriPage() {
  const [items, setItems] = useState<Job[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<Job[]>('/provider/jobs')
      .then((rows) => setItems(rows.filter((j) => j.cat === 'babysitting' && j.is_chosen)))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const attivi = items?.filter((j) => ATTIVI.includes(j.stato ?? '')) ?? []
  const altri = items?.filter((j) => !ATTIVI.includes(j.stato ?? '')) ?? []

  return (
    <div className="space-y-4">
      <Link href="/provider" className="text-sm text-gray-500 hover:underline">
        ← Area fornitore
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">I miei lavori — Babysitting</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">Caricamento…</p>}
      {items?.length === 0 && <p className="text-gray-500">Nessun lavoro confermato. Le richieste che le famiglie ti confermano compaiono qui.</p>}
      {attivi.length > 0 && <JobList title="Da svolgere" jobs={attivi} />}
      {altri.length > 0 && <JobList title="Storico" jobs={altri} />}
    </div>
  )
}

function JobList({ title, jobs }: { title: string; jobs: Job[] }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{title}</h2>
      {jobs.map((j) => (
        <Link
          key={j.richiesta_id}
          href={`/provider/babysitting/${j.richiesta_id}`}
          className="card flex items-center justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <p className="font-semibold">
              {j.cliente_nome || 'Famiglia'}
              {j.urgente && <span className="ml-2 text-xs text-jobby-accent">⚡</span>}
            </p>
            <p className="text-xs text-gray-500">{j.data_ora?.replace('T', ' ').slice(0, 16) || 'Data da definire'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-jobby-accent">{STATO_LABEL[j.stato ?? ''] ?? j.stato}</p>
            {!!j.importo_totale && <p className="text-xs text-gray-500">{eur(Number(j.importo_totale))}</p>}
          </div>
        </Link>
      ))}
    </section>
  )
}
