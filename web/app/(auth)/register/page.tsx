'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import type { OnboardingMeta } from '@/lib/onboarding'

export default function RegisterPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    // Pilota (v. JOBBY_jobbyweb_backend_mapping.md): per questo primo giro
    // solo l'area Cliente è collegata — provider/business arrivano con le
    // prossime verticali, un blocco alla volta.
    const onboarding: OnboardingMeta = { role: 'client', name }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { onboarding } },
    })
    setLoading(false)
    if (signUpError) {
      setError(signUpError.message)
      return
    }
    setDone(true)
  }

  if (done) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="card w-full max-w-sm text-center space-y-3">
          <h1 className="text-xl font-bold text-jobby-navy">Controlla la tua email</h1>
          <p className="text-sm text-gray-500">
            Ti abbiamo mandato un link di conferma. Una volta confermato, accedi normalmente.
          </p>
          <button className="btn-primary w-full" onClick={() => router.replace('/login')}>
            Vai al login
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="card w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-jobby-navy">JOBBY</h1>
        <p className="text-sm text-gray-500">Crea un account cliente</p>

        <input
          className="input"
          type="text"
          placeholder="Nome e cognome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className="input"
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Password (min. 6 caratteri)"
          value={password}
          minLength={6}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Creazione account…' : 'Registrati'}
        </button>

        <p className="text-sm text-gray-500 text-center">
          Hai già un account?{' '}
          <Link href="/login" className="text-jobby-accent font-medium">
            Accedi
          </Link>
        </p>
      </form>
    </main>
  )
}
