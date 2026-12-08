/**
 * Tipi e helper condivisi della verticale Pulizie (cliente + fornitore).
 * Il contratto è quello di backend/routers/richieste.py (_richiesta_out) e
 * backend/routers/delivery.py — stesso usato dall'app mobile.
 */
import { ApiError } from './api'
import { apiErrorText, tt, ttFirst } from './i18n'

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


/** Etichetta di stato, con il passaggio intermedio "in attesa di conferma QR". */
export function statoLabel(stato?: string, confermaPending?: boolean): string {
  if (confermaPending && stato === 'in_corso') return tt('pulizie.stato.attesaQr')
  return stato ? ttFirst([`pulizie.stato.${stato}`], stato) : '—'
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return apiErrorText('pulizie', err.message)
  return tt('errors.network')
}

/** Formato del QR condiviso con l'app mobile (src/components/DeliveryConfirm.tsx). */
export const QR_PREFIX = 'JOBBY:'

export function tokenFromQr(data: string): string {
  return data.startsWith(QR_PREFIX) ? data.slice(QR_PREFIX.length) : data
}

export function formatCode(code: string): string {
  return code.replace(/^(\d{3})(\d{3})$/, '$1 $2')
}
