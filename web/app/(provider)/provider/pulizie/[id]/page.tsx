'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { RichiestaDetail, errorMessage, statoLabel } from '@/lib/pulizie'
import DeliveryConfirm from '@/components/DeliveryConfirm'
import Stars from '@/components/Stars'

export default function ProviderLavoroPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [r, setR] = useState<RichiestaDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<RichiestaDetail>(`/pulizie/richieste/${id}`))
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  async function act(path: string, confirmText?: string, body?: unknown) {
    if (confirmText && !confirm(confirmText)) return
    setBusy(true)
    setError(null)
    try {
      await api(path, { method: 'POST', body })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loadError) return <p className="text-sm text-red-600">{loadError}</p>
  if (!r) return <p className="text-gray-400">Caricamento…</p>

  const stato = r.stato ?? ''
  const isMine = !!user && r.provider_scelto === user.id

  return (
    <div className="space-y-4">
      <Link href="/provider/pulizie/lavori" className="text-sm text-gray-500 hover:underline">
        ← I miei lavori
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">Lavoro Pulizie</h1>

      <div className="card space-y-2">
        <p>
          <span className="text-gray-500">Data/ora:</span>{' '}
          {r.data_ora ? new Date(r.data_ora).toLocaleString('it-IT') : '—'}
        </p>
        <p>
          <span className="text-gray-500">Stato:</span> {statoLabel(stato, r.conferma_pending)}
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

      {!isMine && (
        <p className="text-sm text-gray-500">Questo lavoro non è assegnato a te.</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {isMine && stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="text-sm text-gray-600">Quando sei sul posto e inizi, segna il lavoro come avviato.</p>
          <button
            onClick={() => act(`/pulizie/richieste/${id}/start`, 'Iniziare il lavoro adesso?')}
            disabled={busy}
            className="btn-primary text-sm"
          >
            {busy ? 'Attendi…' : 'Inizia il lavoro'}
          </button>
        </div>
      )}

      {isMine && stato === 'in_corso' && !r.conferma_pending && (
        <div className="card space-y-2">
          <p className="text-sm text-gray-600">
            Hai finito? Segna il lavoro come completato: poi il cliente ti mostrerà un QR (o un codice) da confermare
            per liberare il pagamento.
          </p>
          <button
            onClick={() => act(`/pulizie/richieste/${id}/complete`, 'Segnare il lavoro come completato?')}
            disabled={busy}
            className="btn-primary text-sm"
          >
            {busy ? 'Attendi…' : 'Lavoro completato'}
          </button>
        </div>
      )}

      {isMine && r.conferma_pending && <DeliveryConfirm refId={id} onConfirmed={load} />}

      {isMine && stato === 'completata' && (
        <div className="card text-sm text-gray-600">
          Lavoro confermato e pagamento liberato. In attesa della recensione del cliente.
        </div>
      )}

      {stato === 'recensita' && r.recensione && (
        <div className="card space-y-3">
          <p className="font-semibold">Recensione del cliente</p>
          <Stars value={r.recensione.rating} size="text-xl" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}

          {r.recensione.reply ? (
            <div className="border-l-4 border-jobby-accent/40 pl-3">
              <p className="text-xs text-gray-500">La tua risposta</p>
              <p className="text-sm text-gray-700">{r.recensione.reply}</p>
            </div>
          ) : (
            isMine && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  act(`/pulizie/richieste/${id}/review/reply`, undefined, { reply })
                }}
                className="space-y-2"
              >
                <textarea
                  className="input min-h-[70px]"
                  placeholder="Rispondi alla recensione"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  maxLength={1000}
                />
                <button type="submit" disabled={busy || !reply.trim()} className="btn-primary text-sm">
                  {busy ? 'Invio…' : 'Invia risposta'}
                </button>
              </form>
            )
          )}
        </div>
      )}
    </div>
  )
}
