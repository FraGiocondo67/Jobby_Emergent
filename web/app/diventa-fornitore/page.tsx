'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import { api, ApiError } from '@/lib/api'
import { hasProviderProfile, providerServices } from '@/lib/onboarding'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

/** GET /categories/home (routers/categories.py) — stesso elenco dell'app mobile. */
interface HomeCategory {
  cat_id: string
  emoji: string
  label: { it: string; en: string }
}

/**
 * "Diventa fornitore" — e, per chi lo è già, modifica dei servizi offerti.
 *
 * 1. Se l'utente non ha ancora un profilo fornitore: POST /onboarding/complete
 *    con role "both" (un cliente mantiene il suo profilo cliente, vedi
 *    routers/onboarding.py). Il raggio NON si manda lì: con role "both"
 *    sovrascriverebbe anche il raggio di ricerca del profilo cliente.
 * 2. PATCH /profile con servizi (skills) e raggio operativo del profilo
 *    fornitore (operational_radius_km) — campi solo-fornitore.
 */
function DiventaFornitore() {
  const { user, loading, refresh } = useAuth()
  const router = useRouter()
  const t = useT()
  const nuovo = useSearchParams().get('nuovo') === '1'

  const [synced, setSynced] = useState(false)
  const [cats, setCats] = useState<HomeCategory[] | null>(null)
  const [catsError, setCatsError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [services, setServices] = useState<string[]>([])
  const [radius, setRadius] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Ricarica /auth/me all'arrivo: chi arriva dal login appena dopo
  // l'onboarding deve vedere il profilo fornitore appena creato.
  useEffect(() => {
    refresh().finally(() => setSynced(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!loading && synced && !user) router.replace('/login')
  }, [user, loading, synced, router])

  const already = hasProviderProfile(user)

  // Precompila una sola volta, quando /auth/me aggiornato è arrivato.
  const [prefilled, setPrefilled] = useState(false)
  useEffect(() => {
    if (!synced || !user || prefilled) return
    setName(user.full_name || '')
    setPhone(typeof user.phone === 'string' ? user.phone : '')
    setServices(providerServices(user))
    if (already && typeof user.radius_km === 'number') setRadius(user.radius_km)
    setPrefilled(true)
  }, [synced, user, already, prefilled])

  useEffect(() => {
    if (!synced || !user) return
    api<{ standard: HomeCategory[] }>('/categories/home')
      .then((r) => setCats(r.standard ?? []))
      .catch(() => setCatsError(t('client.becomeProvider.catsError')))
  }, [synced, user])

  // Servizi già salvati che non sono nell'elenco (es. categorie di prossimità
  // di un'attività): si conservano così come sono, non si possono perdere qui.
  const extraServices = useMemo(() => {
    if (!cats) return []
    const ids = new Set(cats.map((c) => c.cat_id))
    return providerServices(user).filter((s) => !ids.has(s))
  }, [cats, user])

  function toggle(id: string) {
    setServices((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setError(null)
    setBusy(true)
    try {
      if (!already) {
        await api('/onboarding/complete', {
          method: 'POST',
          body: {
            role: user.role === 'provider' ? 'provider' : 'both',
            name: name.trim(),
            phone: phone.trim(),
          },
        })
      }
      const selected = services.filter((s) => !extraServices.includes(s))
      await api('/profile', {
        method: 'PATCH',
        body: {
          full_name: name.trim(),
          phone: phone.trim(),
          services: [...selected, ...extraServices],
          operational_radius_km: radius,
        },
      })
      await refresh()
      // Chi non ha ancora inviato i documenti prosegue con la verifica
      // (/diventa-fornitore/documenti): senza, resta 'pending' e non riceve
      // richieste. Chi è già verificato o attivo torna all'area fornitore.
      // Stato letto ora dal backend (non da `user`, che qui ha ancora lo stato
      // di prima dell'onboarding: un cliente risulterebbe 'active').
      const st = await api<{ onboarding_completed: boolean; provider_state: string }>('/onboarding/provider/status').catch(() => null)
      const attivo = !!st?.provider_state?.startsWith('attivo')
      router.replace(st && !st.onboarding_completed && !attivo ? '/diventa-fornitore/documenti' : '/provider')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('ui.networkError'))
      setBusy(false)
    }
  }

  if (loading || !synced || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">{t('common.loading')}</p>
      </main>
    )
  }

  const selectedCount = services.filter((s) => !extraServices.includes(s)).length
  const canSubmit = !!name.trim() && !!phone.trim() && selectedCount > 0 && !busy

  return (
    <div className="min-h-screen">
      <header className="bg-jobby-navy text-white px-6 py-4 flex items-center justify-between">
        <Link href="/" className="font-bold text-lg">
          JOBBY
        </Link>
        {!nuovo && (
          <Link href={already ? '/provider' : '/client'} className="text-sm text-white/70 hover:text-white">
            {t('client.becomeProvider.cancel')}
          </Link>
        )}
      </header>

      <main className="max-w-xl mx-auto px-4 py-6">
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-jobby-navy">
              {already ? (nuovo ? t('client.becomeProvider.titleComplete') : t('client.becomeProvider.titleEdit')) : t('client.becomeProvider.titleNew')}
            </h1>
            <p className="text-sm text-gray-500">
              {already ? t('client.becomeProvider.introEdit') : t('client.becomeProvider.introNew')}
            </p>
          </div>

          <div className="card space-y-3">
            <p className="font-semibold">{t('client.becomeProvider.yourData')}</p>
            <input
              className="input"
              placeholder={t('client.becomeProvider.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              className="input"
              type="tel"
              placeholder={t('client.becomeProvider.phone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="card space-y-3">
            <div>
              <p className="font-semibold">{t('client.becomeProvider.whatOffer')}</p>
              <p className="text-xs text-gray-500">{t('client.becomeProvider.whatOfferHint')}</p>
            </div>
            {catsError && <p className="text-sm text-red-600">{catsError}</p>}
            {!cats && !catsError && <p className="text-sm text-gray-400">{t('client.becomeProvider.catsLoading')}</p>}
            {cats && (
              <div className="flex flex-wrap gap-2">
                {cats.map((c) => {
                  const on = services.includes(c.cat_id)
                  return (
                    <button
                      key={c.cat_id}
                      type="button"
                      onClick={() => toggle(c.cat_id)}
                      aria-pressed={on}
                      className={`px-3 py-2 rounded-xl border text-sm transition-colors ${
                        on ? 'border-jobby-accent bg-orange-50 text-jobby-navy font-medium' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {c.emoji} {loc(c.label)}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="card space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{t('client.becomeProvider.radius')}</p>
              <span className="text-jobby-accent font-semibold">{radius} km</span>
            </div>
            <input
              type="range"
              min={1}
              max={50}
              step={1}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full accent-jobby-accent"
            />
          </div>

          {!already && (
            <p className="text-xs text-gray-500">{t('client.becomeProvider.docsNote')}</p>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button type="submit" disabled={!canSubmit} className="btn-primary w-full">
            {busy ? t('client.becomeProvider.saving') : already ? t('client.becomeProvider.saveContinue') : t('client.becomeProvider.continue')}
          </button>
        </form>
      </main>
    </div>
  )
}

export default function DiventaFornitorePage() {
  const t = useT()
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center">
          <p className="text-gray-400">{t('common.loading')}</p>
        </main>
      }
    >
      <DiventaFornitore />
    </Suspense>
  )
}
