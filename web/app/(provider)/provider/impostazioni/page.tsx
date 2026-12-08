'use client'

import { useAuth } from '@/lib/AuthContext'
import { providerServices } from '@/lib/onboarding'
import PersonalDataForm from '@/components/settings/PersonalDataForm'
import PasswordCard from '@/components/settings/PasswordCard'
import SettingsLink from '@/components/settings/SettingsLink'

export default function ProviderImpostazioniPage() {
  const { user } = useAuth()
  if (!user) return null
  const services = providerServices(user)
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Impostazioni</h1>
      <PersonalDataForm mode="provider" />
      <div className="card space-y-2">
        <h2 className="font-semibold text-jobby-navy">Attività</h2>
        <SettingsLink href="/diventa-fornitore" title="Servizi e raggio operativo" desc="Cosa offri e fin dove ti sposti" />
        <SettingsLink href="/provider/pagamenti" title="Pagamenti" desc="Conto per ricevere i compensi" />
        {services.includes('babysitting') && (
          <SettingsLink href="/provider/babysitting/profilo" title="Profilo Babysitting" desc="Esperienza, lingue, certificazioni" />
        )}
        <SettingsLink href="/diventa-fornitore/documenti" title="Verifica documenti" desc="Stato della verifica del profilo" />
        {user.role === 'both' && (
          <SettingsLink href="/client/impostazioni" title="Impostazioni cliente" desc="Raggio di ricerca, metodo di pagamento" />
        )}
      </div>
      <PasswordCard email={user.email} />
    </div>
  )
}
