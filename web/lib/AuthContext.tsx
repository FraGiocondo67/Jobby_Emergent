'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { api, ApiError } from './api'

export interface JobbyUser {
  id: string
  auth_id?: string
  email: string
  full_name: string
  role: 'client' | 'provider' | 'both' | 'admin'
  status: string
  onboarding_completed?: boolean
  [key: string]: unknown
}

interface AuthState {
  user: JobbyUser | null
  loading: boolean
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  refresh: async () => {},
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<JobbyUser | null>(null)
  const [loading, setLoading] = useState(true)

  async function refresh() {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      // GET /api/auth/me (backend/routers/auth.py) — risponde con i campi
      // "flat" già risolti (role sovrascritto a "business" per le attività
      // di prossimità, onboarding_completed, ecc.) SPARSI alla radice della
      // risposta, non dentro `user` — `user`/`client_profile`/
      // `provider_profile` sono annidati solo per chi li legge così (stesso
      // contratto già usato da jobby-web storico). Usiamo la radice.
      const me = await api<JobbyUser>('/auth/me')
      setUser(me)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await supabase.auth.signOut()
      }
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      refresh()
    })
    return () => sub.subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function signOut() {
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
