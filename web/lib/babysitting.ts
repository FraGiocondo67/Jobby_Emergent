/**
 * Contratto della verticale Babysitting (backend/routers/babysitting.py +
 * babysitting_config.py). Differenze dalle altre verticali:
 * - schede bambino in una tabella propria (child_cards), create PRIMA della
 *   richiesta; doppia visibilità: chi non è il fornitore confermato vede solo
 *   `bambini_generic` (fascia d'età + flag allergia), mai i dettagli;
 * - binari `persona_lf` / `piva` (NON "impresa" come Pulizie/Artigiani);
 * - dopo la conferma: incontro conoscitivo, poi codice inizio e codice fine
 *   (4 cifre, generati dal fornitore e inseriti dalla famiglia).
 */
import { ApiError } from './api'

export type Binario = 'persona_lf' | 'piva'

export interface Opt {
  id: string
  it: string
  en?: string
}

export interface BsConfigOptions {
  school_levels: Opt[]
  subjects: Opt[]
  languages: Opt[]
  certifications: (Opt & { highlight?: boolean })[]
  age_bands: Opt[]
  availability_slots: Opt[]
  ricorrenze: Opt[]
  guided_questions: Opt[]
  binari: (Opt & { desc_it?: string })[]
  emergency_numbers: { label_it: string; number: string }[]
  min_child_age_months: number
  fee_pct: number
}

export interface Child {
  card_id: string
  nome: string
  eta_mesi: number
  sesso?: string
  abitudini?: string
  allergie?: string
  note?: string
  consenso?: boolean
}

export interface ChildInput {
  nome: string
  eta_mesi: number
  sesso: string
  abitudini: string
  allergie: string
  note: string
  consenso: boolean
}

export interface ChildGeneric {
  eta_band: string
  eta_band_it: string
  esigenza: string
}

/** Configurazione del lavoro (BsConfig nel backend). */
export interface BsJobConfig {
  n_bambini: number
  durata_ore: number
  ripetizioni_attiva: boolean
  ripetizioni_materie: string[]
  ripetizioni_ore: number
  ripetizioni_livello: string
  serale: boolean
  festivo: boolean
}

export interface Breakdown {
  work_total: number
  ore_babysitting: number
  ore_ripetizioni: number
  voce_babysitting: number
  voce_ripetizioni: number
  supplemento_bambini: number
  jobby_fee: number
  fee_pct: number
  total_client: number
  lf_nominale?: number
  lf_voucher?: number
  lf_netto_lavoratrice?: number
}

export interface BsProposta {
  provider_id: string
  provider_nome?: string
  provider_rating?: number
  esperienza_anni?: number
  lingue?: string[]
  certificazioni?: string[]
  presentazione?: Record<string, string>
  casellario_ok?: boolean
  price: number
  breakdown?: Breakdown
  message?: string
}

export interface Codice {
  provider_at?: string
  code?: string
  confirmed_at?: string | null
  deadline?: string
}

export interface BsRichiesta {
  richiesta_id: string
  role?: 'client' | 'provider'
  binario?: Binario
  config?: BsJobConfig
  bambini_generic?: ChildGeneric[]
  /** Solo per la famiglia e per il fornitore confermato. */
  bambini_full?: Child[]
  indirizzo?: string
  accesso?: string
  data_ora?: string
  ora_fine?: string
  urgente?: boolean
  ricorrenza?: string
  giorni_preferiti?: string[]
  durata_ore?: number
  note?: string
  stato?: string
  proposte?: BsProposta[]
  provider_scelto?: string | null
  incontro?: { mode: 'video' | 'persona'; slot?: string; link?: string; stato?: string } | null
  inizio?: Codice | null
  fine?: Codice | null
  add_child_request?: { card_id: string; stato: 'richiesto' | 'accettato' | 'rifiutato'; at?: string } | null
  supplemento_applicato?: number
  pagamento_lavoro?: { stato?: string; totale_bloccato?: number; holds?: { kind: string }[] } | null
  recensione?: { rating: number; comment?: string } | null
  created_at?: string
  /** Solo in /babysitting/incoming: prezzo col listino del fornitore. */
  price?: Breakdown
  my_proposal?: BsProposta | null
}

export interface BsListino {
  binario: Binario
  tariffa_oraria: number
  tariffa_ripetizioni: Record<string, number>
  materie: string[]
  maggiorazione_serale_pct: number
  maggiorazione_festiva_pct: number
  supplemento_bambino: number
  raggio_km: number
  minimo_ore: number
}

export const DEFAULT_LISTINO: BsListino = {
  binario: 'persona_lf',
  tariffa_oraria: 10,
  tariffa_ripetizioni: { elementari: 12, medie: 16, superiori: 20 },
  materie: [],
  maggiorazione_serale_pct: 0,
  maggiorazione_festiva_pct: 0,
  supplemento_bambino: 0,
  raggio_km: 15,
  minimo_ore: 2,
}

export interface BsProfile {
  esperienza_anni: number
  fasce_eta: string[]
  lingue: string[]
  certificazioni: string[]
  materie: string[]
  livelli: string[]
  presentazione: Record<string, string>
  disponibilita: string[]
}

