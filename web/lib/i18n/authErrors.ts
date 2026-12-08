/** Messaggi di errore di Supabase Auth (in inglese) → chiave di traduzione. */
export function authErrorKey(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'auth.errors.invalidCredentials'
  if (m.includes('email not confirmed')) return 'auth.errors.emailNotConfirmed'
  if (m.includes('already registered') || m.includes('already been registered')) return 'auth.errors.alreadyRegistered'
  if (m.includes('password')) return 'auth.errors.weakPassword'
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes')) return 'auth.errors.rateLimit'
  return 'auth.errors.generic'
}
