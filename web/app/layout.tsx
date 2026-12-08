import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import './globals.css'
import { AuthProvider } from '@/lib/AuthContext'
import { LanguageProvider } from '@/lib/LanguageContext'
import { DEFAULT_LANG, LANG_COOKIE, isLang } from '@/lib/i18n'

export const metadata: Metadata = {
  title: 'JOBBY',
  description: 'JOBBY — The Time Economy',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Lingua dal cookie (vedi lib/LanguageContext.tsx): la prima pagina esce
  // già nella lingua scelta, senza lampo in italiano.
  const fromCookie = cookies().get(LANG_COOKIE)?.value
  const lang = isLang(fromCookie) ? fromCookie : DEFAULT_LANG
  return (
    <html lang={lang}>
      <body>
        <AuthProvider>
          <LanguageProvider initialLang={lang}>{children}</LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
