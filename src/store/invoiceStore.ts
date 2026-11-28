import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { computeInvoiceTotals } from '@/lib/calculations'
import { STORAGE_KEYS } from '@/lib/constants'
import { todayISO, uid } from '@/lib/utils'
import { useSettingsStore } from '@/store/settingsStore'
import { createZustandStorage } from '@/services/storage/storageService'
import type { Discount, ID, Invoice, InvoiceItem, InvoiceStatus, Payment } from '@/types'

export interface InvoiceInput {
  clientId: ID
  issueDate: string
  dueDate: string
  currency: Invoice['currency']
  status: InvoiceStatus
  items: InvoiceItem[]
  discount: Discount | null
  tax: Discount | null
  notes?: string
  terms?: string
}

interface InvoiceStore {
  invoices: Invoice[]
  addInvoice: (input: InvoiceInput, number?: string) => Invoice
  updateInvoice: (id: ID, patch: Partial<InvoiceInput>) => void
  deleteInvoice: (id: ID) => void
  duplicateInvoice: (id: ID) => Invoice | null
  markAsSent: (id: ID) => void
  /**
   * Recompute the stored status after payments changed.
   * `partially_paid` / `overdue` stay derived; here we only persist the
   * base transitions (sent ⇄ paid) so lists stay consistent.
   */
  syncInvoiceStatus: (id: ID, paidAmount: number, total: number) => void
  getInvoice: (id: ID) => Invoice | undefined
}

export const useInvoiceStore = create<InvoiceStore>()(
  persist(
    (set, get) => ({
      invoices: [],

      addInvoice: (input, number) => {
        const now = new Date().toISOString()
        const invoice: Invoice = {
          ...input,
          id: uid('inv'),
          number: number ?? useSettingsStore.getState().consumeNextInvoiceNumber(),
          createdAt: now,
          updatedAt: now,
        }
        set((state) => ({ invoices: [invoice, ...state.invoices] }))
        return invoice
      },

      updateInvoice: (id, patch) =>
        set((state) => ({
          invoices: state.invoices.map((inv) =>
            inv.id === id ? { ...inv, ...patch, updatedAt: new Date().toISOString() } : inv,
          ),
        })),

      deleteInvoice: (id) =>
        set((state) => ({ invoices: state.invoices.filter((inv) => inv.id !== id) })),

      duplicateInvoice: (id) => {
        const source = get().getInvoice(id)
        if (!source) return null
        const now = new Date().toISOString()
        const copy: Invoice = {
          ...source,
          id: uid('inv'),
          number: useSettingsStore.getState().consumeNextInvoiceNumber(),
          status: 'draft',
          issueDate: todayISO(),
          items: source.items.map((item) => ({ ...item, id: uid('it') })),
          createdAt: now,
          updatedAt: now,
        }
        set((state) => ({ invoices: [copy, ...state.invoices] }))
        return copy
      },

      markAsSent: (id) =>
        set((state) => ({
          invoices: state.invoices.map((inv) =>
            inv.id === id && inv.status === 'draft'
              ? { ...inv, status: 'sent', updatedAt: new Date().toISOString() }
              : inv,
          ),
        })),

      syncInvoiceStatus: (id, paidAmount, total) => {
        set((state) => ({
          invoices: state.invoices.map((inv) => {
            if (inv.id !== id) return inv
            // Drafts and cancelled invoices never auto-transition.
            if (inv.status === 'draft' || inv.status === 'cancelled') return inv
            const fullyPaid = total > 0 && paidAmount >= total
            if (fullyPaid && inv.status !== 'paid') return { ...inv, status: 'paid' }
            if (!fullyPaid && inv.status === 'paid') return { ...inv, status: 'sent' }
            return inv
          }),
        }))
      },

      getInvoice: (id) => get().invoices.find((inv) => inv.id === id),
    }),
    {
      name: STORAGE_KEYS.invoices,
      storage: createJSONStorage(() => createZustandStorage()),
    },
  ),
)

/* --------------------------- helpers ----------------------------- */

/** Payments belonging to an invoice, sorted by date. */
export function paymentsForInvoice(payments: Payment[], invoiceId: ID): Payment[] {
  return payments
    .filter((p) => p.invoiceId === invoiceId)
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Totals for an invoice given the full payments collection. */
export function invoiceTotals(invoice: Invoice, payments: Payment[]) {
  return computeInvoiceTotals(invoice, paymentsForInvoice(payments, invoice.id))
}
