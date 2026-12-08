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
import { apiErrorText, loc, tt, ttFirst } from './i18n'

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

/** Getter: l'etichetta segue la lingua corrente anche fuori da React. */
export const BINARIO_LABEL: Record<Binario, string> = {
  get persona_lf() {
    return tt('babysitting.binario.persona_lf')
  },
  get piva() {
    return tt('babysitting.binario.piva')
  },
}

/** Etichetta di stato con i passaggi intermedi dei codici. */
export function statoLabel(r: Pick<BsRichiesta, 'stato' | 'inizio' | 'fine'> | undefined): string {
  const stato = r?.stato ?? ''
  if (stato === 'confermata' && r?.inizio?.provider_at && !r.inizio.confirmed_at) return tt('babysitting.stato.waitStartCode')
  if (stato === 'in_corso' && r?.fine?.provider_at) return tt('babysitting.stato.waitEndCode')
  return stato ? ttFirst([`babysitting.stato.${stato}`], stato) : '—'
}

export const APERTI = ['pubblicata', 'in_matching', 'con_proposte']
export const ATTIVI = ['confermata', 'in_corso']

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (typeof err.detail === 'object' && err.detail) {
      const d = err.detail as { message?: string; code?: string }
      if (d.message) return d.message
      if (d.code) return apiErrorText('babysitting', d.code)
    }
    return apiErrorText('babysitting', err.message)
  }
  return tt('errors.network')
}

export function eur(v: number | null | undefined): string {
  return typeof v === 'number' ? `€${v.toFixed(2)}` : '—'
}

export function etaLabel(mesi: number): string {
  if (mesi < 24) return tt('babysitting.months', { n: mesi })
  return tt('babysitting.years', { n: Math.floor(mesi / 12) })
}

/** "2026-12-10T15:00:00" → "10/12/2026 15:00 – 18:00" (orari locali, senza fuso). */
export function quando(r: Pick<BsRichiesta, 'data_ora' | 'ora_fine' | 'urgente'>): string {
  if (!r.data_ora) return r.urgente ? tt('babysitting.urgent') : tt('babysitting.dateTbd')
  const [d, t] = r.data_ora.split('T')
  const [y, m, g] = d.split('-')
  const start = t?.slice(0, 5)
  const end = r.ora_fine?.split('T')[1]?.slice(0, 5)
  return `${r.urgente ? '⚡ ' : ''}${g}/${m}/${y}${start ? ` ${start}` : ''}${end ? ` – ${end}` : ''}`
}

export function labelOf(opts: Opt[] | undefined, id: string): string {
  const o = opts?.find((x) => x.id === id)
  return o ? loc(o) : id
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
