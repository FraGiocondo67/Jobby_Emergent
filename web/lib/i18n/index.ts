import it, { type Messages } from './messages/it'
import en from './messages/en'
import de from './messages/de'
import fr from './messages/fr'
import ru from './messages/ru'

export const LANGS = ['it', 'en', 'de', 'fr', 'ru'] as const
export type Lang = (typeof LANGS)[number]
export const DEFAULT_LANG: Lang = 'it'
export const LANG_COOKIE = 'jobby_lang'

export const LANG_NAMES: Record<Lang, string> = {
  it: 'Italiano',
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  ru: 'Русский',
}

export const MESSAGES: Record<Lang, Messages> = { it, en, de, fr, ru }

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v)
}

export type Vars = Record<string, string | number>

function lookup(dict: unknown, key: string): string | undefined {
  let cur: unknown = dict
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return typeof cur === 'string' ? cur : undefined
}

/** Traduce `key` (es. 'auth.login.submit') nella lingua data, con
 * fallback all'italiano e poi alla chiave stessa. */
export function translate(lang: Lang, key: string, vars?: Vars): string {
  const raw = lookup(MESSAGES[lang], key) ?? lookup(MESSAGES.it, key) ?? key
  if (!vars) return raw
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m))
}

export type { Messages }
