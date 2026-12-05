'use client'

import type { Preventivo } from '@/lib/artigiani'
import { eur } from '@/lib/artigiani'

const STATO: Record<Preventivo['stato'], string> = {
  in_attesa: 'In attesa di risposta',
  accettato: 'Accettato',
  rifiutato: 'Rifiutato',
}

/** Preventivo a voci (sola lettura), visto da cliente e fornitore. */
export default function PreventivoView({ p }: { p: Preventivo }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Preventivo</p>
        <span className="text-xs text-gray-500">{STATO[p.stato] ?? p.stato}</span>
      </div>
      {p.descrizione_lavoro && <p className="text-sm text-gray-700">{p.descrizione_lavoro}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b">
              <th className="py-1 font-normal">Voce</th>
              <th className="py-1 font-normal text-right">Q.tà</th>
              <th className="py-1 font-normal text-right">Prezzo</th>
              <th className="py-1 font-normal text-right">Totale</th>
            </tr>
          </thead>
          <tbody>
            {p.voci.map((v, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-1.5">
                  {v.descrizione}
                  <span className="block text-[11px] text-gray-400">{v.tipo === 'materiale' ? 'Materiale' : 'Manodopera'}</span>
                </td>
                <td className="py-1.5 text-right">{v.qta}</td>
                <td className="py-1.5 text-right">{eur(v.prezzo_unit)}</td>
                <td className="py-1.5 text-right">{eur(v.qta * v.prezzo_unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-sm space-y-0.5 pt-1">
        <p className="flex justify-between">
          <span className="text-gray-500">Totale lavoro</span>
          <strong>{eur(p.lavoro_totale)}</strong>
        </p>
        {p.scomputo_chiamata && p.importo_da_autorizzare < p.lavoro_totale && (
          <p className="flex justify-between text-gray-500">
            <span>Diritto di chiamata già pagato, scalato</span>
            <span>−{eur(p.lavoro_totale - p.importo_da_autorizzare)}</span>
          </p>
        )}
        <p className="flex justify-between">
          <span className="text-gray-500">Da autorizzare ora</span>
          <strong className="text-jobby-navy">{eur(p.importo_da_autorizzare)}</strong>
        </p>
      </div>
      {(p.tempi || p.secondo_appuntamento) && (
        <div className="text-sm text-gray-600 space-y-0.5">
          {p.tempi && <p>Tempi: {p.tempi}</p>}
          {p.secondo_appuntamento && <p>Secondo appuntamento: {p.secondo_appuntamento}</p>}
        </div>
      )}
    </div>
  )
}
