'use client'

import { BINARIO_LABEL, BsConfigOptions, BsRichiesta, etaLabel, eur, labelOf, quando, statoLabel } from '@/lib/babysitting'

/**
 * Riepilogo comune a famiglia e babysitter. I dettagli dei bambini
 * (`bambini_full`) arrivano dal backend SOLO alla famiglia e alla babysitter
 * confermata; per tutti gli altri si mostra `bambini_generic` (fascia d'età).
 */
export default function BsSummary({ r, cfg }: { r: BsRichiesta; cfg: BsConfigOptions | null }) {
  const c = r.config
  const pag = r.pagamento_lavoro

  return (
    <div className="card space-y-2">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-lg">👶 Babysitting</p>
        <span className="text-sm font-medium text-jobby-accent text-right">{statoLabel(r)}</span>
      </div>
      <p className="text-sm">
        <span className="text-gray-500">Quando:</span> {quando(r)}
        {!!r.durata_ore && ` (${r.durata_ore} ore)`}
      </p>
      {r.ricorrenza && r.ricorrenza !== 'una_tantum' && (
        <p className="text-sm">
          <span className="text-gray-500">Ricorrenza:</span> {labelOf(cfg?.ricorrenze, r.ricorrenza)}
          {!!r.giorni_preferiti?.length && ` · ${r.giorni_preferiti.join(', ')}`}
        </p>
      )}
      {(c?.serale || c?.festivo) && (
        <p className="text-sm text-gray-600">{[c.serale && 'Orario serale', c.festivo && 'Giorno festivo'].filter(Boolean).join(' · ')}</p>
      )}

      <div className="text-sm">
        <span className="text-gray-500">Bambini:</span>
        {r.bambini_full ? (
          <ul className="mt-1 space-y-1">
            {r.bambini_full.map((b) => (
              <li key={b.card_id} className="rounded-lg bg-gray-50 px-3 py-2">
                <span className="font-medium">{b.nome}</span> · {etaLabel(b.eta_mesi)}
                {b.allergie && <span className="block text-xs text-red-700">Allergie: {b.allergie}</span>}
                {b.abitudini && <span className="block text-xs text-gray-600">Abitudini: {b.abitudini}</span>}
                {b.note && <span className="block text-xs text-gray-600">Note: {b.note}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <span>
            {' '}
            {(r.bambini_generic ?? [])
              .map((b) => `${b.eta_band_it || b.eta_band}${b.esigenza === 'allergia' ? ' (allergia segnalata)' : ''}`)
              .join(', ') || '—'}
          </span>
        )}
      </div>

      {c?.ripetizioni_attiva && (
        <p className="text-sm">
          <span className="text-gray-500">Aiuto compiti:</span> {c.ripetizioni_ore} h ·{' '}
          {labelOf(cfg?.school_levels, c.ripetizioni_livello)} ·{' '}
          {c.ripetizioni_materie.map((m) => labelOf(cfg?.subjects, m)).join(', ')}
        </p>
      )}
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
      {r.note && (
        <p className="text-sm">
          <span className="text-gray-500">Note:</span> {r.note}
        </p>
      )}
      {r.binario && (
        <p className="text-sm">
          <span className="text-gray-500">Pagamento:</span> {BINARIO_LABEL[r.binario] ?? r.binario}
        </p>
      )}
      {!!pag?.totale_bloccato && (
        <p className="text-sm">
          <span className="text-gray-500">
            {pag.stato === 'released'
              ? 'Pagato:'
              : r.binario === 'persona_lf'
                ? 'Registrato su Libretto Famiglia:'
                : 'Bloccato in garanzia:'}
          </span>{' '}
          <strong>{eur(pag.totale_bloccato)}</strong>
        </p>
      )}
    </div>
  )
}
