'use client'

import type { ArtConfig, ArtRichiesta } from '@/lib/artigiani'
import { eur, statoLabel } from '@/lib/artigiani'
import { useT } from '@/lib/LanguageContext'
import { loc, localeTag, tt } from '@/lib/i18n'

/** data_ora è un giorno "YYYY-MM-DD" (web e app), ma tollera anche un ISO completo. */
function formatGiorno(v?: string): string {
  if (!v) return tt('artigiani.summary.dateTbd')
  const d = new Date(v.length === 10 ? `${v}T12:00:00` : v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString(localeTag())
}

/** Riepilogo della richiesta, comune a cliente e fornitore. */
export default function RichiestaSummary({ r, config }: { r: ArtRichiesta; config: ArtConfig | null }) {
  const t = useT()
  const m = config?.mestieri.find((x) => x.id === r.mestiere)
  const fascia = r.urgente
    ? config?.fasce_urgenza.find((f) => f.id === r.fascia_urgenza)
    : config?.fasce_orarie.find((f) => f.id === r.fascia_oraria)
  const quando = r.urgente
    ? `${t('artigiani.summary.urgent')}${fascia ? ` · ${loc(fascia)}` : ''}`
    : `${formatGiorno(r.data_ora)}${fascia ? ` · ${loc(fascia)}` : ''}`
  const binarioObj = config?.binari.find((b) => b.id === r.binario)
  const binario = binarioObj ? loc(binarioObj) : ''

  return (
    <div className="card space-y-2">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-lg">
          {m?.icon ?? '🛠️'} {m ? loc(m) : r.mestiere}
        </p>
        <span className="text-sm font-medium text-jobby-accent text-right">{statoLabel(r.stato)}</span>
      </div>
      <p className="text-sm">
        <span className="text-gray-500">{t('artigiani.summary.type')}:</span>{' '}
        {r.modalita === 'paniere' ? t('artigiani.summary.fixedPrice', { name: r.intervento ? loc(r.intervento) : r.intervento_id ?? '' }) : t('artigiani.summary.diagnosis')}
      </p>
      {r.descrizione && (
        <p className="text-sm">
          <span className="text-gray-500">{t('artigiani.summary.description')}:</span> {r.descrizione}
        </p>
      )}
      <p className="text-sm">
        <span className="text-gray-500">{t('artigiani.summary.when')}:</span> {quando}
      </p>
      {r.indirizzo && (
        <p className="text-sm">
          <span className="text-gray-500">{t('ui.address.label')}:</span> {r.indirizzo}
        </p>
      )}
      {r.accesso && (
        <p className="text-sm">
          <span className="text-gray-500">{t('artigiani.summary.access')}:</span> {r.accesso}
        </p>
      )}
      {binario && (
        <p className="text-sm">
          <span className="text-gray-500">{t('artigiani.summary.mode')}:</span> {binario}
        </p>
      )}
      {!!r.pagamento?.totale_bloccato && (
        <p className="text-sm">
          <span className="text-gray-500">
            {r.pagamento.stato === 'released'
              ? t('artigiani.summary.paid')
              : r.binario === 'persona_lf'
                ? t('artigiani.summary.lfRecorded')
                : t('artigiani.summary.held')}
          </span>{' '}
          <strong>{eur(r.pagamento.totale_bloccato)}</strong>
        </p>
      )}
    </div>
  )
}
