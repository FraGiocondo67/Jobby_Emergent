'use client'

/**
 * Lato CLIENTE della conferma a fine lavoro (Blocco 10): mostra il QR e il
 * codice a 6 cifre che il professionista deve scansionare/digitare per
 * liberare il pagamento. Fa polling su /delivery/status finché la conferma
 * non risulta rilasciata (o scaduta: il backend auto-rilascia dopo 24h).
 */
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { api } from '@/lib/api'
import { QR_PREFIX, errorMessage, formatCode } from '@/lib/pulizie'

interface Conf {
  token: string
  code: string
  deadline?: string
  label?: string
}

export default function DeliveryQR({ refId, onReleased }: { refId: string; onReleased: () => void }) {
  const [conf, setConf] = useState<Conf | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    api<Conf>(`/delivery/ref/${refId}`)
      .then(async (c) => {
        if (!alive) return
        setConf(c)
        setQr(await QRCode.toDataURL(`${QR_PREFIX}${c.token}`, { width: 240, margin: 1 }))
      })
      .catch((err) => {
        if (!alive) return
        // 404 = nessuna conferma attiva: già rilasciata nel frattempo.
        if ((err as { status?: number }).status === 404) onReleased()
        else setError(errorMessage(err))
      })

    const iv = setInterval(async () => {
      try {
        const s = await api<{ pending: boolean }>(`/delivery/status/${refId}`)
        if (!s.pending) onReleased()
      } catch {
        /* rete instabile: riprova al prossimo giro */
      }
    }, 5000)
    return () => {
      alive = false
      clearInterval(iv)
    }
  }, [refId, onReleased])

  return (
    <div className="card space-y-3 text-center border-2 border-jobby-accent/30">
      <p className="font-semibold">Conferma fine lavoro</p>
      <p className="text-sm text-gray-600">
        Mostra questo QR al professionista, oppure dettagli il codice. Il pagamento si libera solo dopo la sua
        conferma.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!conf && !error && <p className="text-gray-400">Caricamento…</p>}
      {qr && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qr} alt="QR di conferma fine lavoro" width={240} height={240} className="mx-auto" />
      )}
      {conf && (
        <div>
          <p className="text-xs text-gray-500">Codice</p>
          <p className="text-3xl font-bold tracking-widest text-jobby-navy" aria-live="polite">
            {formatCode(conf.code)}
          </p>
          {conf.deadline && (
            <p className="text-xs text-gray-400 mt-2">
              Senza conferma, il pagamento si libera automaticamente il{' '}
              {new Date(conf.deadline).toLocaleString('it-IT')}.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
