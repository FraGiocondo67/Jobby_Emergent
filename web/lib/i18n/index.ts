import it, { type Messages } from './messages/it'
import en from './messages/en'
import de from './messages/de'
import fr from './messages/fr'
import ru from './messages/ru'

import { LANGS, DEFAULT_LANG, type Lang } from './langs'
import { NAMESPACES } from './ns'
import { pickLang } from './tree'

export { LANGS, DEFAULT_LANG }
export type { Lang }
export const LANG_COOKIE = 'jobby_lang'

export const LANG_NAMES: Record<Lang, string> = {
  it: 'Italiano',
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  ru: 'Русский',
}

const BASE: Record<Lang, Messages> = { it, en, de, fr, ru }

/** Dizionari completi: base (common, auth) + namespace in formato compatto
 * (lib/i18n/ns/*, una tupla [it,en,de,fr,ru] per voce). */
export const MESSAGES = Object.fromEntries(
  LANGS.map((l) => [
    l,
    { ...BASE[l], ...Object.fromEntries(Object.entries(NAMESPACES).map(([k, tree]) => [k, pickLang(tree, l)])) },
  ]),
) as unknown as Record<Lang, Record<string, unknown>>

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

// ---------------------------------------------------------------------------
// Accesso fuori da React (helper in lib/*.ts come statoLabel/errorMessage).
// La lingua corrente è impostata in modo sincrono da LanguageProvider a ogni
// render: i componenti che chiamano questi helper si ri-renderizzano insieme
// al cambio lingua perché stanno sotto il provider (e usano useT o un
// helper). Lato server le pagine autenticate rendono solo "Caricamento…"
// (la sessione è nel browser), quindi gli helper girano di fatto solo nel
// browser.
let runtimeLang: Lang = DEFAULT_LANG

export function setRuntimeLang(l: Lang) {
  runtimeLang = l
}

export function getRuntimeLang(): Lang {
  return runtimeLang
}

/** translate() nella lingua corrente, per codice fuori dai componenti. */
export function tt(key: string, vars?: Vars): string {
  return translate(runtimeLang, key, vars)
}

/** Etichetta localizzata da un oggetto del backend {it, en, ...}: lingua
 * corrente, altrimenti inglese (per de/fr/ru), altrimenti italiano. */
export function loc(obj: object | null | undefined, lang: Lang = runtimeLang): string {
  if (!obj) return ''
  const o = obj as { it?: string; en?: string; [k: string]: unknown }
  const v = o[lang]
  if (typeof v === 'string' && v) return v
  if (lang !== 'it' && o.en) return o.en
  return o.it ?? o.en ?? ''
}

const LOCALE_TAG: Record<Lang, string> = { it: 'it-IT', en: 'en-GB', de: 'de-DE', fr: 'fr-FR', ru: 'ru-RU' }

/** Tag BCP 47 per toLocaleString/Intl nella lingua corrente. */
export function localeTag(lang: Lang = runtimeLang): string {
  return LOCALE_TAG[lang]
}

/** Prima chiave che esiste nella lingua corrente (o in italiano), altrimenti
 * `fallback`. Utile per i codici d'errore del backend. */
export function ttFirst(keys: string[], fallback: string, vars?: Vars): string {
  for (const k of keys) {
    const v = lookup(MESSAGES[runtimeLang], k) ?? lookup(MESSAGES.it, k)
    if (v !== undefined) return translate(runtimeLang, k, vars)
  }
  return fallback
}

/** Codice d'errore del backend (ApiError) → messaggio tradotto: prima
 * `${ns}.err.<codice>`, poi `errors.<codice>`, altrimenti il testo grezzo. */
export function apiErrorText(ns: string, code: string): string {
  return ttFirst([`${ns}.err.${code}`, `errors.${code}`], code)
}