export const EMPTY_PROFILE: BsProfile = {
  esperienza_anni: 0,
  fasce_eta: [],
  lingue: [],
  certificazioni: [],
  materie: [],
  livelli: [],
  presentazione: {},
  disponibilita: [],
}

export const BINARIO_LABEL: Record<Binario, string> = {
  persona_lf: 'Libretto Famiglia (INPS)',
  piva: 'Professionista con P.IVA',
}

export const STATO_LABEL: Record<string, string> = {
  bozza: 'Bozza',
  pubblicata: 'In cerca di una babysitter',
  in_matching: 'In cerca di una babysitter',
  con_proposte: 'Babysitter disponibili',
  confermata: 'Confermata',
  in_corso: 'In corso',
  completata: 'Completata',
  recensita: 'Completata e recensita',
  annullata: 'Annullata',
}

/** Etichetta di stato con i passaggi intermedi dei codici. */
export function statoLabel(r: Pick<BsRichiesta, 'stato' | 'inizio' | 'fine'> | undefined): string {
  const stato = r?.stato ?? ''
  if (stato === 'confermata' && r?.inizio?.provider_at && !r.inizio.confirmed_at) return 'In attesa del codice di inizio'
  if (stato === 'in_corso' && r?.fine?.provider_at) return 'In attesa del codice di fine'
  return STATO_LABEL[stato] ?? (stato || '—')
}

export const APERTI = ['pubblicata', 'in_matching', 'con_proposte']
export const ATTIVI = ['confermata', 'in_corso']

const ERROR_LABEL: Record<string, string> = {
  not_found: 'Richiesta non trovata',
  forbidden: 'Non hai accesso a questa richiesta',
  consent_required: 'Serve il consenso al trattamento dei dati del bambino',
  name_required: 'Inserisci il nome del bambino',
  no_children_selected: 'Seleziona almeno un bambino',
  child_too_young: 'Il servizio non è ancora disponibile per bambini sotto i 12 mesi',
  child_not_found: 'Scheda bambino non trovata',
  invalid_binario: 'Modalità di pagamento non valida',
  already_done: 'La richiesta è già conclusa',
  not_invited: 'Non sei tra le babysitter invitate',
  not_open: 'La richiesta non è più aperta',
  proposal_not_found: 'Proposta non trovata',
  not_confirmed: 'La richiesta non è nello stato giusto',
  invalid_mode: 'Modalità di incontro non valida',
  no_start: 'La babysitter non ha ancora segnato l’inizio',
  no_end: 'La babysitter non ha ancora segnato la fine',
  not_in_progress: 'L’attività non è in corso',
  not_completed: 'L’attività non è ancora completata',
  invalid_rating: 'Valutazione non valida (da 1 a 5 stelle)',
  no_provider: 'Nessuna babysitter assegnata',
  not_active: 'Si può aggiungere un bambino solo a richiesta confermata o in corso',
  no_request: 'Nessuna richiesta di aggiunta in attesa',
  providers_only: 'Funzione riservata ai fornitori',
  provider_profile_missing: 'Completa prima il tuo profilo fornitore',
  invalid_document: 'Documento non valido',
  client_payment_method_missing: 'Aggiungi una carta in “Pagamenti” per confermare una babysitter con P.IVA',
  provider_not_onboarded: 'La babysitter non ha ancora attivato i pagamenti: scegli un’altra proposta o riprova più tardi',
  payment_not_held: 'Il pagamento non risulta bloccato in garanzia',
  'lf_ceiling_exceeded:couple_eur': 'Superato il tetto annuo del Libretto Famiglia tra te e questa babysitter',
  'lf_ceiling_exceeded:family_eur': 'Superato il tetto annuo del tuo Libretto Famiglia',
  'lf_ceiling_exceeded:worker_eur': 'La babysitter ha raggiunto il tetto annuo del Libretto Famiglia',
  'lf_ceiling_exceeded:worker_hours': 'La babysitter ha raggiunto il tetto annuo di ore del Libretto Famiglia',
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

export function etaLabel(mesi: number): string {
  if (mesi < 24) return `${mesi} mesi`
  const anni = Math.floor(mesi / 12)
  return `${anni} anni`
}

/** "2026-12-10T15:00:00" → "10/12/2026 15:00 – 18:00" (orari locali, senza fuso). */
export function quando(r: Pick<BsRichiesta, 'data_ora' | 'ora_fine' | 'urgente'>): string {
  if (!r.data_ora) return r.urgente ? '⚡ Urgente' : 'Data da definire'
  const [d, t] = r.data_ora.split('T')
  const [y, m, g] = d.split('-')
  const start = t?.slice(0, 5)
  const end = r.ora_fine?.split('T')[1]?.slice(0, 5)
  return `${r.urgente ? '⚡ ' : ''}${g}/${m}/${y}${start ? ` ${start}` : ''}${end ? ` – ${end}` : ''}`
}

export function labelOf(opts: Opt[] | undefined, id: string): string {
  return opts?.find((o) => o.id === id)?.it ?? id
}

export const MAX_DOC_BYTES = 4 * 1024 * 1024

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result))
    fr.onerror = () => reject(fr.error)
    fr.readAsDataURL(file)
  })
}
