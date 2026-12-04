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

export type OnboardingMeta = {
  role: 'client' | 'provider' | 'both'
  name?: string
  phone?: string
  address?: string
  radius_km?: number
}

export async function completeOnboardingFromMetadata(): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const meta = (user?.user_metadata as any)?.onboarding as OnboardingMeta | undefined
  if (!meta?.role) return

  const token = await getAccessToken()
  if (!token) return

  await api('/onboarding/complete', { method: 'POST', body: meta })
  // Ripulisce — non deve essere riapplicato ai login successivi.
  await supabase.auth.updateUser({ data: { onboarding: null } })
}
