import Link from 'next/link'

/**
 * Dashboard cliente — pilota: solo Pulizie è collegata al backend reale per
 * ora (vedi JOBBY_jobbyweb_backend_mapping.md). Le altre 3 verticali
 * dedicate (Artigiani, Babysitting, Driver) e le 5 categorie generiche
 * seguono lo stesso pattern, una alla volta.
 */
export default function ClientHome() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-jobby-navy">Cosa ti serve?</h1>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/client/pulizie" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🧹</div>
          <p className="font-semibold">Pulizie</p>
          <p className="text-xs text-gray-500">Le tue richieste</p>
        </Link>
        <div className="card opacity-50 cursor-not-allowed">
          <div className="text-3xl mb-2">🔧</div>
          <p className="font-semibold">Artigiani</p>
          <p className="text-xs text-gray-500">Presto disponibile</p>
        </div>
        <div className="card opacity-50 cursor-not-allowed">
          <div className="text-3xl mb-2">👶</div>
          <p className="font-semibold">Babysitting</p>
          <p className="text-xs text-gray-500">Presto disponibile</p>
        </div>
        <div className="card opacity-50 cursor-not-allowed">
          <div className="text-3xl mb-2">🚗</div>
          <p className="font-semibold">Driver</p>
          <p className="text-xs text-gray-500">Presto disponibile</p>
        </div>
      </div>
    </div>
  )
}
