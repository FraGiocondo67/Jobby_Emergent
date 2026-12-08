import { ApiError } from './api'
import { apiErrorText, tt } from './i18n'

export function stripeErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return apiErrorText('payments', err.message)
  return tt('errors.network')
}

export interface ConnectStatus {
  connected: boolean
  account_id?: string
  details_submitted: boolean
  payouts_enabled: boolean
}
