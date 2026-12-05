import { ApiError } from './api'

const STRIPE_ERRORS: Record<string, string> = {
  providers_only: 'Funzione riservata ai professionisti',
  provider_profile_missing: 'Completa prima il tuo profilo professionista',
  client_payment_method_missing: 'Aggiungi una carta di pagamento per confermare un professionista con P.IVA',
  provider_not_onboarded: 'Il professionista non ha ancora attivato i pagamenti: scegli un’altra proposta o riprova più tardi',
}

export function stripeErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return STRIPE_ERRORS[err.message] ?? err.message
  return 'Errore di rete'
}

export interface ConnectStatus {
  connected: boolean
  account_id?: string
  details_submitted: boolean
  payouts_enabled: boolean
}
