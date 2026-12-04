/**
 * jobby-web-v2 — client Supabase Auth.
 *
 * Stesso progetto Supabase di backend (Jobby_Emergent/backend) e app mobile
 * (Jobby_Emergent/frontend): un solo database, un solo progetto Auth. Login/
 * signup avvengono qui lato client con l'SDK (nessun endpoint custom
 * /auth/register sul backend — quella riga è stata rimossa nel Blocco 1,
 * vedi backend/routers/auth.py). Il backend si limita a verificare il JWT
 * che questo client ottiene (deps_pg.get_current_user) e la riga
 * public.users viene creata automaticamente al signup da un trigger
 * Postgres (on_auth_user_created).
 */
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
})

/** Token di sessione corrente, con refresh automatico se vicino a scadere. */
export async function getAccessToken(): Promise<string | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) return null
  const now = Math.floor(Date.now() / 1000)
  if ((session.expires_at ?? 0) - now < 300) {
    const { data } = await supabase.auth.refreshSession()
    return data.session?.access_token ?? null
  }
  return session.access_token
}
