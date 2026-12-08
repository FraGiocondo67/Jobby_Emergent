'use client'

import { useAuth } from '@/lib/AuthContext'
import { useT } from '@/lib/LanguageContext'
import { providerServices } from '@/lib/onboarding'
import PersonalDataForm from '@/components/settings/PersonalDataForm'
import PasswordCard from '@/components/settings/PasswordCard'
import SettingsLink from '@/components/settings/SettingsLink'

export default function ProviderImpostazioniPage() {
  const { user } = useAuth()
  const t = useT()
  if (!user) return null
  const services = providerServices(user)
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('ui.settings.title')}</h1>
      <PersonalDataForm mode="provider" />
      <div className="card space-y-2">
        <h2 className="font-semibold text-jobby-navy">{t('ui.settings.activity')}</h2>
        <SettingsLink href="/diventa-fornitore" title={t('ui.settings.linkServices')} desc={t('ui.settings.linkServicesDesc')} />
        <SettingsLink href="/provider/pagamenti" title={t('ui.settings.linkPayouts')} desc={t('ui.settings.linkPayoutsDesc')} />
        {services.includes('babysitting') && (
          <SettingsLink href="/provider/babysitting/profilo" title={t('ui.settings.linkBabysitting')} desc={t('ui.settings.linkBabysittingDesc')} />
        )}
        <SettingsLink href="/diventa-fornitore/documenti" title={t('ui.settings.linkDocuments')} desc={t('ui.settings.linkDocumentsDesc')} />
        {user.role === 'both' && (
          <SettingsLink href="/client/impostazioni" title={t('ui.settings.linkClientSettings')} desc={t('ui.settings.linkClientSettingsDesc')} />
        )}
      </div>
      <PasswordCard email={user.email} />
    </div>
  )
}
