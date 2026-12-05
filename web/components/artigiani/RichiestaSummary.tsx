'use client'

import type { ArtConfig, ArtRichiesta } from '@/lib/artigiani'
import { eur, statoLabel } from '@/lib/artigiani'

/** data_ora è un giorno "YYYY-MM-DD" (web e app), ma tollera anche un ISO completo. */
function formatGiorno(v?: string): string {
  if (!v) return 'Data da definire'
  const d = new Date(v.length === 10 ? `${v}T12:00:00` : v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('it-IT')
}

/** Riepilogo della richiesta, comune a cliente e fornitore. */
export default function RichiestaSummary({ r, config }: { r: ArtRichiesta; config: ArtConfig | null }) {
  const m = config?.mestieri.find((x) => x.id === r.mestiere)
  const fascia = r.urgente
    ? config?.fasce_urgenza.find((f) => f.id === r.fascia_urgenza)?.it
    : config?.fasce_orarie.find((f) => f.id === r.fascia_oraria)?.it
  const quando = r.urgente
    ? `⚡ Urgente${fascia ? ` · ${fascia}` : ''}`
    : `${formatGiorno(r.data_ora)}${fascia ? ` · ${fascia}` : ''}`
  const binario = config?.binari.find((b) => b.id === r.binario)?.it

  return (
    <div className="card space-y-2">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-lg">
          {m?.icon ?? '🛠️'} {m?.it ?? r.mestiere}
        </p>
        <span className="text-sm font-medium text-jobby-accent text-right">{statoLabel(r.stato)}</span>
      </div>
      <p className="text-sm">
        <span className="text-gray-500">Tipo:</span>{' '}
        {r.modalita === 'paniere' ? `Intervento a prezzo fisso — ${r.intervento?.it ?? r.intervento_id}` : 'Sopralluogo / diagnosi'}
      </p>
      {r.descrizione && (
        <p className="text-sm">
          <span className="text-gray-500">Descrizione:</span> {r.descrizione}
        </p>
      )}
      <p className="text-sm">
        <span className="text-gray-500">Quando:</span> {quando}
      </p>
      {r.indirizzo && (
        <p className="text-sm">
          <span className="text-gray-500">Indirizzo:</span> {r.indirizzo}
        </p>
      )}
      {r.accesso && (
        <p className="text-sm">
          <span className="text-gray-500">Accesso:</span> {r.accesso}
        </p>
      )}
      {binario && (
        <p className="text-sm">
          <span className="text-gray-500">Modalità:</span> {binario}
        </p>
      )}
      {!!r.pagamento?.totale_bloccato && (
        <p className="text-sm">
          <span className="text-gray-500">
            {r.pagamento.stato === 'released'
              ? 'Pagato:'
              : r.binario === 'persona_lf'
                ? 'Registrato su Libretto Famiglia:'
                : 'Bloccato in garanzia:'}
          </span>{' '}
          <strong>{eur(r.pagamento.totale_bloccato)}</strong>
        </p>
      )}
    </div>
  )
}
