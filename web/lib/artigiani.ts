/**
 * Contratto della verticale Artigiani (backend/routers/artigiani.py).
 * Diverso da Pulizie: nessuna conferma QR, ma una "fase 2" con preventivo a
 * voci ed extra approvati dal cliente; i soldi si bloccano in più fasi
 * (chiamata/paniere → preventivo → extra) e si liberano tutti al complete.
 */
import { ApiError } from './api'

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

export const STATO_LABEL: Record<string, string> = {
  pubblicata: 'In cerca di un professionista',
  in_matching: 'In cerca di un professionista',
  con_proposte: 'Proposte ricevute',
  confermata: 'Confermata',
  preventivo_inviato: 'Preventivo da valutare',
  in_corso: 'Lavoro in corso',
  completata: 'Completata',
  recensita: 'Completata e recensita',
  annullata: 'Annullata',
}

export function statoLabel(stato?: string): string {
  return STATO_LABEL[stato ?? ''] ?? stato ?? '—'
}

const ERROR_LABEL: Record<string, string> = {
  not_found: 'Richiesta non trovata',
  forbidden: 'Non hai accesso a questa richiesta',
  invalid_mestiere: 'Mestiere non valido',
  binario_not_allowed: 'Questo mestiere non ammette il Libretto Famiglia',
  invalid_modalita: 'Modalità non valida',
  already_closed: 'La richiesta è già chiusa',
  not_invited: 'Non sei tra i professionisti invitati',
  not_open: 'La richiesta non è più aperta',
  proposal_not_found: 'Proposta non trovata',
  not_confirmed: 'La richiesta non è nello stato giusto per il preventivo',
  invalid_esito: 'Esito non valido',
  no_pending_preventivo: 'Nessun preventivo in attesa',
  not_in_progress: 'Il lavoro non è in corso',
  invalid_importo: 'Importo non valido',
  extra_not_found: 'Extra non trovato o già gestito',
  not_completed: 'Il lavoro non è ancora completato',
  garanzia_scaduta: 'Il periodo di garanzia è scaduto',
  invalid_rating: 'Valutazione non valida (da 1 a 5 stelle)',
  no_provider: 'Nessun professionista assegnato',
  providers_only: 'Funzione riservata ai professionisti',
  provider_profile_missing: 'Completa prima il tuo profilo professionista',
  invalid_document: 'Documento non valido',
  client_payment_method_missing: 'Aggiungi una carta in “Pagamenti” per confermare un professionista con P.IVA',
  provider_not_onboarded: 'Il professionista non ha ancora attivato i pagamenti: scegli un’altra proposta o riprova più tardi',
  invalid_binario: 'Modalità di pagamento non valida',
  payment_not_held: 'Il pagamento non risulta bloccato in garanzia',
  'lf_ceiling_exceeded:couple_eur': 'Superato il tetto annuo del Libretto Famiglia tra te e questo professionista',
  'lf_ceiling_exceeded:family_eur': 'Superato il tetto annuo del tuo Libretto Famiglia',
  'lf_ceiling_exceeded:worker_eur': 'Il professionista ha raggiunto il tetto annuo del Libretto Famiglia',
  'lf_ceiling_exceeded:worker_hours': 'Il professionista ha raggiunto il tetto annuo di ore del Libretto Famiglia',
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (typeof err.detail === 'object' && err.detail) {
      // Tetti Libretto Famiglia (lf_pg.check_ceilings) e simili: dettaglio strutturato.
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
