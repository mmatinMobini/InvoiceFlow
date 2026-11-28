import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { computeInvoiceTotals } from '@/lib/calculations'
import { STORAGE_KEYS } from '@/lib/constants'
import { round2, uid } from '@/lib/utils'
import { createZustandStorage } from '@/services/storage/storageService'
import { useInvoiceStore } from '@/store/invoiceStore'
import type { ID, Payment, PaymentMethod } from '@/types'

export interface PaymentInput {
  invoiceId: ID
  amount: number
  date: string
  method: PaymentMethod
  reference?: string
  notes?: string
}

export interface PaymentValidation {
  ok: boolean
  error?: string
  maxAmount: number
}

interface PaymentStore {
  payments: Payment[]
  /**
   * Validate a payment against the invoice's outstanding balance.
   * Payments above the balance are rejected — partial payments are
   * the supported way to overpay-tracking-free record amounts.
   */
  validatePayment: (invoiceId: ID, amount: number, excludePaymentId?: ID) => PaymentValidation
  addPayment: (input: PaymentInput) => Payment | null
  updatePayment: (id: ID, patch: Partial<PaymentInput>) => boolean
  deletePayment: (id: ID) => void
  removePaymentsForInvoice: (invoiceId: ID) => void
}

function syncInvoiceAfterPaymentChange(invoiceId: ID) {
  const { invoices } = useInvoiceStore.getState()
  const invoice = invoices.find((inv) => inv.id === invoiceId)
  if (!invoice) return
  const payments = usePaymentStore.getState().payments.filter((p) => p.invoiceId === invoiceId)
  const totals = computeInvoiceTotals(invoice, payments)
  useInvoiceStore.getState().syncInvoiceStatus(invoiceId, totals.paidAmount, totals.total)
}

export const usePaymentStore = create<PaymentStore>()(
  persist(
    (set, get) => ({
      payments: [],

      validatePayment: (invoiceId, amount, excludePaymentId) => {
        const { invoices } = useInvoiceStore.getState()
        const invoice = invoices.find((inv) => inv.id === invoiceId)
        if (!invoice) {
          return { ok: false, error: 'Invoice not found.', maxAmount: 0 }
        }
        const others = get()
          .payments.filter((p) => p.invoiceId === invoiceId && p.id !== excludePaymentId)
          .reduce((sum, p) => sum + Math.max(0, p.amount || 0), 0)
        const totals = computeInvoiceTotals(invoice, [])
        const maxAmount = round2(Math.max(0, totals.total - others))
        if (amount <= 0) {
          return { ok: false, error: 'Amount must be greater than zero.', maxAmount }
        }
        if (amount > maxAmount + 0.001) {
          return {
            ok: false,
            error: `Amount exceeds the outstanding balance of $${maxAmount.toFixed(2)}.`,
            maxAmount,
          }
        }
        return { ok: true, maxAmount }
      },

      addPayment: (input) => {
        const validation = get().validatePayment(input.invoiceId, input.amount)
        if (!validation.ok) return null

        const payment: Payment = {
          ...input,
          id: uid('pay'),
          createdAt: new Date().toISOString(),
        }
        set((state) => ({ payments: [payment, ...state.payments] }))
        syncInvoiceAfterPaymentChange(input.invoiceId)
        return payment
      },

      updatePayment: (id, patch) => {
        const existing = get().payments.find((p) => p.id === id)
        if (!existing) return false
        const merged = { ...existing, ...patch }
        const validation = get().validatePayment(
          merged.invoiceId,
          merged.amount,
          id,
        )
        if (!validation.ok) return false

        set((state) => ({
          payments: state.payments.map((p) => (p.id === id ? { ...merged, id } : p)),
        }))
        // Status may change for both the old and the new invoice.
        syncInvoiceAfterPaymentChange(existing.invoiceId)
        if (patch.invoiceId && patch.invoiceId !== existing.invoiceId) {
          syncInvoiceAfterPaymentChange(patch.invoiceId)
        }
        return true
      },

      deletePayment: (id) => {
        const existing = get().payments.find((p) => p.id === id)
        set((state) => ({ payments: state.payments.filter((p) => p.id !== id) }))
        if (existing) syncInvoiceAfterPaymentChange(existing.invoiceId)
      },

      removePaymentsForInvoice: (invoiceId) =>
        set((state) => ({
          payments: state.payments.filter((p) => p.invoiceId !== invoiceId),
        })),
    }),
    {
      name: STORAGE_KEYS.payments,
      storage: createJSONStorage(() => createZustandStorage()),
    },
  ),
)
