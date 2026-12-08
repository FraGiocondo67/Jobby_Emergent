'use client'

import { useState } from 'react'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/babysitting'
import { useT } from '@/lib/LanguageContext'

interface EmergencyOut {
  emergency_numbers: { label_it: string; number: string }[]
  parent_contact: { nome?: string; phone?: string }
}

/**
 * Pulsante SOS sempre visibile a richiesta confermata/in corso
 * (POST /babysitting/richieste/{id}/emergency). Il backend registra l'evento
 * e restituisce i numeri di emergenza + il contatto del genitore (che si
 * mostra solo alla babysitter: alla famiglia è il proprio).
 */
export default function EmergencyButton({ rid, showParent }: { rid: string; showParent: boolean }) {
  const t = useT()
  const [data, setData] = useState<EmergencyOut | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function trigger() {
    setBusy(true)
    setError(null)
    try {
      setData(await api<EmergencyOut>(`/babysitting/richieste/${rid}/emergency`, { method: 'POST' }))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <button
        onClick={trigger}
        disabled={busy}
        className="w-full rounded-xl bg-red-600 text-white font-bold py-3 hover:bg-red-700 disabled:opacity-60"
      >
        {busy ? '…' : t('babysitting.sos.button')}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {data && (
        <div className="card border-2 border-red-600 space-y-2">
          {data.emergency_numbers.map((n) => (
            <a key={n.number} href={`tel:${n.number}`} className="flex items-center justify-between text-red-700">
              <span>{n.label_it}</span>
              <strong className="text-2xl">{n.number}</strong>
            </a>
          ))}
          {showParent && data.parent_contact?.phone && (
            <a href={`tel:${data.parent_contact.phone}`} className="flex items-center justify-between border-t pt-2">
              <span>{t('babysitting.sos.parent')}{data.parent_contact.nome ? ` — ${data.parent_contact.nome}` : ''}</span>
              <strong>{data.parent_contact.phone}</strong>
            </a>
          )}
          <p className="text-xs text-gray-500">{t('babysitting.sos.logged')}</p>
        </div>
      )}
    </div>
  )
}
