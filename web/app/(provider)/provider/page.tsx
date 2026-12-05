import Link from 'next/link'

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
  return (
    <div className="space-y-8">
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

      <Link href="/provider/pagamenti" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">🏦 Pagamenti</span>
          <span className="block text-xs text-gray-500">Attiva Stripe per ricevere i compensi come impresa / P.IVA</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>

      <p className="text-xs text-gray-400">Babysitting e Driver seguono con lo stesso pattern nei prossimi blocchi.</p>
    </div>
  )
}
