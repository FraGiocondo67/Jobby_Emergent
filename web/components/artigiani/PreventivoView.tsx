'use client'

import type { Preventivo } from '@/lib/artigiani'
import { eur } from '@/lib/artigiani'
import { useT } from '@/lib/LanguageContext'

/** Preventivo a voci (sola lettura), visto da cliente e fornitore. */
export default function PreventivoView({ p }: { p: Preventivo }) {
  const t = useT()
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">{t('artigiani.quote.title')}</p>
        <span className="text-xs text-gray-500">{t(`artigiani.quote.${p.stato}`)}</span>
      </div>
      {p.descrizione_lavoro && <p className="text-sm text-gray-700">{p.descrizione_lavoro}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b">
              <th className="py-1 font-normal">{t('artigiani.quote.item')}</th>
              <th className="py-1 font-normal text-right">{t('artigiani.quote.qty')}</th>
              <th className="py-1 font-normal text-right">{t('artigiani.quote.price')}</th>
              <th className="py-1 font-normal text-right">{t('artigiani.quote.total')}</th>
            </tr>
          </thead>
          <tbody>
            {p.voci.map((v, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-1.5">
                  {v.descrizione}
                  <span className="block text-[11px] text-gray-400">{v.tipo === 'materiale' ? t('artigiani.quote.material') : t('artigiani.quote.labour')}</span>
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
          <span className="text-gray-500">{t('artigiani.quote.jobTotal')}</span>
          <strong>{eur(p.lavoro_totale)}</strong>
        </p>
        {p.scomputo_chiamata && p.importo_da_autorizzare < p.lavoro_totale && (
          <p className="flex justify-between text-gray-500">
            <span>{t('artigiani.quote.callOutDeducted')}</span>
            <span>−{eur(p.lavoro_totale - p.importo_da_autorizzare)}</span>
          </p>
        )}
        <p className="flex justify-between">
          <span className="text-gray-500">{t('artigiani.quote.toAuthorize')}</span>
          <strong className="text-jobby-navy">{eur(p.importo_da_autorizzare)}</strong>
        </p>
      </div>
      {(p.tempi || p.secondo_appuntamento) && (
        <div className="text-sm text-gray-600 space-y-0.5">
          {p.tempi && <p>{t('artigiani.quote.timing', { v: p.tempi })}</p>}
          {p.secondo_appuntamento && <p>{t('artigiani.quote.secondVisit', { v: p.secondo_appuntamento })}</p>}
        </div>
      )}
    </div>
  )
}
