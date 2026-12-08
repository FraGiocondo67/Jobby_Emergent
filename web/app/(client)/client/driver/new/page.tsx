'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import AddressField, { EMPTY_ADDRESS, addressCoords, type AddressValue } from '@/components/AddressField'
import PaymentMethodCard from '@/components/PaymentMethodCard'
import {
  DriverConfig,
  DriverRichiesta,
  Estimate,
  Tipo,
  errorMessage,
  eur,
  localInputToIso,
} from '@/lib/driver'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

function nowLocalInput(offsetMin = 0): string {
  const d = new Date(Date.now() + offsetMin * 60000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function fromShortcut(s: { it: string; en?: string; lat: number; lng: number }): AddressValue {
  const label = loc(s)
  return { text: label, geo: { lat: s.lat, lng: s.lng, label, forAddress: label, source: 'address' } }
}

function Shortcuts({ config, onPick }: { config: DriverConfig | null; onPick: (v: AddressValue) => void }) {
  if (!config?.shortcuts?.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {config.shortcuts.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onPick(fromShortcut(s))}
          className="rounded-full border border-gray-200 px-3 py-1 text-xs hover:border-jobby-accent"
        >
          {s.icon} {loc(s)}
        </button>
      ))}
    </div>
  )
}

export default function DriverNewPage() {
  const router = useRouter()
  const t = useT()
  const { user } = useAuth()
  const [config, setConfig] = useState<DriverConfig | null>(null)
  const [tipo, setTipo] = useState<Tipo>('ncc')
  const [partenza, setPartenza] = useState<AddressValue>(EMPTY_ADDRESS)
  const [destinazione, setDestinazione] = useState<AddressValue>(EMPTY_ADDRESS)
  const [pickup, setPickup] = useState(nowLocalInput(60))
  const [classe, setClasse] = useState('standard')
  const [passeggeri, setPasseggeri] = useState(1)
  const [bagagli, setBagagli] = useState(0)
  const [flight, setFlight] = useState('')
  const [altroPasseggero, setAltroPasseggero] = useState(false)
  const [passeggeroNome, setPasseggeroNome] = useState('')
  const [passeggeroTel, setPasseggeroTel] = useState('')
  const [minore, setMinore] = useState(false)
  const [minoreConsenso, setMinoreConsenso] = useState(false)
  const [special, setSpecial] = useState<string[]>([])
  const [ritornoOn, setRitornoOn] = useState(false)
  const [ritornoAt, setRitornoAt] = useState('')
  const [note, setNote] = useState('')
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<DriverConfig>('/driver/config')
      .then(setConfig)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const from = addressCoords(partenza)
  const to = addressCoords(destinazione)
  const classeInfo = config?.vehicle_classes.find((c) => c.id === classe)
  const maxSeats = classeInfo?.seats ?? 8
  const pickupIso = useMemo(() => localInputToIso(pickup), [pickup])

  useEffect(() => {
    if (passeggeri > maxSeats) setPasseggeri(maxSeats)
  }, [maxSeats, passeggeri])

  // Stima automatica (POST /driver/estimate non crea nulla).
  useEffect(() => {
    setEstimate(null)
    if (!from || !to) return
    let alive = true
    const timer = setTimeout(async () => {
      setEstimating(true)
      try {
        const est = await api<Estimate>('/driver/estimate', {
          method: 'POST',
          body: {
            tipo,
            classe,
            from_lat: from.lat,
            from_lng: from.lng,
            to_lat: to.lat,
            to_lng: to.lng,
            pickup_at: pickupIso,
            ritorno: ritornoOn ? { pickup_at: localInputToIso(ritornoAt) } : null,
          },
        })
        if (alive) setEstimate(est)
      } catch {
        if (alive) setEstimate(null)
      } finally {
        if (alive) setEstimating(false)
      }
    }, 400)
    return () => {
      alive = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from?.lat, from?.lng, to?.lat, to?.lng, tipo, classe, pickupIso, ritornoOn, ritornoAt])

  function toggleSpecial(id: string) {
    setSpecial((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!from) return setError(t('driver.client.errFrom'))
    if (!to) return setError(t('driver.client.errTo'))
    if (!pickup) return setError(t('driver.client.errPickup'))
    if (new Date(pickup).getTime() < Date.now() - 60000) return setError(t('driver.client.errPast'))
    if (altroPasseggero && (!passeggeroNome.trim() || !passeggeroTel.trim()))
      return setError(t('driver.client.errPassenger'))
    if (minore && !minoreConsenso) return setError(t('driver.client.errMinor'))
    if (ritornoOn) {
      if (!ritornoAt) return setError(t('driver.client.errReturnAt'))
      if (new Date(ritornoAt).getTime() <= new Date(pickup).getTime())
        return setError(t('driver.client.errReturnAfter'))
    }

    setBusy(true)
    try {
      const out = await api<DriverRichiesta>('/driver/richieste', {
        method: 'POST',
        body: {
          tipo,
          classe,
          partenza: { label: partenza.geo?.label || partenza.text, lat: from.lat, lng: from.lng },
          destinazione: { label: destinazione.geo?.label || destinazione.text, lat: to.lat, lng: to.lng },
          pickup_at: pickupIso,
          flight_number: flight.trim(),
          passeggeri,
          bagagli,
          passeggero_nome: altroPasseggero ? passeggeroNome.trim() : '',
          passeggero_tel: altroPasseggero ? passeggeroTel.trim() : '',
          minore,
          minore_consenso: minore && minoreConsenso,
          special,
          ritorno: ritornoOn ? { pickup_at: localInputToIso(ritornoAt) } : null,
          note: note.trim(),
        },
      })
      router.push(`/client/driver/${out.richiesta_id}`)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const needsCard = !user?.default_payment_method_id

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Link href="/client/driver" className="text-sm text-gray-500 hover:underline">
        {t('driver.client.backToList')}
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">{t('driver.client.newTitle')}</h1>

      <div className="card space-y-3">
        <p className="font-semibold">{t('driver.client.serviceType')}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              { id: 'ncc', t: t('driver.client.nccTitle'), d: t('driver.client.nccDesc') },
              { id: 'taxi', t: 'TAXI', d: t('driver.client.taxiDesc') },
            ] as const
          ).map((o) => (
            <label
              key={o.id}
              className={`cursor-pointer rounded-xl border p-3 ${tipo === o.id ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
            >
              <input type="radio" className="sr-only" checked={tipo === o.id} onChange={() => setTipo(o.id)} />
              <span className="block font-medium">{o.t}</span>
              <span className="block text-xs text-gray-500">{o.d}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="card space-y-3">
        <AddressField value={partenza} onChange={setPartenza} label={t('driver.client.from')} />
        <Shortcuts config={config} onPick={setPartenza} />
      </div>
      <div className="card space-y-3">
        <AddressField value={destinazione} onChange={setDestinazione} label={t('driver.client.to')} />
        <Shortcuts config={config} onPick={setDestinazione} />
      </div>

      <div className="card space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium">{t('driver.client.pickupAt')}</label>
            <input className="input" type="datetime-local" value={pickup} min={nowLocalInput()} onChange={(e) => setPickup(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium">{t('driver.client.flight')}</label>
            <input className="input" value={flight} onChange={(e) => setFlight(e.target.value)} placeholder={t('driver.client.flightPh')} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ritornoOn} onChange={(e) => setRitornoOn(e.target.checked)} />
          {t('driver.client.returnToo')}
        </label>
        {ritornoOn && (
          <div className="sm:w-1/2">
            <label className="block text-sm font-medium">{t('driver.client.returnAt')}</label>
            <input className="input" type="datetime-local" value={ritornoAt} min={pickup} onChange={(e) => setRitornoAt(e.target.value)} />
            {tipo === 'ncc' && <p className="mt-1 text-xs text-gray-500">{t('driver.client.returnDiscount')}</p>}
          </div>
        )}
      </div>

      <div className="card space-y-3">
        <p className="font-semibold">{t('driver.client.vehicle')}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {config?.vehicle_classes.map((c) => (
            <label
              key={c.id}
              className={`cursor-pointer rounded-xl border p-3 text-sm ${classe === c.id ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
            >
              <input type="radio" className="sr-only" checked={classe === c.id} onChange={() => setClasse(c.id)} />
              <span className="block font-medium">
                {c.icon} {loc(c)}
              </span>
              <span className="block text-xs text-gray-500">{t('driver.client.upToSeats', { n: c.seats })}</span>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:w-2/3">
          <div>
            <label className="block text-sm font-medium">{t('driver.client.passengers')}</label>
            <input
              className="input"
              type="number"
              min={1}
              max={maxSeats}
              value={passeggeri}
              onChange={(e) => setPasseggeri(Math.max(1, Math.min(maxSeats, Number(e.target.value) || 1)))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium">{t('driver.client.luggage')}</label>
            <input
              className="input"
              type="number"
              min={0}
              max={20}
              value={bagagli}
              onChange={(e) => setBagagli(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
        </div>
        {!!config?.special_needs.length && (
          <div className="space-y-1">
            <p className="text-sm font-medium">{t('driver.client.special')}</p>
            {config.special_needs.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={special.includes(s.id)} onChange={() => toggleSpecial(s.id)} />
                {loc(s)}
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="card space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={altroPasseggero} onChange={(e) => setAltroPasseggero(e.target.checked)} />
          {t('driver.client.otherPassenger')}
        </label>
        {altroPasseggero && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium">{t('driver.client.passengerName')}</label>
              <input className="input" value={passeggeroNome} onChange={(e) => setPasseggeroNome(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium">{t('driver.client.passengerPhone')}</label>
              <input className="input" type="tel" value={passeggeroTel} onChange={(e) => setPasseggeroTel(e.target.value)} />
            </div>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={minore}
            onChange={(e) => {
              setMinore(e.target.checked)
              if (!e.target.checked) setMinoreConsenso(false)
            }}
          />
          {t('driver.client.minor')}
        </label>
        {minore && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm space-y-2">
            <p>
              {t('driver.client.minorInfo', { age: config?.min_age ?? 16 })}
            </p>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" checked={minoreConsenso} onChange={(e) => setMinoreConsenso(e.target.checked)} />
              <span>{t('driver.client.minorConsent')}</span>
            </label>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium">{t('driver.client.notesDriver')}</label>
          <textarea className="input min-h-[72px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </div>
      </div>

      <div className="card space-y-1">
        <p className="font-semibold">{t('driver.client.estimate')}</p>
        {!from || !to ? (
          <p className="text-sm text-gray-500">{t('driver.client.verifyBoth')}</p>
        ) : estimating && !estimate ? (
          <p className="text-sm text-gray-400">{t('driver.client.calculating')}</p>
        ) : estimate ? (
          <>
            <p className="text-sm text-gray-600">
              {t('driver.client.about', { km: estimate.route.distance_km, min: estimate.route.duration_min })}
              {estimate.ritorno_route ? t('driver.client.oneWay') : ''}
            </p>
            {estimate.tipo === 'taxi' ? (
              <>
                <p className="text-lg font-bold text-jobby-navy">{t('driver.client.estimateValue', { price: eur(estimate.estimate) })}</p>
                <p className="text-xs text-gray-500">{t('driver.client.estimateNotPrice')}</p>
              </>
            ) : estimate.min != null ? (
              <p className="text-lg font-bold text-jobby-navy">
                {estimate.min === estimate.max ? eur(estimate.min) : `${eur(estimate.min)} – ${eur(estimate.max)}`}
              </p>
            ) : null}
            <p className="text-xs text-gray-500">
              {estimate.providers > 0
                ? t('driver.client.driversAvailable', { n: estimate.providers })
                : t('driver.client.noDrivers')}
            </p>
          </>
        ) : (
          <p className="text-sm text-gray-500">{t('driver.client.noEstimate')}</p>
        )}
      </div>

      {needsCard && <PaymentMethodCard compact />}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !config} className="btn-primary w-full">
        {busy ? t('driver.client.publishing') : t('driver.client.requestRide')}
      </button>
    </form>
  )
}
