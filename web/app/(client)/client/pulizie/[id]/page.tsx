'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'

interface RichiestaDetail {
  richiesta_id: string
  indirizzo?: string
  data_ora?: string
  stato?: string
  binario?: string
  note?: string
  prezzo_finale?: number | null
  proposte?: { provider_id: string; provider_nome?: string; price: number }[]
  provider_scelto?: string | null
}

export default function PulizieDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [r, setR] = useState<RichiestaDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  async function load() {
    try {
      setR(await api<RichiestaDetail>(`/pulizie/richieste/${id}`))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Errore di rete')
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function handleCancel() {
    if (!confirm('Annullare questa richiesta?')) return
    setBusy(true)
    try {
      await api(`/pulizie/richieste/${id}/cancel`, { method: 'POST' })
      router.push('/client/pulizie')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Errore di rete')
      setBusy(false)
    }
  }

  async function handleConfirm(providerId: string) {
    if (!confirm('Confermare questo professionista? Il pagamento verrà bloccato in garanzia fino a fine lavoro.')) return
    setConfirmingId(providerId)
    setError(null)
    try {
      await api(`/pulizie/richieste/${id}/confirm`, { method: 'POST', body: { provider_id: providerId } })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Errore di rete')
    } finally {
      setConfirmingId(null)
    }
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!r) return <p className="text-gray-400">Caricamento…</p>

  const canCancel = r.stato && !['completata', 'recensita', 'annullata'].includes(r.stato)

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Richiesta Pulizie</h1>

      <div className="card space-y-2">
        <p>
          <span className="text-gray-500">Indirizzo:</span> {r.indirizzo || '—'}
        </p>
        <p>
          <span className="text-gray-500">Data/ora:</span>{' '}
          {r.data_ora ? new Date(r.data_ora).toLocaleString('it-IT') : '—'}
        </p>
        <p>
          <span className="text-gray-500">Stato:</span> {r.stato}
        </p>
        {typeof r.prezzo_finale === 'number' && (
          <p>
            <span className="text-gray-500">Prezzo concordato:</span> €{r.prezzo_finale.toFixed(2)}
          </p>
        )}
        {r.note && (
          <p>
            <span className="text-gray-500">Note:</span> {r.note}
          </p>
        )}
      </div>

      {!!r.proposte?.length && !r.provider_scelto && (
        <div className="card space-y-2">
          <p className="font-semibold">Proposte ricevute</p>
          {r.proposte.map((p) => (
            <div key={p.provider_id} className="flex items-center justify-between border-b last:border-0 py-2">
              <span>{p.provider_nome || p.provider_id}</span>
              <div className="flex items-center gap-3">
                <span className="font-medium">€{p.price?.toFixed?.(2) ?? p.price}</span>
                <button
                  onClick={() => handleConfirm(p.provider_id)}
                  disabled={confirmingId === p.provider_id}
                  className="btn-primary text-xs"
                >
                  {confirmingId === p.provider_id ? 'Conferma…' : 'Conferma'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {canCancel && (
        <button onClick={handleCancel} disabled={busy} className="text-sm text-red-600 underline">
          Annulla richiesta
        </button>
      )}
    </div>
  )
}
