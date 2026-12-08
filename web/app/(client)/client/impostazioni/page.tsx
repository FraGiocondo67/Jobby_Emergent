'use client'

import { useAuth } from '@/lib/AuthContext'
import PersonalDataForm from '@/components/settings/PersonalDataForm'
import PasswordCard from '@/components/settings/PasswordCard'
import SettingsLink from '@/components/settings/SettingsLink'

export default function ClientImpostazioniPage() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">Impostazioni</h1>
      <PersonalDataForm mode="client" />
      <div className="card space-y-2">
        <h2 className="font-semibold text-jobby-navy">Altro</h2>
        <SettingsLink href="/client/pagamenti" title="Metodo di pagamento" desc="Carta salvata per pagare i servizi" />
        {user.role === 'both' && (
          <SettingsLink href="/provider/impostazioni" title="Impostazioni fornitore" desc="Presentazione, servizi, pagamenti ricevuti" />
        )}
        {user.role === 'client' && (
          <SettingsLink href="/diventa-fornitore" title="Diventa fornitore" desc="Offri i tuoi servizi su JOBBY" />
        )}
      </div>
      <PasswordCard email={user.email} />
    </div>
  )
}
