'use client'

/**
 * Lingua dell'interfaccia (Blocco 20). Nessun routing per lingua: la lingua
 * vive in questo Context + cookie `jobby_lang` (letto anche dal root layout
 * lato server, così la prima pagina esce già nella lingua giusta).
 *
 * Priorità:
 * 1. scelta esplicita fatta in questa sessione dal selettore;
 * 2. `users.preferred_lang` dell'utente loggato (GET /auth/me);
 * 3. cookie da una scelta precedente (anche da sloggato);
 * 4. italiano. Nessuna negoziazione da Accept-Language.
 *
 * Al cambio: cookie subito e, se loggato, PATCH /profile {preferred_lang}
 * (endpoint già esistente) così la preferenza segue l'account.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useAuth } from './AuthContext'
import { DEFAULT_LANG, LANG_COOKIE, type Lang, type Vars, isLang, setRuntimeLang, translate } from './i18n'

interface LanguageState {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: string, vars?: Vars) => string
}

const LanguageContext = createContext<LanguageState>({
  lang: DEFAULT_LANG,
  setLang: () => {},
  t: (key, vars) => translate(DEFAULT_LANG, key, vars),
})

function writeCookie(l: Lang) {
  document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`
}

function savePreference(l: Lang) {
  api('/profile', { method: 'PATCH', body: { preferred_lang: l } }).catch(() => {
    // non bloccante: la lingua resta comunque nel cookie
  })
}

export function LanguageProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const { user } = useAuth()
  const [lang, setLangState] = useState<Lang>(initialLang)
  // Sincrono, prima dei figli: gli helper fuori da React (tt/loc) usano questa.
  setRuntimeLang(lang)
  const explicit = useRef(false)
  const syncedUser = useRef<string | null>(null)

  const apply = useCallback((l: Lang) => {
    setLangState(l)
    writeCookie(l)
    document.documentElement.lang = l
  }, [])

  // Allineamento con la preferenza salvata sull'account, una volta per utente.
  useEffect(() => {
    if (!user) {
      syncedUser.current = null
      return
    }
    if (syncedUser.current === user.id) return
    syncedUser.current = user.id
    const saved = user.preferred_lang
    if (explicit.current) {
      if (saved !== lang) savePreference(lang)
    } else if (isLang(saved)) {
      if (saved !== lang) apply(saved)
    } else if (lang !== DEFAULT_LANG) {
      savePreference(lang)
    }
  }, [user, lang, apply])

  const setLang = useCallback(
    (l: Lang) => {
      explicit.current = true
      apply(l)
      if (user) savePreference(l)
    },
    [user, apply],
  )

  const t = useCallback((key: string, vars?: Vars) => translate(lang, key, vars), [lang])

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext)
}

/** Scorciatoia: const t = useT(); t('auth.login.submit') */
export function useT() {
  return useContext(LanguageContext).t
}
