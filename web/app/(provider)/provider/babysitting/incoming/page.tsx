'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { APERTI, BINARIO_LABEL, BsRichiesta, errorMessage, eur, quando, statoLabel } from '@/lib/babysitting'

/**
 * GET /babysitting/incoming: richieste a cui sei stato invitato (più quelle
 * in cui sei già la babysitter scelta). Indirizzo e schede bambino complete
 * NON arrivano qui: solo fascia d'età (bambini_generic).
 */
export default function BsIncomingPage() {
  const [items, setItems] = useState<BsRichiesta[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<BsRichiesta[]>('/babysitting/incoming')
      .then((rows) => setItems(rows.filter((r) => APERTI.includes(r.stato ?? ''))))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  return (
    <div className="space-y-4">
      <Link href="/provider" className="text-sm text-gray-500 hover:underline">
        ← Area fornitore
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">Richieste babysitting in arrivo</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">Caricamento…</p>}
      {items?.length === 0 && (
        <p className="text-gray-500">
          Nessuna richiesta aperta per te. Ricevi richieste compatibili con il tuo{' '}
          <Link href="/provider/babysitting/listino" className="text-jobby-accent">
            listino
          </Link>{' '}
          (modalità, zona, minimo ore e materie).
        </p>
      )}
      {items?.map((r) => (
        <Link
          key={r.richiesta_id}
          href={`/provider/babysitting/${r.richiesta_id}`}
          className="card block hover:shadow-md transition-shadow space-y-1"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">
                👶 {(r.bambini_generic ?? []).map((b) => b.eta_band_it).join(', ') || 'Babysitting'}
                {r.urgente && <span className="ml-2 text-xs text-jobby-accent">⚡ Urgente</span>}
              </p>
              <p className="text-xs text-gray-500">
                {quando(r)} · {r.durata_ore} h{r.config?.ripetizioni_attiva && ' · aiuto compiti'}
              </p>
              <p className="text-xs text-gray-500">{r.binario ? BINARIO_LABEL[r.binario] : ''}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-jobby-navy">{eur(r.price?.total_client)}</p>
              <p className="text-xs text-jobby-accent">{r.my_proposal ? 'Proposta inviata' : statoLabel(r)}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}
