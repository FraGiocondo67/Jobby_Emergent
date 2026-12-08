'use client'

/**
 * "Dati personali" per Impostazioni cliente/fornitore → PATCH /profile
 * (backend/routers/profile.py, un'unica chiamata). Precompilato da
 * GET /auth/me (campi annidati client_profile/provider_profile); dopo il
 * salvataggio refresh() del contesto auth.
 *
 * Indirizzo: si invia solo se è cambiato, e in quel caso con le coordinate
 * verificate (lat/lng aggiornano la posizione usata nei matching). Per un
 * utente "both" il backend scrive l'indirizzo su entrambi i profili.
 */
import { useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { useAuth, type JobbyUser } from '@/lib/AuthContext'
import { useT } from '@/lib/LanguageContext'
import AddressField, { addressCoords, type AddressValue } from '@/components/AddressField'

type Mode = 'client' | 'provider'

interface ClientProfile {
  address?: string | null
  search_radius_km?: number | null
}
interface ProviderProfile {
  bio?: string | null
  hourly_rate?: number | null
  business_data?: { address?: string | null } | null
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function initial(user: JobbyUser, mode: Mode) {
  const cp = (user.client_profile ?? null) as ClientProfile | null
  const pp = (user.provider_profile ?? null) as ProviderProfile | null
  const address =
    mode === 'client'
      ? str(cp?.address) || str(pp?.business_data?.address)
      : str(pp?.business_data?.address) || str(cp?.address)
  return {
    fullName: str(user.full_name),
    phone: str(user.phone),
    preferences: str(user.preferences),
    address,
    radius: Math.round(cp?.search_radius_km ?? 10),
    bio: str(pp?.bio),
    hourlyRate: pp?.hourly_rate != null ? String(pp.hourly_rate) : '',
  }
}

export default function PersonalDataForm({ mode }: { mode: Mode }) {
  const { user, refresh } = useAuth()
  const t = useT()
  const [init] = useState(() => initial(user!, mode))
  const [fullName, setFullName] = useState(init.fullName)
  const [phone, setPhone] = useState(init.phone)
  const [preferences, setPreferences] = useState(init.preferences)
  const [address, setAddress] = useState<AddressValue>({ text: init.address, geo: null })
  const [radius, setRadius] = useState(init.radius)
  const [bio, setBio] = useState(init.bio)
  const [hourlyRate, setHourlyRate] = useState(init.hourlyRate)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const isBoth = user?.role === 'both'

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (!fullName.trim()) return setMsg({ ok: false, text: t('ui.settings.nameRequired') })
    if (mode === 'provider' && !phone.trim())
      return setMsg({ ok: false, text: t('ui.settings.phoneRequired') })

    const body: Record<string, unknown> = {
      full_name: fullName.trim(),
      phone: phone.trim(),
      preferences: preferences.trim(),
    }

    const addrText = address.text.trim()
    if (addrText !== init.address.trim() && addrText) {
      const coords = addressCoords(address)
      if (!coords) return setMsg({ ok: false, text: t('ui.settings.verifyAddress') })
      body.address = address.text
      body.lat = coords.lat
      body.lng = coords.lng
    }

    if (mode === 'client') {
      body.search_radius_km = Math.round(radius)
    } else {
      body.bio = bio.trim()
      if (hourlyRate.trim()) {
        const rate = Number(hourlyRate.replace(',', '.'))
        if (!Number.isFinite(rate) || rate < 0) return setMsg({ ok: false, text: t('ui.settings.invalidRate') })
        body.hourly_rate = Math.round(rate * 100) / 100
      }
    }

    setBusy(true)
    try {
      await api('/profile', { method: 'PATCH', body })
      await refresh()
      setMsg({ ok: true, text: t('ui.settings.saved') })
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError ? err.message : t('ui.settings.saveFailed') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className="card space-y-4">
      <h2 className="font-semibold text-jobby-navy">{t('ui.settings.personal')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">{t('ui.settings.fullName')}</label>
          <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label className="block text-sm font-medium">{t('ui.settings.phone')}</label>
          <input
            className="input"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
            placeholder="+39 …"
          />
        </div>
      </div>

      <div>
        <AddressField value={address} onChange={setAddress} label={mode === 'client' ? t('ui.address.label') : t('ui.settings.addressProvider')} />
        <p className="mt-1 text-xs text-gray-500">
          {mode === 'provider' ? t('ui.settings.addressHintProvider') : t('ui.settings.addressHintClient')}
          {isBoth && t('ui.settings.addressShared')}
        </p>
      </div>

      {mode === 'client' && (
        <div>
          <label className="block text-sm font-medium">
            {t('ui.settings.radius')} <span className="text-jobby-accent font-semibold">{radius} km</span>
          </label>
          <input
            type="range"
            min={1}
            max={Math.max(50, init.radius)}
            step={1}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="w-full accent-jobby-accent"
          />
        </div>
      )}

      {mode === 'provider' && (
        <>
          <div>
            <label className="block text-sm font-medium">{t('ui.settings.bio')}</label>
            <textarea
              className="input min-h-[96px]"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={1000}
              placeholder={t('ui.settings.bioPlaceholder')}
            />
          </div>
          <div className="sm:w-1/2">
            <label className="block text-sm font-medium">{t('ui.settings.hourlyRate')}</label>
            <input
              className="input"
              inputMode="decimal"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              placeholder={t('ui.settings.exampleRate')}
            />
            <p className="mt-1 text-xs text-gray-500">{t('ui.settings.hourlyRateHint')}</p>
          </div>
        </>
      )}

      <div>
        <label className="block text-sm font-medium">{t('ui.settings.preferences')}</label>
        <textarea
          className="input min-h-[72px]"
          value={preferences}
          onChange={(e) => setPreferences(e.target.value)}
          maxLength={500}
          placeholder={mode === 'client' ? t('ui.settings.prefClient') : t('ui.settings.prefProvider')}
        />
      </div>

      {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <button type="submit" disabled={busy} className="btn-primary text-sm">
        {busy ? t('ui.settings.saving') : t('ui.settings.save')}
      </button>
    </form>
  )
}
