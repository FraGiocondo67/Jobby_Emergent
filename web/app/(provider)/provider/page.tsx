import Link from 'next/link'

export default function ProviderHome() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-jobby-navy">Pulizie</h1>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/provider/pulizie/lavori" className="card hover:shadow-md transition-shadow col-span-2">
          <div className="text-3xl mb-2">🧽</div>
          <p className="font-semibold">I miei lavori</p>
          <p className="text-xs text-gray-500">Avvia, completa e conferma con QR o codice</p>
        </Link>
        <Link href="/provider/pulizie/incoming" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">📥</div>
          <p className="font-semibold">Richieste in arrivo</p>
          <p className="text-xs text-gray-500">Proponi o accetta a listino</p>
        </Link>
        <Link href="/provider/pulizie/listino" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">💶</div>
          <p className="font-semibold">Il tuo listino</p>
          <p className="text-xs text-gray-500">Tariffe e modalità</p>
        </Link>
      </div>
      <p className="text-xs text-gray-400">
        Artigiani, Babysitting e Driver seguono con lo stesso pattern nei prossimi blocchi.
      </p>
    </div>
  )
}
