'use client'

import { useEffect, useState } from 'react'
import { api, ApiError } from '@/lib/api'

interface PriceBreakdown {
  total_client: number
}
interface Incoming {
  richiesta_id: string
  data_ora?: string
  stato?: string
  binario?: string
  note?: string
  price: PriceBreakdown
  my_proposal?: { price: number } | null
}

const VARIATION_REASONS = [
  { id: 'molto_sporca', it: 'Casa molto sporca' },
  { id: 'urgenza', it: 'Urgenza' },
  { id: 'materiale_extra', it: 'Materiale extra' },
]

export default function RichiesteInArrivo() {
  const [items, setItems] = useState<Incoming[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [customPrice, setCustomPrice] = useState<Record<string, string>>({})
  const [customReason, setCustomReason] = useState<Record<string, string>>({})

  async function load() {
    try {
      setItems(await api<Incoming[]>('/pulizie/incoming'))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Errore di rete')
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function respond(rid: string, accept: boolean, variationPrice?: number, variationReason?: string) {
    setBusyId(rid)
    setError(null)
    try {
      await api(`/pulizie/richieste/${rid}/propose`, {
        method: 'POST',
        body: { accept, variation_price: variationPrice, variation_reason: variationReason, message: '' },
      })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Errore di rete')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Richieste Pulizie in arrivo</h1>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">Caricamento…</p>}
      {items?.length === 0 && <p className="text-gray-500">Nessuna richiesta compatibile al momento.</p>}

      <div className="space-y-3">
        {items?.map((r) => (
          <div key={r.richiesta_id} className="card space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">
                  {r.data_ora ? new Date(r.data_ora).toLocaleString('it-IT') : 'Data da definire'}
                </p>
                <p className="text-xs text-gray-500">{r.binario === 'persona_lf' ? 'Libretto Famiglia' : 'Impresa'}</p>
              </div>
              <p className="text-lg font-bold text-jobby-navy">€{r.price.total_client.toFixed(2)}</p>
            </div>
            {r.note && <p className="text-sm text-gray-600">{r.note}</p>}

            {r.my_proposal ? (
              <p className="text-sm text-jobby-accent font-medium">
                Proposta inviata: €{r.my_proposal.price.toFixed(2)} — in attesa del cliente
              </p>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <button
                    disabled={busyId === r.richiesta_id}
                    onClick={() => respond(r.richiesta_id, true)}
                    className="btn-primary text-sm flex-1"
                  >
                    Accetta al prezzo di listino (€{r.price.total_client.toFixed(2)})
                  </button>
                  <button
                    disabled={busyId === r.richiesta_id}
                    onClick={() => respond(r.richiesta_id, false)}
                    className="text-sm text-red-600 underline px-2"
                  >
                    Rifiuta
                  </button>
                </div>
                <details className="text-sm">
                  <summary className="text-jobby-accent cursor-pointer">Proponi un prezzo diverso</summary>
                  <div className="flex gap-2 mt-2">
                    <select
                      className="input"
                      value={customReason[r.richiesta_id] ?? VARIATION_REASONS[0].id}
                      onChange={(e) => setCustomReason((p) => ({ ...p, [r.richiesta_id]: e.target.value }))}
                    >
                      {VARIATION_REASONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.it}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      type="number"
                      step="0.5"
                      placeholder="Prezzo €"
                      value={customPrice[r.richiesta_id] ?? ''}
                      onChange={(e) => setCustomPrice((p) => ({ ...p, [r.richiesta_id]: e.target.value }))}
                    />
                    <button
                      disabled={busyId === r.richiesta_id || !customPrice[r.richiesta_id]}
                      onClick={() =>
                        respond(
                          r.richiesta_id,
                          true,
                          parseFloat(customPrice[r.richiesta_id]),
                          customReason[r.richiesta_id] ?? VARIATION_REASONS[0].id,
                        )
                      }
                      className="btn-primary text-sm whitespace-nowrap"
                    >
                      Invia
                    </button>
                  </div>
                </details>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
