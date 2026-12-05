/**
 * Stesso pattern già in uso nel vecchio jobby-web (Blocco 7c) e nell'app
 * mobile: il progetto Supabase ha la conferma email attiva, quindi
 * `supabase.auth.signUp()` quasi mai restituisce una sessione attiva subito.
 * I dati del form di registrazione si salvano in `user_metadata.onboarding`
 * al momento della signUp (unico posto disponibile prima che esista una
 * sessione) e si applicano a `POST /onboarding/complete` al primo login
 * riuscito, quando finalmente c'è un token da mandare al backend.
 */
import { supabase, getAccessToken } from './supabase'
import { api } from './api'
import type { JobbyUser } from './AuthContext'

export type OnboardingRole = 'client' | 'provider' | 'both'

export type OnboardingMeta = {
  role: OnboardingRole
  name?: string
  phone?: string
  address?: string
  radius_km?: number
}

/**
 * Applica l'onboarding salvato in fase di registrazione.
 * Restituisce il ruolo applicato (null se non c'era nulla da applicare), così
 * il login può mandare chi si è iscritto come fornitore a completare il
 * profilo (servizi offerti) invece che direttamente alla dashboard.
 */
export async function completeOnboardingFromMetadata(): Promise<OnboardingRole | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const meta = (user?.user_metadata as any)?.onboarding as OnboardingMeta | undefined
  if (!meta?.role) return null

  const token = await getAccessToken()
  if (!token) return null

  await api('/onboarding/complete', { method: 'POST', body: meta })
  // Ripulisce — non deve essere riapplicato ai login successivi.
  await supabase.auth.updateUser({ data: { onboarding: null } })
  return meta.role
}

/**
 * GET /auth/me restituisce i profili annidati (routers/auth.py). Si guarda
 * l'esistenza dei profili, non `role`, perché `role` viene sovrascritto a
 * "business" per le attività di prossimità — stesso criterio dell'app mobile
 * (app/(tabs)/profile.tsx, Blocco 9).
 */
export function hasProviderProfile(user: JobbyUser | null): boolean {
  return !!user?.provider_profile
}

export function hasClientProfile(user: JobbyUser | null): boolean {
  return !!user?.client_profile
}

export function isProximityBusiness(user: JobbyUser | null): boolean {
  return !!(user?.provider_profile as { is_proximity_business?: boolean } | null | undefined)?.is_proximity_business
}

/** Servizi offerti (profiles_provider.skills, esposto come `services`). */
export function providerServices(user: JobbyUser | null): string[] {
  const s = user?.services
  return Array.isArray(s) ? (s as string[]) : []
}
