'use client'

/**
 * Lato FORNITORE della conferma a fine lavoro (Blocco 10): scansiona con la
 * fotocamera il QR mostrato dal cliente (POST /delivery/confirm) oppure
 * digita il codice a 6 cifre (POST /delivery/confirm-code). Compatibile con
 * il QR dell'app mobile (prefisso "JOBBY:"). Fa anche polling su
 * /delivery/status, così si aggiorna se la conferma arriva in altro modo
 * (es. auto-rilascio dopo 24h).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { api } from '@/lib/api'
import { errorMessage, tokenFromQr } from '@/lib/pulizie'

type Mode = 'idle' | 'scan' | 'code'

export default function DeliveryConfirm({ refId, onConfirmed }: { refId: string; onConfirmed: () => void }) {
  const [mode, setMode] = useState<Mode>('idle')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const iv = setInterval(async () => {
      try {
        const s = await api<{ pending: boolean }>(`/delivery/status/${refId}`)
        if (!s.pending) onConfirmed()
      } catch {
        /* riprova al prossimo giro */
      }
    }, 5000)
    return () => clearInterval(iv)
  }, [refId, onConfirmed])

  const confirmToken = useCallback(
    async (token: string) => {
      setBusy(true)
      setError(null)
      try {
        await api('/delivery/confirm', { method: 'POST', body: { token } })
        setMode('idle')
        onConfirmed()
      } catch (err) {
        setError(errorMessage(err))
        setMode('idle')
      } finally {
        setBusy(false)
      }
    },
    [onConfirmed],
  )

  async function confirmCode(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/delivery/confirm-code', { method: 'POST', body: { ref_id: refId, code } })
      onConfirmed()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-3 border-2 border-jobby-accent/30">
      <p className="font-semibold">Conferma fine lavoro</p>
      <p className="text-sm text-gray-600">
        Chiedi al cliente di aprire la richiesta e scansiona il suo QR, oppure digita il codice a 6 cifre che vede
        sullo schermo. Il pagamento si libera dopo la conferma.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {mode === 'scan' && (
        <QrScanner
          onResult={(data) => confirmToken(tokenFromQr(data))}
          onError={(msg) => {
            setError(msg)
            setMode('code')
          }}
          onCancel={() => setMode('idle')}
        />
      )}

      {mode === 'code' && (
        <form onSubmit={confirmCode} className="flex gap-2">
          <input
            className="input text-center tracking-widest text-lg"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            aria-label="Codice a 6 cifre del cliente"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            autoFocus
          />
          <button type="submit" disabled={busy || code.length !== 6} className="btn-primary whitespace-nowrap">
            {busy ? 'Verifica…' : 'Conferma'}
          </button>
        </form>
      )}

      {mode !== 'scan' && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setMode('scan')} disabled={busy} className="btn-primary text-sm">
            📷 Scansiona QR
          </button>
          {mode !== 'code' && (
            <button onClick={() => setMode('code')} disabled={busy} className="text-sm text-jobby-accent underline px-2">
              Inserisci il codice
            </button>
          )}
        </div>
      )}
      {busy && mode === 'idle' && <p className="text-sm text-gray-500">Verifica in corso…</p>}
    </div>
  )
}

function QrScanner({
  onResult,
  onError,
  onCancel,
}: {
  onResult: (data: string) => void
  onError: (msg: string) => void
  onCancel: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const doneRef = useRef(false)

  useEffect(() => {
    let stream: MediaStream | null = null
    let raf = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    function tick() {
      const video = videoRef.current
      if (!doneRef.current && video && ctx && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
        if (hit?.data) {
          doneRef.current = true
          onResult(hit.data)
          return
        }
      }
      raf = requestAnimationFrame(tick)
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        onError('Fotocamera non disponibile su questo dispositivo: inserisci il codice a 6 cifre.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        raf = requestAnimationFrame(tick)
      } catch {
        onError('Accesso alla fotocamera negato o non disponibile: inserisci il codice a 6 cifre.')
      }
    }
    start()

    return () => {
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-2">
      <div className="relative w-full max-w-xs mx-auto aspect-square bg-black rounded-xl overflow-hidden">
        <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
        <div className="absolute inset-8 border-2 border-white/70 rounded-lg pointer-events-none" />
      </div>
      <button onClick={onCancel} className="text-sm text-gray-500 underline block mx-auto">
        Annulla
      </button>
    </div>
  )
}
