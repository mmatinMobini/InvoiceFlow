import type { CurrencyCode } from '@/types'

export interface ClientStats {
  invoiceCount: number
  billed: number
  paid: number
  outstanding: number
  currency: CurrencyCode
}
