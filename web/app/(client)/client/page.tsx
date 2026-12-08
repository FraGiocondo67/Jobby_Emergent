'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/AuthContext'

/**
 * Dashboard cliente — Pulizie, Artigiani e Babysitting sono collegate al backend reale
 * (vedi JOBBY_jobbyweb_backend_mapping.md). Driver e le 5
 * categorie generiche seguono lo stesso pattern, una alla volta.
 */
export default function ClientHome() {
  const { user } = useAuth()
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-jobby-navy">Cosa ti serve?</h1>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/client/pulizie" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🧹</div>
          <p className="font-semibold">Pulizie</p>
          <p className="text-xs text-gray-500">Le tue richieste</p>
        </Link>
        <Link href="/client/artigiani" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🔧</div>
          <p className="font-semibold">Artigiani</p>
          <p className="text-xs text-gray-500">Idraulico, elettricista, tuttofare…</p>
        </Link>
        <Link href="/client/babysitting" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">👶</div>
          <p className="font-semibold">Babysitting</p>
          <p className="text-xs text-gray-500">Babysitter e aiuto compiti</p>
        </Link>
        <Link href="/client/driver" className="card hover:shadow-md transition-shadow">
          <div className="text-3xl mb-2">🚗</div>
          <p className="font-semibold">Driver</p>
          <p className="text-xs text-gray-500">NCC e taxi</p>
        </Link>
      </div>
      <Link href="/client/pagamenti" className="card flex items-center justify-between hover:shadow-md transition-shadow">
        <span>
          <span className="font-semibold">💳 Pagamenti</span>
          <span className="block text-xs text-gray-500">Carta per i lavori con professionisti con P.IVA</span>
        </span>
        <span className="text-gray-400">›</span>
      </Link>
      {user?.role === 'client' && (
        <Link href="/diventa-fornitore" className="card flex items-center justify-between hover:shadow-md transition-shadow">
          <span>
            <span className="font-semibold">🧰 Diventa fornitore</span>
            <span className="block text-xs text-gray-500">Offri anche tu i tuoi servizi, senza perdere l’area Cliente</span>
          </span>
          <span className="text-gray-400">›</span>
        </Link>
      )}
    </div>
  )
}
