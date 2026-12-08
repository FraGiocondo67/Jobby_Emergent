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
    if (!fullName.trim()) return setMsg({ ok: false, text: 'Il nome non può essere vuoto.' })
    if (mode === 'provider' && !phone.trim())
      return setMsg({ ok: false, text: 'Il telefono è obbligatorio per i fornitori.' })

    const body: Record<string, unknown> = {
      full_name: fullName.trim(),
      phone: phone.trim(),
      preferences: preferences.trim(),
    }

    const addrText = address.text.trim()
    if (addrText !== init.address.trim() && addrText) {
      const coords = addressCoords(address)
      if (!coords) return setMsg({ ok: false, text: 'Hai cambiato indirizzo: premi "Verifica indirizzo" prima di salvare.' })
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
        if (!Number.isFinite(rate) || rate < 0) return setMsg({ ok: false, text: 'Tariffa oraria non valida.' })
        body.hourly_rate = Math.round(rate * 100) / 100
      }
    }

    setBusy(true)
    try {
      await api('/profile', { method: 'PATCH', body })
      await refresh()
      setMsg({ ok: true, text: 'Dati salvati.' })
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError ? err.message : 'Salvataggio non riuscito. Riprova.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className="card space-y-4">
      <h2 className="font-semibold text-jobby-navy">Dati personali</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">Nome e cognome</label>
          <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label className="block text-sm font-medium">Telefono</label>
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
        <AddressField value={address} onChange={setAddress} label={mode === 'client' ? 'Indirizzo' : 'Indirizzo / zona di lavoro'} />
        <p className="mt-1 text-xs text-gray-500">
          {mode === 'provider'
            ? 'La posizione verificata è il punto da cui calcoliamo il tuo raggio operativo.'
            : 'Usato come punto di partenza per cercare i professionisti vicino a te.'}
          {isBoth && ' L’indirizzo vale sia per il profilo cliente sia per quello fornitore.'}
        </p>
      </div>

      {mode === 'client' && (
        <div>
          <label className="block text-sm font-medium">
            Raggio di ricerca: <span className="text-jobby-accent font-semibold">{radius} km</span>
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
            <label className="block text-sm font-medium">Presentazione</label>
            <textarea
              className="input min-h-[96px]"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={1000}
              placeholder="Racconta in poche righe la tua esperienza: la vedono i clienti."
            />
          </div>
          <div className="sm:w-1/2">
            <label className="block text-sm font-medium">Tariffa oraria indicativa (€)</label>
            <input
              className="input"
              inputMode="decimal"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              placeholder="es. 15"
            />
            <p className="mt-1 text-xs text-gray-500">Mostrata solo dove non c&apos;è un listino specifico del servizio.</p>
          </div>
        </>
      )}

      <div>
        <label className="block text-sm font-medium">Preferenze e note</label>
        <textarea
          className="input min-h-[72px]"
          value={preferences}
          onChange={(e) => setPreferences(e.target.value)}
          maxLength={500}
          placeholder={mode === 'client' ? 'es. citofono, animali in casa, orari preferiti' : 'es. disponibilità, note per i clienti'}
        />
      </div>

      {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <button type="submit" disabled={busy} className="btn-primary text-sm">
        {busy ? 'Salvataggio…' : 'Salva dati'}
      </button>
    </form>
  )
}
