'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'
import { providerServices } from '@/lib/onboarding'

function Tile({ href, icon, title, sub, wide = false }: { href: string; icon: string; title: string; sub: string; wide?: boolean }) {
  return (
    <Link href={href} className={`card hover:shadow-md transition-shadow ${wide ? 'col-span-2' : ''}`}>
      <div className="text-3xl mb-2">{icon}</div>
      <p className="font-semibold">{title}</p>
      <p className="text-xs text-gray-500">{sub}</p>
    </Link>
  )
}

export default function ProviderHome() {
  const { user } = useAuth()
  const noServices = !!user && providerServices(user).length === 0
  const docs = ((user?.provider_profile as { documents?: Record<string, unknown> } | null)?.documents ?? {}) as Record<string, unknown>
  const pending = !!user && user.status === 'pending'
  const submitted = !!docs.submitted_at
  return (
    <div className="space-y-8">
      {pending && !submitted && !noServices && (
        <Link href="/diventa-fornitore/documenti" className="card block border-2 border-jobby-accent hover:shadow-md transition-shadow">
          <p className="font-semibold">🪪 Completa la verifica per ricevere richieste</p>
          <p className="text-xs text-gray-500">Carica un documento d’identità e invia il profilo al team JOBBY.</p>
        </Link>
      )}
      {pending && submitted && (
        <div className="card border-2 border-amber-400">
          <p className="font-semibold">⏳ Profilo in verifica</p>
          <p className="text-xs text-gray-500">
            Il team JOBBY sta esaminando i tuoi documenti (di solito 24–48 ore). Riceverai richieste appena approvato.
          </p>
        </div>
      )}
      {noServices && (
        <Link href="/diventa-fornitore" className="card block border-2 border-jobby-accent hover:shadow-md transition-shadow">
          <p className="font-semibold">⚠️ Completa il tuo profilo fornitore</p>
          <p className="text-xs text-gray-500">Scegli i servizi che offri e la zona in cui lavori.</p>
        </Link>
      )}
      <section className="space-y-3">
        <h1 className="text-xl font-bold text-jobby-navy">Pulizie</h1>
        <div className="grid grid-cols-2 gap-3">
          <Tile href="/provider/pulizie/lavori" icon="🧽" title="I miei lavori" sub="Avvia, completa e conferma con QR o codice" wide />
          <Tile href="/provider/pulizie/incoming" icon="📥" title="Richieste in arrivo" sub="Proponi o accetta a listino" />
          <Tile href="/provider/pulizie/listino" icon="💶" title="Il tuo listino" sub="Tariffe e modalità" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-jobby-navy">Artigiani</h2>
        <div className="grid grid-cols-2 gap-3">
          <Tile href="/provider/artigiani/lavori" icon="🔧" title="I miei lavori" sub="Preventivi, extra e chiusura lavori" wide />
          <Tile href="/provider/artigiani/incoming" icon="📥" title="Richieste in arrivo" sub="Proponiti al prezzo del tuo listino" />
          <Tile href="/provider/artigiani/listino" icon="💶" title="Listino e abilitazioni" sub="Un listino per ogni mestiere" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-jobby-navy">Babysitting</h2>
        <div className="grid grid-cols-2 gap-3">
          <Tile href="/provider/babysitting/lavori" icon="👶" title="I miei lavori" sub="Incontro, codici di inizio e fine" wide />
          <Tile href="/provider/babysitting/incoming" icon="📥" title="Richieste in arrivo" sub="Proponiti alle famiglie" />
          <Tile href="/provider/babysitting/listino" icon="💶" title="Il tuo listino" sub="Tariffe, maggiorazioni, materie" />
          <Tile href="/provider/babysitting/profilo" icon="🪪" title="Profilo e casellario" sub="Esperienza, lingue, presentazione" wide />
        </div>
      </section>

      <Link href="/provider/pagamenti" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">🏦 Pagamenti</span>
          <span className="block text-xs text-gray-500">Attiva Stripe per ricevere i compensi come impresa / P.IVA</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>

      <Link href="/diventa-fornitore" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">🧰 Profilo fornitore</span>
          <span className="block text-xs text-gray-500">Servizi offerti, raggio d’azione e contatti</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>

      <p className="text-xs text-gray-400">Driver segue con lo stesso pattern nei prossimi blocchi.</p>
    </div>
  )
}
