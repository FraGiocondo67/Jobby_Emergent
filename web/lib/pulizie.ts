/**
 * Tipi e helper condivisi della verticale Pulizie (cliente + fornitore).
 * Il contratto è quello di backend/routers/richieste.py (_richiesta_out) e
 * backend/routers/delivery.py — stesso usato dall'app mobile.
 */
import { ApiError } from './api'

export interface Recensione {
  rating: number
  comment?: string
  at?: string
  reply?: string
  reply_at?: string
}

export interface Proposta {
  provider_id: string
  provider_nome?: string
  price: number
}

export interface RichiestaDetail {
  richiesta_id: string
  role?: 'client' | 'provider'
  indirizzo?: string
  data_ora?: string
  stato?: string
  binario?: string
  note?: string
  prezzo_finale?: number | null
  prezzo_listino?: number | null
  proposte?: Proposta[]
  provider_scelto?: string | null
  conferma_pending?: boolean
  recensione?: Recensione | null
  pagamento_lavoro?: { stato?: string } | null
}

export const STATO_LABEL: Record<string, string> = {
  bozza: 'Bozza',
  pubblicata: 'In cerca di un professionista',
  in_matching: 'In cerca di un professionista',
  con_proposte: 'Proposte ricevute',
  confermata: 'Confermata',
  in_corso: 'In corso',
  completata: 'Completata',
  recensita: 'Completata e recensita',
  annullata: 'Annullata',
}

/** Etichetta di stato, con il passaggio intermedio "in attesa di conferma QR". */
export function statoLabel(stato?: string, confermaPending?: boolean): string {
  if (confermaPending && stato === 'in_corso') return 'In attesa di conferma (QR/codice)'
  return STATO_LABEL[stato ?? ''] ?? stato ?? '—'
}

const ERROR_LABEL: Record<string, string> = {
  not_found: 'Richiesta non trovata',
  forbidden: 'Non hai accesso a questa richiesta',
  not_confirmed: 'La richiesta non è ancora confermata',
  not_in_progress: 'Il lavoro non risulta iniziato',
  payment_not_held: 'Il pagamento non risulta bloccato in garanzia',
  provider_not_onboarded: 'Il professionista non ha ancora completato la configurazione dei pagamenti',
  client_payment_method_missing: 'Aggiungi una carta in “Pagamenti” per confermare un professionista con P.IVA',
  invalid_code: 'Codice non valido: controlla le 6 cifre',
  not_your_delivery: 'Questo QR/codice non appartiene a un tuo lavoro',
  not_completed: 'Il lavoro non è ancora completato',
  invalid_rating: 'Valutazione non valida (da 1 a 5 stelle)',
  no_provider: 'Nessun professionista assegnato',
  no_review: 'Non c’è ancora nessuna recensione',
  already_replied: 'Hai già risposto a questa recensione',
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return ERROR_LABEL[err.message] ?? err.message
  return 'Errore di rete'
}

/** Formato del QR condiviso con l'app mobile (src/components/DeliveryConfirm.tsx). */
export const QR_PREFIX = 'JOBBY:'

export function tokenFromQr(data: string): string {
  return data.startsWith(QR_PREFIX) ? data.slice(QR_PREFIX.length) : data
}

export function formatCode(code: string): string {
  return code.replace(/^(\d{3})(\d{3})$/, '$1 $2')
}
