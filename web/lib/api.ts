/**
 * jobby-web-v2 — client del backend FastAPI condiviso (Render), lo stesso
 * usato dall'app mobile (Jobby_Emergent/frontend) e da jobby-admin.
 *
 * A differenza del vecchio jobby-web (che per la maggior parte delle
 * funzionalità scriveva/leggeva Supabase direttamente, vedi
 * JOBBY_jobbyweb_backend_mapping.md — Verifica 03/12/2026), qui si parla
 * SEMPRE col backend. Nessuna query Supabase diretta per dati applicativi:
 * l'unico uso di Supabase lato client è l'autenticazione (lib/supabase.ts).
 */
import { tt } from './i18n'
import { getAccessToken } from './supabase'

const BACKEND_URL = (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'https://jobby-backend-a2s1.onrender.com').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message: string, public status: number, public detail?: unknown) {
    super(message)
  }
}

export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', body, auth = true } = opts
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }

  if (auth) {
    const token = await getAccessToken()
    if (!token) throw new ApiError(tt('errors.session_expired'), 401)
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${BACKEND_URL}/api${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  })

  const isJson = res.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await res.json().catch(() => null) : null

  if (!res.ok) {
    const raw = payload?.detail ?? payload?.error ?? payload?.message
    const message = typeof raw === 'string' ? raw : `Errore ${res.status} dal backend`
    throw new ApiError(message, res.status, raw)
  }
  return payload as T
}
