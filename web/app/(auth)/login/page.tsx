'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { completeOnboardingFromMetadata } from '@/lib/onboarding'
import { useAuth } from '@/lib/AuthContext'
import { useT } from '@/lib/LanguageContext'
import { authErrorKey } from '@/lib/i18n/authErrors'
import LanguageSwitcher from '@/components/LanguageSwitcher'

export default function LoginPage() {
  const router = useRouter()
  const { refresh } = useAuth()
  const t = useT()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) {
      setError(t(authErrorKey(signInError.message)))
      setLoading(false)
      return
    }
    let applied: Awaited<ReturnType<typeof completeOnboardingFromMetadata>> = null
    try {
      applied = await completeOnboardingFromMetadata()
    } catch {
      // onboarding pendente non applicato: non blocca il login, verrà ritentato
      // al prossimo accesso (nessun dato perso — resta in user_metadata finché non riesce).
    }
    // onAuthStateChange ha già caricato /auth/me, ma con il ruolo di PRIMA
    // dell'onboarding: si ricarica, altrimenti '/' smisterebbe sul ruolo vecchio.
    if (applied) await refresh()
    // Iscritto ora come fornitore: prima di tutto sceglie i servizi offerti.
    router.replace(applied === 'provider' || applied === 'both' ? '/diventa-fornitore?nuovo=1' : '/')
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="card w-full max-w-sm space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-jobby-navy">JOBBY</h1>
          <LanguageSwitcher />
        </div>
        <p className="text-sm text-gray-500">{t('auth.login.subtitle')}</p>

        <input
          className="input"
          type="email"
          placeholder={t('auth.login.email')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder={t('auth.login.password')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? t('auth.login.submitting') : t('auth.login.submit')}
        </button>

        <p className="text-sm text-gray-500 text-center">
          {t('auth.login.noAccount')}{' '}
          <Link href="/register" className="text-jobby-accent font-medium">
            {t('auth.login.register')}
          </Link>
        </p>
      </form>
    </main>
  )
}
