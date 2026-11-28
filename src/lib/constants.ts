import type {
  CurrencyCode,
  DisplayInvoiceStatus,
  PaymentMethod,
  PaymentTerms,
} from '@/types'

/* --------------------------- Statuses ---------------------------- */

export const INVOICE_STATUS_META: Record<
  DisplayInvoiceStatus,
  { label: string; dot: string; badgeClass: string }
> = {
  draft: {
    label: 'Draft',
    dot: 'bg-zinc-400',
    badgeClass: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  },
  sent: {
    label: 'Sent',
    dot: 'bg-blue-500',
    badgeClass:
      'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  partially_paid: {
    label: 'Partially Paid',
    dot: 'bg-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  paid: {
    label: 'Paid',
    dot: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  overdue: {
    label: 'Overdue',
    dot: 'bg-red-500',
    badgeClass: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-zinc-400',
    badgeClass: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400',
  },
}

/** Status filters shown on the invoices list, in order. */
export const INVOICE_STATUS_FILTERS: DisplayInvoiceStatus[] = [
  'draft',
  'sent',
  'partially_paid',
  'overdue',
  'paid',
  'cancelled',
]

/* -------------------------- Payments ----------------------------- */

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string }
> = {
  bank_transfer: { label: 'Bank Transfer' },
  cash: { label: 'Cash' },
  credit_card: { label: 'Credit Card' },
  other: { label: 'Other' },
}

export const PAYMENT_METHODS = Object.keys(
  PAYMENT_METHOD_META,
) as PaymentMethod[]

/* ------------------------ Payment terms -------------------------- */

export const PAYMENT_TERMS_META: Record<
  PaymentTerms,
  { label: string; days: number | null }
> = {
  due_on_receipt: { label: 'Due on Receipt', days: 0 },
  net_7: { label: 'Net 7', days: 7 },
  net_15: { label: 'Net 15', days: 15 },
  net_30: { label: 'Net 30', days: 30 },
  net_60: { label: 'Net 60', days: 60 },
}

export const PAYMENT_TERMS = Object.keys(
  PAYMENT_TERMS_META,
) as PaymentTerms[]

/* --------------------------- Currency ---------------------------- */

export const CURRENCIES: CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'JPY',
  'INR',
  'AED',
]

/** Currencies with zero decimal places. */
export const ZERO_DECIMAL_CURRENCIES = new Set<CurrencyCode>(['JPY'])

/* ---------------------------- Storage ---------------------------- */

export const STORAGE_KEYS = {
  invoices: 'if.invoices',
  clients: 'if.clients',
  payments: 'if.payments',
  settings: 'if.settings',
  ui: 'if.ui',
  seeded: 'if.seeded',
} as const

export const STORAGE_VERSION = 1
