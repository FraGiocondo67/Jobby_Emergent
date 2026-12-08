'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import type { OnboardingMeta, OnboardingRole } from '@/lib/onboarding'
import { useT } from '@/lib/LanguageContext'
import { authErrorKey } from '@/lib/i18n/authErrors'
import LanguageSwitcher from '@/components/LanguageSwitcher'

const ROLES: { id: OnboardingRole; icon: string; key: string }[] = [
  { id: 'client', icon: '🙋', key: 'roleClient' },
  { id: 'provider', icon: '🧰', key: 'roleProvider' },
  { id: 'both', icon: '🔄', key: 'roleBoth' },
]

export default function RegisterPage() {
  const router = useRouter()
  const t = useT()
  const [role, setRole] = useState<OnboardingRole>('client')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const isProvider = role !== 'client'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    // Applicato a POST /onboarding/complete al primo login (lib/onboarding.ts).
    // I servizi offerti si scelgono subito dopo, in /diventa-fornitore: prima
    // della conferma email non c'è una sessione per leggere le categorie.
    const onboarding: OnboardingMeta = { role, name: name.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}) }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { onboarding } },
    })
    setLoading(false)
    if (signUpError) {
      setError(t(authErrorKey(signUpError.message)))
      return
    }
    setDone(true)
  }

  if (done) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="card w-full max-w-sm text-center space-y-3">
          <h1 className="text-xl font-bold text-jobby-navy">{t('auth.register.checkEmailTitle')}</h1>
          <p className="text-sm text-gray-500">{t('auth.register.checkEmailText')}</p>
          {isProvider && <p className="text-sm text-gray-500">{t('auth.register.checkEmailProvider')}</p>}
          <button className="btn-primary w-full" onClick={() => router.replace('/login')}>
            {t('auth.register.goToLogin')}
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8">
      <form onSubmit={handleSubmit} className="card w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-jobby-navy">JOBBY</h1>
          <LanguageSwitcher />
        </div>
        <p className="text-sm text-gray-500">{t('auth.register.subtitle')}</p>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium mb-1">{t('auth.register.roleQuestion')}</legend>
          {ROLES.map((r) => (
            <label
              key={r.id}
              className={`flex items-start gap-3 rounded-xl border-2 p-3 cursor-pointer transition-colors ${
                role === r.id ? 'border-jobby-accent bg-orange-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <input
                type="radio"
                name="role"
                value={r.id}
                checked={role === r.id}
                onChange={() => setRole(r.id)}
                className="sr-only"
              />
              <span className="text-2xl leading-none">{r.icon}</span>
              <span>
                <span className="block font-semibold">{t(`auth.register.${r.key}`)}</span>
                <span className="block text-xs text-gray-500">{t(`auth.register.${r.key}Desc`)}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <input
          className="input"
          type="text"
          placeholder={t('auth.register.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className="input"
          type="tel"
          placeholder={isProvider ? t('auth.register.phoneProvider') : t('auth.register.phoneOptional')}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required={isProvider}
        />
        <input
          className="input"
          type="email"
          placeholder={t('auth.register.email')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder={t('auth.register.password')}
          value={password}
          minLength={6}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? t('auth.register.submitting') : t('auth.register.submit')}
        </button>

        <p className="text-sm text-gray-500 text-center">
          {t('auth.register.haveAccount')}{' '}
          <Link href="/login" className="text-jobby-accent font-medium">
            {t('auth.register.login')}
          </Link>
        </p>
      </form>
    </main>
  )
}
