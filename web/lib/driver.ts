/**
 * Contratto della verticale Driver (backend/routers/driver.py +
 * driver_config.py), solo lato Cliente: il driver usa esclusivamente l'app.
 * Differenze dalle altre verticali:
 * - due sottotipi: NCC (prezzo noto dalla proposta, bloccato alla conferma)
 *   e TAXI (solo stima: il tassametro decide a fine corsa, poi il cliente
 *   paga con /pay quando la richiesta è `in_pagamento`);
 * - nessun binario Libretto Famiglia: sempre Stripe, serve una carta;
 * - tracking in sola lettura durante `in_corso` (brief.tracking);
 * - extra (attesa/fermata/cambio) creati dal driver, approvati dal cliente:
 *   l'approvazione blocca subito l'importo;
 * - annullamento a fasce 4h / 30 min applicate davvero se c'è un importo
 *   bloccato (NCC confermata).
 */
import { ApiError } from './api'

export type Tipo = 'ncc' | 'taxi'

export interface Opt {
  id: string
  it: string
  en?: string
}

export interface DriverConfig {
  vehicle_classes: (Opt & { seats: number; icon: string })[]
  shortcuts: (Opt & { lat: number; lng: number; airport: boolean; icon: string })[]
  ritocco_motivi: Opt[]
  special_needs: Opt[]
  cancellation: { full_refund_hours: number; half_charge_under_hours: number; full_charge_under_min: number }
  min_age: number
  included_wait_min: number
  taxi_tariffa: { scatto: number; per_km: number; per_hour: number; notturno_pct: number; festivo_pct: number; min_corsa: number }
  fee_pct: number
}

export interface Waypoint {
  label: string
  lat: number
  lng: number
}

export interface Route {
  distance_km: number
  duration_min: number
}

export interface Estimate {
  route: Route
  ritorno_route?: Route | null
  tipo: Tipo
  providers: number
  /** TAXI */
  estimate?: number
  note?: string
  /** NCC: range sui listini dei driver compatibili (null se nessuno). */
  min?: number | null
  max?: number | null
}

export interface Proposta {
  provider_id: string
  provider_nome: string
  provider_rating: number
  provider_trust: number
  vehicle: { classe?: string; modello?: string; posti?: number; targa?: string } | null
  classe: string
  prezzo: number | null
  ritocco: { delta: number; motivo: string } | null
  is_estimate: boolean
  message: string
  at: string
}

export interface Extra {
  extra_id: string
  tipo: 'attesa' | 'fermata' | 'cambio' | string
  importo: number
  motivo: string
  stato: 'pending' | 'approvato' | 'rifiutato'
  at: string
}

export interface Pagamento {
  stato: 'none' | 'held' | 'released' | 'refunded' | string
  totale_bloccato?: number
  holds?: { kind: string; amount: number; at: string }[]
}

export interface DriverRichiesta {
  richiesta_id: string
  cliente_id: string
  created_at: string
  tipo: Tipo
  classe: string
  partenza: Waypoint
  destinazione: Waypoint
  route: Route
  ritorno: (Route & { pickup_at: string }) | null
  pickup_at: string
  flight_number?: string
  passeggeri: number
  bagagli: number
  passeggero: { nome: string; tel: string } | null
  minore: boolean
  special: string[]
  taxi_estimate: number | null
  note: string
  stato: string
  scade_at?: string
  provider_invitati: { provider_id: string; status: string }[]
  proposte: Proposta[]
  provider_scelto: string | null
  prezzo_finale?: number
  taxi_meter_finale?: number
  extra: Extra[]
  tracking: { started_at?: string; lat: number | null; lng: number | null; updated_at?: string } | null
  pagamento: Pagamento
  recensione: { rating: number; comment: string; at: string } | null
  cancellazione?: { charge: number; refund_pct: number; band?: string }
  noshow?: boolean
}

export const STATI_APERTI = ['pubblicata', 'in_matching', 'con_proposte']

const STATO_LABEL: Record<string, string> = {
  pubblicata: 'Pubblicata',
  in_matching: 'In attesa di proposte',
  con_proposte: 'Proposte ricevute',
  confermata: 'Confermata',
  in_corso: 'In corso',
  in_pagamento: 'Da pagare',
  completata: 'Completata',
  recensita: 'Recensita',
  annullata: 'Annullata',
}

