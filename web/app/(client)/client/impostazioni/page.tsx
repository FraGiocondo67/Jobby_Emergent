'use client'

import { useAuth } from '@/lib/AuthContext'
import { useT } from '@/lib/LanguageContext'
import PersonalDataForm from '@/components/settings/PersonalDataForm'
import PasswordCard from '@/components/settings/PasswordCard'
import SettingsLink from '@/components/settings/SettingsLink'

export default function ClientImpostazioniPage() {
  const { user } = useAuth()
  const t = useT()
  if (!user) return null
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('ui.settings.title')}</h1>
      <PersonalDataForm mode="client" />
      <div className="card space-y-2">
        <h2 className="font-semibold text-jobby-navy">{t('ui.settings.other')}</h2>
        <SettingsLink href="/client/pagamenti" title={t('ui.settings.linkPayment')} desc={t('ui.settings.linkPaymentDesc')} />
        {user.role === 'both' && (
          <SettingsLink href="/provider/impostazioni" title={t('ui.settings.linkProviderSettings')} desc={t('ui.settings.linkProviderSettingsDesc')} />
        )}
        {user.role === 'client' && (
          <SettingsLink href="/diventa-fornitore" title={t('ui.settings.linkBecomeProvider')} desc={t('ui.settings.linkBecomeProviderDesc')} />
        )}
      </div>
      <PasswordCard email={user.email} />
    </div>
  )
}
