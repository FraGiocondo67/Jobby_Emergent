'use client'

/**
 * Campo indirizzo con geocoding reale, condiviso da tutte le verticali
 * (estratto dal form Pulizie, commit 2549613). Le coordinate valgono solo per
 * il testo esatto che è stato verificato: se il cliente modifica l'indirizzo,
 * vanno riconfermate (niente fallback silenzioso su coordinate fisse).
 *
 * Usa il proxy Next.js /api/geocode (Nominatim/OSM, vedi app/api/geocode).
 */
import { useState } from 'react'
import { useT } from '@/lib/LanguageContext'
import { tt } from '@/lib/i18n'

export interface GeoPoint {
  lat: number
  lng: number
  label: string
  /** Testo del campo al momento della verifica. */
  forAddress: string
  source: 'address' | 'device'
}

export interface AddressValue {
  text: string
  geo: GeoPoint | null
}

export const EMPTY_ADDRESS: AddressValue = { text: '', geo: null }

/** Coordinate confermate per il testo attuale, oppure null. */
export function addressCoords(v: AddressValue): { lat: number; lng: number } | null {
  return v.geo && v.geo.forAddress === v.text ? { lat: v.geo.lat, lng: v.geo.lng } : null
}

function mapEmbedUrl(lat: number, lng: number) {
  const d = 0.004
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`
}

async function geocode(params: Record<string, string>): Promise<{ lat: number; lng: number; label: string }> {
  const res = await fetch(`/api/geocode?${new URLSearchParams(params)}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? tt('ui.address.geocodeFailed'))
  return data
}

export default function AddressField({
  value,
  onChange,
  label,
}: {
  value: AddressValue
  onChange: (v: AddressValue) => void
  label?: string
}) {
  const t = useT()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const coords = addressCoords(value)
  const geo = value.geo

  async function confirmAddress() {
    const q = value.text.trim()
    if (q.length < 5) {
      setError(t('ui.address.tooShort'))
      return
    }
    setLoading(true)
    setError(null)
    try {
      const r = await geocode({ q })
      onChange({ text: value.text, geo: { ...r, forAddress: value.text, source: 'address' } })
    } catch (err) {
      onChange({ text: value.text, geo: null })
      setError(t('ui.address.geocodeFailed'))
    } finally {
      setLoading(false)
    }
  }

  // Scorciatoia opzionale: posizione del dispositivo → indirizzo normalizzato nel campo.
  function useMyLocation() {
    if (!navigator.geolocation) {
      setError(t('ui.address.noGeolocation'))
      return
    }
    setLoading(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await geocode({ lat: String(pos.coords.latitude), lng: String(pos.coords.longitude) })
          onChange({ text: r.label, geo: { ...r, forAddress: r.label, source: 'device' } })
        } catch (err) {
          setError(t('ui.address.geocodeFailed'))
        } finally {
          setLoading(false)
        }
      },
      () => {
        setLoading(false)
        setError(t('ui.address.permissionDenied'))
      },
    )
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium">{label ?? t('ui.address.label')}</label>
      <div className="flex gap-2">
        <input
          className="input flex-1"
          value={value.text}
          onChange={(e) => onChange({ text: e.target.value, geo: value.geo })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              confirmAddress()
            }
          }}
          placeholder={t('ui.address.placeholder')}
          required
        />
        <button
          type="button"
          onClick={confirmAddress}
          disabled={loading || !!coords}
          className="btn-primary whitespace-nowrap px-3 text-sm disabled:opacity-50"
        >
          {loading ? t('ui.address.verifying') : coords ? t('ui.address.verified') : t('ui.address.verify')}
        </button>
      </div>
      <button type="button" onClick={useMyLocation} disabled={loading} className="text-xs text-jobby-accent underline">
        {t('ui.address.useMyLocation')}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {geo && !coords && !error && (
        <p className="text-sm text-amber-600">{t('ui.address.changed')}</p>
      )}
      {coords && geo && (
        <div className="space-y-2 rounded-lg border border-gray-200 p-2">
          <p className="text-sm">
            <span className="text-gray-500">{t('ui.address.found')} </span>
            <strong>{geo.label}</strong>
          </p>
          <iframe
            title={t('ui.address.mapTitle')}
            src={mapEmbedUrl(geo.lat, geo.lng)}
            className="h-48 w-full rounded border-0"
            loading="lazy"
          />
          <p className="text-xs text-gray-500">{t('ui.address.wrongPoint')}</p>
        </div>
      )}
    </div>
  )
}
