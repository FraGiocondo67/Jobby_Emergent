export const LANGS = ['it', 'en', 'de', 'fr', 'ru'] as const
export type Lang = (typeof LANGS)[number]
export const DEFAULT_LANG: Lang = 'it'