export function statoLabel(stato?: string): string {
  return STATO_LABEL[stato ?? ''] ?? stato ?? '—'
}

export const EXTRA_LABEL: Record<string, string> = {
  attesa: 'Attesa',
  fermata: 'Fermata aggiuntiva',
  cambio: 'Cambio percorso',
}

const ERROR_LABEL: Record<string, string> = {
  not_found: 'Richiesta non trovata',
  forbidden: 'Non hai accesso a questa richiesta',
  invalid_tipo: 'Tipo di corsa non valido',
  minor_consent_required: 'Per un minorenne non accompagnato serve il consenso esplicito del genitore',
  already_closed: 'La corsa è già chiusa',
  not_open: 'La richiesta non è più aperta',
  proposal_not_found: 'Proposta non più disponibile',
  extra_not_found: 'Questo extra non è più in attesa',
  not_taxi: 'Il pagamento finale serve solo per le corse TAXI',
  not_ready: 'La corsa non è ancora pronta per il pagamento',
  invalid_meter: 'Importo del tassametro non valido',
  not_completed: 'Puoi recensire solo una corsa completata',
  invalid_rating: 'Valutazione non valida',
  no_provider: 'Nessun driver assegnato',
  client_payment_method_missing: 'Aggiungi una carta in Pagamenti per confermare o pagare la corsa',
  provider_not_onboarded: 'Il driver non ha ancora attivato i pagamenti: scegli un’altra proposta o riprova più tardi',
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (typeof err.detail === 'object' && err.detail) {
      const d = err.detail as { message?: string; code?: string }
      if (d.message) return d.message
      if (d.code) return ERROR_LABEL[d.code] ?? d.code
    }
    return ERROR_LABEL[err.message] ?? err.message
  }
  return 'Errore di rete'
}

export function eur(v: number | null | undefined): string {
  return typeof v === 'number' ? `€${v.toFixed(2)}` : '—'
}

export function quando(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/** Valore di <input type="datetime-local"> → ISO con l'offset locale
 * (es. 2026-12-09T22:30:00+01:00): il backend calcola notturno/festivo
 * sull'ora così com'è e le fasce di annullamento sul momento reale. */
export function localInputToIso(value: string): string {
  if (!value) return ''
  const d = new Date(value)
  if (isNaN(d.getTime())) return value
  const off = -d.getTimezoneOffset()
  const sign = off >= 0 ? '+' : '-'
  const hh = String(Math.floor(Math.abs(off) / 60)).padStart(2, '0')
  const mm = String(Math.abs(off) % 60).padStart(2, '0')
  const base = value.length === 16 ? `${value}:00` : value
  return `${base}${sign}${hh}:${mm}`
}

/** Fascia di annullamento, stessa logica di _cancellation_outcome nel
 * backend (driver_config.CANCELLATION): >= 4h → rimborso 100%; >= 30 min →
 * 50%; meno di 30 min → 0% (penale piena al driver). Conta solo se c'è un
 * importo bloccato (NCC confermata). */
export function cancellationPreview(
  pickupAt: string,
  prezzo: number,
  cfg?: DriverConfig['cancellation'],
): { band: string; refundPct: number; charge: number; refund: number } {
  const fullH = cfg?.full_refund_hours ?? 4
  const fullChargeMin = cfg?.full_charge_under_min ?? 30
  const pickup = new Date(pickupAt).getTime()
  const deltaMin = isNaN(pickup) ? Infinity : (pickup - Date.now()) / 60000
  if (deltaMin >= fullH * 60) return { band: `oltre ${fullH} ore prima`, refundPct: 100, charge: 0, refund: prezzo }
  if (deltaMin >= fullChargeMin) {
    const charge = Math.round(prezzo * 50) / 100
    return { band: `meno di ${fullH} ore prima`, refundPct: 50, charge, refund: Math.round((prezzo - charge) * 100) / 100 }
  }
  return { band: `meno di ${fullChargeMin} minuti prima`, refundPct: 0, charge: prezzo, refund: 0 }
}
