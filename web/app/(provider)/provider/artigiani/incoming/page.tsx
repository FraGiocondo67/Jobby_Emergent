'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { ArtConfig, ArtRichiesta, errorMessage, eur } from '@/lib/artigiani'

export default function ArtigianiIncomingPage() {
  const [items, setItems] = useState<ArtRichiesta[] | null>(null)
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    try {
      setItems(await api<ArtRichiesta[]>('/artigiani/incoming'))
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
    api<ArtConfig>('/artigiani/config').then(setConfig).catch(() => {})
  }, [load])

  async function respond(rid: string, accept: boolean) {
    if (!accept && !confirm('Rifiutare questa richiesta? Non la vedrai più.')) return
    setBusyId(rid)
    setError(null)
    try {
      await api(`/artigiani/richieste/${rid}/propose`, { method: 'POST', body: { accept, message: messages[rid] ?? '' } })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Richieste Artigiani in arrivo</h1>
      <p className="text-sm text-gray-600">
        Il prezzo è calcolato dal tuo{' '}
        <Link href="/provider/artigiani/listino" className="text-jobby-accent underline">
          listino
        </Link>
        . L’indirizzo esatto lo vedi solo se il cliente ti conferma.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">Caricamento…</p>}
      {items?.length === 0 && (
        <p className="text-gray-500">Nessuna richiesta compatibile al momento. Controlla di aver configurato il listino.</p>
      )}

      <div className="space-y-3">
        {items?.map((r) => {
          const m = config?.mestieri.find((x) => x.id === r.mestiere)
          const fascia = r.urgente
            ? config?.fasce_urgenza.find((f) => f.id === r.fascia_urgenza)?.it
            : config?.fasce_orarie.find((f) => f.id === r.fascia_oraria)?.it
          return (
            <div key={r.richiesta_id} className="card space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {m?.icon ?? '🛠️'} {m?.it ?? r.mestiere}
                    {r.urgente && <span className="ml-2 text-xs text-jobby-accent">⚡ urgente</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {r.modalita === 'paniere' ? `Prezzo fisso: ${r.intervento?.it ?? ''}` : 'Sopralluogo / diagnosi'}
                    {' · '}
                    {r.urgente ? fascia : `${r.data_ora ?? ''} ${fascia ?? ''}`}
                    {r.binario === 'persona_lf' && ' · Libretto Famiglia'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-jobby-navy">{eur(r.my_price)}</p>
                  <p className="text-[11px] text-gray-500">{r.modalita === 'paniere' ? 'intervento' : 'diritto di chiamata'}</p>
                </div>
              </div>
              {r.descrizione && <p className="text-sm text-gray-700">{r.descrizione}</p>}

              {r.my_proposal ? (
                <p className="text-sm text-jobby-accent font-medium">
                  Proposta inviata: {eur(r.my_proposal.prezzo)} — in attesa del cliente
                </p>
              ) : r.my_price == null ? (
                <p className="text-sm text-amber-700">
                  Manca il prezzo per questo intervento nel tuo listino.{' '}
                  <Link href="/provider/artigiani/listino" className="underline">
                    Completa il listino
                  </Link>
                </p>
              ) : (
                <div className="space-y-2">
                  <input
                    className="input text-sm"
                    placeholder="Messaggio per il cliente (facoltativo)"
                    value={messages[r.richiesta_id] ?? ''}
                    onChange={(e) => setMessages((p) => ({ ...p, [r.richiesta_id]: e.target.value }))}
                    maxLength={300}
                  />
                  <div className="flex gap-2">
                    <button
                      disabled={busyId === r.richiesta_id}
                      onClick={() => respond(r.richiesta_id, true)}
                      className="btn-primary text-sm flex-1"
                    >
                      Proponiti a {eur(r.my_price)}
                    </button>
                    <button
                      disabled={busyId === r.richiesta_id}
                      onClick={() => respond(r.richiesta_id, false)}
                      className="text-sm text-red-600 underline px-2"
                    >
                      Rifiuta
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
