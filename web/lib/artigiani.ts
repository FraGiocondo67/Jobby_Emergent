/**
 * Contratto della verticale Artigiani (backend/routers/artigiani.py).
 * Diverso da Pulizie: nessuna conferma QR, ma una "fase 2" con preventivo a
 * voci ed extra approvati dal cliente; i soldi si bloccano in più fasi
 * (chiamata/paniere → preventivo → extra) e si liberano tutti al complete.
 */
import { ApiError } from './api'
import { apiErrorText, tt, ttFirst } from './i18n'

export interface Label {
  it: string
  en?: string
}

export interface Mestiere {
  id: string
  it: string
  en: string
  icon?: string | null
  abilitazione: boolean
  fgas: boolean
  /** Ammette il binario persona_lf (Libretto Famiglia). */
  libretto: boolean
  /** Ha davvero la fase preventivo dopo la diagnosi. */
  stage2: boolean
  stagionale: boolean
}

export interface PaniereItem {
  id: string
  it: string
  en: string
  prezzo: number
}

export interface ParamOption {
  id: string
  label: Label
  needs_text?: boolean
  sub?: { id: string; label: Label }[]
}

export interface ParamDef {
  id: string
  type: 'cascade' | 'select' | 'text' | 'number'
  required?: boolean
  label: Label
  options?: ParamOption[]
}

export interface Option {
  id: string
  it: string
  en?: string
}

export interface ArtConfig {
  mestieri: Mestiere[]
  paniere: Record<string, PaniereItem[]>
  esiti: Option[]
  binari: Option[]
  parametri: Record<string, ParamDef[]>
  fasce_orarie: Option[]
  chiamata_default: Record<string, number>
  fasce_urgenza: Option[]
  garanzia_giorni: number
  preventivo_giorni: number
  fee_pct: number
}

export interface Proposta {
  provider_id: string
  provider_nome?: string
  provider_rating?: number
  abilitazione_ok?: boolean
  tariffa_oraria?: number | null
  tempi_tipici?: string | null
  prezzo: number
  modalita?: string
  message?: string
}

export interface VocePreventivo {
  descrizione: string
  tipo: string
  qta: number
  prezzo_unit: number
}

export interface Preventivo {
  voci: VocePreventivo[]
  lavoro_totale: number
  importo_da_autorizzare: number
  descrizione_lavoro?: string
  tempi?: string
  secondo_appuntamento?: string
  scomputo_chiamata?: boolean
  stato: 'in_attesa' | 'accettato' | 'rifiutato'
}

export interface Extra {
  id: string
  descrizione: string
  importo: number
  stato: 'in_attesa' | 'approvato' | 'rifiutato'
}

export interface Pagamento {
  holds?: { kind: string; amount?: number; nominale?: number }[]
  totale_bloccato?: number
  stato?: string
}

export interface ArtRichiesta {
  richiesta_id: string
  role?: 'client' | 'provider'
  mestiere: string
  modalita: 'paniere' | 'diagnosi'
  intervento_id?: string
  intervento?: PaniereItem | null
  parametri?: Record<string, unknown>
  descrizione?: string
  binario?: string
  urgente?: boolean
  fascia_urgenza?: string
  fascia_oraria?: string
  data_ora?: string
  indirizzo?: string
  accesso?: string
  stato?: string
  proposte?: Proposta[]
  provider_scelto?: string | null
  preventivo?: Preventivo | null
  extra_richieste?: Extra[]
  pagamento?: Pagamento | null
  esito?: string
  completata_at?: string
  garanzia_richiesta?: { stato: string; at: string } | null
  recensione?: { rating: number; comment?: string } | null
  created_at?: string
  /** Solo in /artigiani/incoming: prezzo calcolato col listino del fornitore. */
  my_price?: number | null
  my_proposal?: Proposta | null
}

export function statoLabel(stato?: string): string {
  return stato ? ttFirst([`artigiani.stato.${stato}`], stato) : '—'
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (typeof err.detail === 'object' && err.detail) {
      // Tetti Libretto Famiglia (lf_pg.check_ceilings) e simili: dettaglio strutturato.
      const d = err.detail as { message?: string; code?: string }
      if (d.message) return d.message
      if (d.code) return apiErrorText('artigiani', d.code)
    }
    return apiErrorText('artigiani', err.message)
  }
  return tt('errors.network')
}

export function eur(v: number | null | undefined): string {
  return typeof v === 'number' ? `€${v.toFixed(2)}` : '—'
}

/** Riassunto leggibile dei parametri compilati (stessa logica di buildDesc nell'app mobile). */
export function describeParams(defs: ParamDef[], values: Record<string, unknown>): string {
  return defs
    .map((p) => {
      const v = values[p.id] as Record<string, string> | string | number | undefined
      if (v == null || v === '') return null
      if (p.type === 'cascade' && typeof v === 'object') {
        const cat = p.options?.find((o) => o.id === v.categoria)
        const el = cat?.sub?.find((s) => s.id === v.elemento)
        return `${p.label.it}: ${cat?.label.it ?? ''}${el ? ` › ${el.label.it}` : ''}`
      }
      if (p.type === 'select' && typeof v === 'object') {
        const o = p.options?.find((x) => x.id === v.id)
        return `${p.label.it}: ${o?.label.it ?? ''}${v.text ? ` (${v.text})` : ''}`
      }
      return `${p.label.it}: ${v}`
    })
    .filter(Boolean)
    .join(' · ')
}

export function paramsValid(defs: ParamDef[], values: Record<string, unknown>): boolean {
  return defs.every((p) => {
    if (!p.required) return true
    const v = values[p.id] as Record<string, string> | string | number | undefined
    if (p.type === 'cascade') return typeof v === 'object' && !!v?.categoria && !!v?.elemento
    if (p.type === 'select') {
      if (typeof v !== 'object' || !v?.id) return false
      const o = p.options?.find((x) => x.id === v.id)
      return !o?.needs_text || !!(v.text ?? '').trim()
    }
    if (p.type === 'number') return String(v ?? '').trim() !== ''
    return String(v ?? '').trim().length > 1
  })
}
