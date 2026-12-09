'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'
import { providerServices } from '@/lib/onboarding'
import { useT } from '@/lib/LanguageContext'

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
  const t = useT()
  const services = providerServices(user)
  const noServices = !!user && services.length === 0
  // Solo le verticali che il fornitore offre. Pulizie: "pulizie" è il cat_id
  // esposto dal sito, "housekeeping" lo slug storico salvato dall'app.
  const offers = (id: string) => services.includes(id) || (id === 'pulizie' && services.includes('housekeeping'))
  const docs = ((user?.provider_profile as { documents?: Record<string, unknown> } | null)?.documents ?? {}) as Record<string, unknown>
  const pending = !!user && user.status === 'pending'
  const submitted = !!docs.submitted_at
  return (
    <div className="space-y-8">
      {pending && !submitted && !noServices && (
        <Link href="/diventa-fornitore/documenti" className="card block border-2 border-jobby-accent hover:shadow-md transition-shadow">
          <p className="font-semibold">{t('provider.home.verifyTitle')}</p>
          <p className="text-xs text-gray-500">{t('provider.home.verifyDesc')}</p>
        </Link>
      )}
      {pending && submitted && (
        <div className="card border-2 border-amber-400">
          <p className="font-semibold">{t('provider.home.reviewTitle')}</p>
          <p className="text-xs text-gray-500">
            {t('provider.home.reviewDesc')}
          </p>
        </div>
      )}
      {noServices && (
        <Link href="/diventa-fornitore" className="card block border-2 border-jobby-accent hover:shadow-md transition-shadow">
          <p className="font-semibold">{t('provider.home.completeTitle')}</p>
          <p className="text-xs text-gray-500">{t('provider.home.completeDesc')}</p>
        </Link>
      )}
      {offers('pulizie') && (
        <section className="space-y-3">
          <h1 className="text-xl font-bold text-jobby-navy">{t('provider.home.pulizie')}</h1>
          <div className="grid grid-cols-2 gap-3">
            <Tile href="/provider/pulizie/lavori" icon="🧽" title={t('provider.home.myJobs')} sub={t('provider.home.pulizieJobs')} wide />
            <Tile href="/provider/pulizie/incoming" icon="📥" title={t('provider.home.incoming')} sub={t('provider.home.pulizieIncoming')} />
            <Tile href="/provider/pulizie/listino" icon="💶" title={t('provider.home.priceList')} sub={t('provider.home.pulizieList')} />
          </div>
        </section>
      )}

      {offers('artigiani') && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-jobby-navy">{t('provider.home.artigiani')}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Tile href="/provider/artigiani/lavori" icon="🔧" title={t('provider.home.myJobs')} sub={t('provider.home.artJobs')} wide />
            <Tile href="/provider/artigiani/incoming" icon="📥" title={t('provider.home.incoming')} sub={t('provider.home.artIncoming')} />
            <Tile href="/provider/artigiani/listino" icon="💶" title={t('provider.home.artList')} sub={t('provider.home.artListSub')} />
          </div>
        </section>
      )}

      {offers('babysitting') && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-jobby-navy">{t('provider.home.babysitting')}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Tile href="/provider/babysitting/lavori" icon="👶" title={t('provider.home.myJobs')} sub={t('provider.home.bsJobs')} wide />
            <Tile href="/provider/babysitting/incoming" icon="📥" title={t('provider.home.incoming')} sub={t('provider.home.bsIncoming')} />
            <Tile href="/provider/babysitting/listino" icon="💶" title={t('provider.home.priceList')} sub={t('provider.home.bsList')} />
            <Tile href="/provider/babysitting/profilo" icon="🪪" title={t('provider.home.bsProfile')} sub={t('provider.home.bsProfileSub')} wide />
          </div>
        </section>
      )}

      <Link href="/provider/pagamenti" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">{t('provider.home.payments')}</span>
          <span className="block text-xs text-gray-500">{t('provider.home.paymentsSub')}</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>

      <Link href="/diventa-fornitore" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">{t('provider.home.profile')}</span>
          <span className="block text-xs text-gray-500">{t('provider.home.profileSub')}</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>

      <p className="text-xs text-gray-400">{t('provider.home.driverSoon')}</p>
    </div>
  )
}
