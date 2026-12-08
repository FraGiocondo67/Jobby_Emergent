'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useT } from '@/lib/LanguageContext'

export interface SignaturePadHandle {
  /** PNG data URI della firma, o null se il riquadro è vuoto. */
  toDataUrl: () => string | null
  clear: () => void
}

/**
 * Firma disegnata a mano (mouse, dito o penna) — equivalente web del
 * SignaturePad dell'app mobile, usato per la delega Libretto Famiglia
 * (POST /onboarding/lf/delega, campo signature_svg = data URI immagine).
 */
const SignaturePad = forwardRef<SignaturePadHandle, { onChange?: (empty: boolean) => void }>(function SignaturePad(
  { onChange },
  ref,
) {
  const t = useT()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    // Risoluzione reale = dimensione mostrata × devicePixelRatio (tratto nitido).
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#01122A'
  }, [])

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = e.currentTarget.getContext('2d')
    if (!ctx) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const p = point(e)
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const ctx = e.currentTarget.getContext('2d')
    if (!ctx) return
    const p = point(e)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    if (empty) {
      setEmpty(false)
      onChange?.(false)
    }
  }

  function up() {
    drawing.current = false
  }

  function clear() {
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.restore()
    setEmpty(true)
    onChange?.(true)
  }

  useImperativeHandle(ref, () => ({
    toDataUrl: () => (empty || !canvasRef.current ? null : canvasRef.current.toDataURL('image/png')),
    clear,
  }))

  return (
    <div className="space-y-1">
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
        className="w-full h-40 rounded-xl border-2 border-dashed border-gray-300 bg-white touch-none cursor-crosshair"
      />
      <div className="flex justify-between text-xs text-gray-500">
        <span>{t('provider.signature.hint')}</span>
        <button type="button" onClick={clear} className="text-jobby-accent">
          {t('provider.signature.clear')}
        </button>
      </div>
    </div>
  )
})

export default SignaturePad
