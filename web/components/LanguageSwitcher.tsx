'use client'

import { useLanguage } from '@/lib/LanguageContext'
import { LANGS, LANG_NAMES, type Lang } from '@/lib/i18n'

/** Selettore lingua (IT/EN/DE/FR/RU). `dark` per l'header blu. */
export default function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { lang, setLang, t } = useLanguage()
  return (
    <label className="inline-flex items-center gap-1 text-sm">
      <span aria-hidden>🌐</span>
      <span className="sr-only">{t('common.language')}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className={`rounded-md border px-1.5 py-1 text-sm ${
          dark ? 'border-white/30 bg-transparent text-white/90 [&>option]:text-gray-900' : 'border-gray-200 bg-white text-gray-700'
        }`}
        aria-label={t('common.language')}
      >
        {LANGS.map((l) => (
          <option key={l} value={l} title={LANG_NAMES[l]}>
            {l.toUpperCase()} · {LANG_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  )
}
