/* ------------------------------------------------------------------ */
/*  Central domain types for InvoiceFlow                               */
/* ------------------------------------------------------------------ */

export type ID = string

/* ---------------------------- Clients ---------------------------- */

export interface Client {
  id: ID
  /** Full name of the contact or company */
  name: string
  company?: string
  email: string
  phone?: string
  address?: string
  city?: string
  country?: string
  taxId?: string
  notes?: string
  createdAt: string
}

/* ---------------------------- Invoices --------------------------- */

export type DiscountType = 'percentage' | 'fixed'
export type TaxType = DiscountType

export interface Discount {
  type: DiscountType
  value: number
}

export interface InvoiceItem {
  id: ID
  description: string
  quantity: number
  unitPrice: number
  discountType: DiscountType
  discountValue: number
}

/**
 * Stored invoice status. `partially_paid` and `overdue` are derived
 * from payments + dates (see lib/status.ts) so they can never go stale.
 */
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'cancelled'

/** Every status the UI can display, including derived ones. */
export type DisplayInvoiceStatus =
  | InvoiceStatus
  | 'partially_paid'
  | 'overdue'

export type PaymentTerms =
  | 'due_on_receipt'
  | 'net_7'
  | 'net_15'
  | 'net_30'
  | 'net_60'

export interface Invoice {
  id: ID
  number: string
  clientId: ID
  /** ISO date (yyyy-MM-dd) */
  issueDate: string
  /** ISO date (yyyy-MM-dd) */
  dueDate: string
  currency: CurrencyCode
  status: InvoiceStatus
  items: InvoiceItem[]
  /** Invoice-level discount applied after item discounts */
  discount: Discount | null
  /** Tax applied on the discounted subtotal */
  tax: Discount | null
  notes?: string
  terms?: string
  createdAt: string
  updatedAt: string
}

/* ---------------------------- Payments --------------------------- */

export type PaymentMethod = 'bank_transfer' | 'cash' | 'credit_card' | 'other'

export interface Payment {
  id: ID
  invoiceId: ID
  amount: number
  /** ISO date (yyyy-MM-dd) */
  date: string
  method: PaymentMethod
  reference?: string
  notes?: string
  createdAt: string
}

/* ---------------------------- Settings --------------------------- */

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'INR'
  | 'AED'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface BusinessInfo {
  name: string
  email: string
  phone: string
  address: string
  /** Base64 data URL (png/jpeg) */
  logo?: string
}

export interface Settings {
  business: BusinessInfo
  defaultCurrency: CurrencyCode
  defaultTaxRate: number
  defaultTaxType: TaxType
  defaultPaymentTerms: PaymentTerms
  invoiceNumberPrefix: string
  nextInvoiceNumber: number
  defaultNotes: string
  defaultTerms: string
  theme: ThemePreference
}

/* --------------------------- Computed ---------------------------- */

export interface LineTotals {
  itemId: ID
  lineSubtotal: number
  discountAmount: number
  lineNet: number
}

export interface InvoiceTotals {
  subtotal: number
  itemDiscounts: number
  invoiceDiscount: number
  taxableAmount: number
  taxAmount: number
  total: number
  paidAmount: number
  balanceDue: number
}

/* ------------------------- UI aux types -------------------------- */

export interface DateRange {
  from?: string
  to?: string
}

export type SortDirection = 'asc' | 'desc'

export interface SortState<T extends string = string> {
  key: T
  direction: SortDirection
}
