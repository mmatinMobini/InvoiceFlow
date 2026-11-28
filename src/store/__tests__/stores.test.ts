import { beforeEach, describe, expect, it } from 'vitest'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { useSettingsStore } from '@/store/settingsStore'
import { deleteInvoiceCascade, deleteClientGuarded } from '@/store/coordination'
import { STORAGE_KEYS } from '@/lib/constants'
import type { InvoiceItem } from '@/types'

const item = (overrides: Partial<InvoiceItem> = {}): InvoiceItem => ({
  id: 'it1',
  description: 'Consulting',
  quantity: 10,
  unitPrice: 100,
  discountType: 'percentage',
  discountValue: 0,
  ...overrides,
})

function resetStores() {
  useClientStore.setState({ clients: [] })
  useInvoiceStore.setState({ invoices: [] })
  usePaymentStore.setState({ payments: [] })
  useSettingsStore.setState({
    settings: {
      ...useSettingsStore.getState().settings,
      invoiceNumberPrefix: 'INV-',
      nextInvoiceNumber: 1001,
    },
  })
}

/** Creates a client + a $1,000 sent invoice and returns the invoice. */
function addSentInvoice(total = 1000) {
  const client = useClientStore.getState().addClient({ name: 'Ada', email: 'ada@example.com' })
  return useInvoiceStore.getState().addInvoice({
    clientId: client.id,
    issueDate: '2026-06-01',
    dueDate: '2026-06-30',
    currency: 'USD',
    status: 'sent',
    items: [item({ quantity: total / 100, unitPrice: 100 })],
    discount: null,
    tax: null,
  })
}

const recordPayment = (invoiceId: string, amount: number, date = '2026-06-05') =>
  usePaymentStore.getState().addPayment({ invoiceId, amount, date, method: 'bank_transfer' })

const statusOf = (invoiceId: string) =>
  useInvoiceStore.getState().getInvoice(invoiceId)!.status

beforeEach(() => {
  window.localStorage.clear()
  resetStores()
})

describe('invoice store', () => {
  it('assigns sequential numbers from the settings counter', () => {
    const a = addSentInvoice()
    const b = addSentInvoice()
    expect(a.number).toBe('INV-1001')
    expect(b.number).toBe('INV-1002')
    expect(useSettingsStore.getState().settings.nextInvoiceNumber).toBe(1003)
  })

  it('persists invoices to local storage under the namespaced key', () => {
    addSentInvoice()
    const raw = window.localStorage.getItem(`invoiceflow:${STORAGE_KEYS.invoices}`)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!) as { state: { invoices: { number: string }[] } }
    expect(parsed.state.invoices).toHaveLength(1)
    expect(parsed.state.invoices[0].number).toBe('INV-1001')
  })

  it('edits an invoice and never moves updatedAt backwards', () => {
    const invoice = addSentInvoice()
    const before = useInvoiceStore.getState().getInvoice(invoice.id)!.updatedAt
    useInvoiceStore.getState().updateInvoice(invoice.id, { notes: 'Updated note' })
    const after = useInvoiceStore.getState().getInvoice(invoice.id)!
    expect(after.notes).toBe('Updated note')
    expect(after.updatedAt >= before).toBe(true)
  })

  it('duplicates as a draft with a new number and fresh item ids', () => {
    const invoice = addSentInvoice()
    const copy = useInvoiceStore.getState().duplicateInvoice(invoice.id)
    expect(copy).not.toBeNull()
    expect(copy!.number).toBe('INV-1002')
    expect(copy!.status).toBe('draft')
    expect(copy!.items[0].id).not.toBe(invoice.items[0].id)
    expect(useInvoiceStore.getState().invoices).toHaveLength(2)
  })

  it('only marks drafts as sent', () => {
    const invoice = addSentInvoice()
    useInvoiceStore.getState().markAsSent(invoice.id)
    expect(statusOf(invoice.id)).toBe('sent')

    const draft = useInvoiceStore.getState().duplicateInvoice(invoice.id)!
    useInvoiceStore.getState().markAsSent(draft.id)
    expect(statusOf(draft.id)).toBe('sent')
  })
})

describe('payment store', () => {
  it('records a partial payment and keeps the invoice partially outstanding', () => {
    const invoice = addSentInvoice()
    const payment = recordPayment(invoice.id, 400)
    expect(payment).not.toBeNull()
    expect(usePaymentStore.getState().payments).toHaveLength(1)
    // Remaining balance after the partial payment.
    expect(usePaymentStore.getState().validatePayment(invoice.id, 1).maxAmount).toBe(600)
    // Not settled yet, so the stored status is still `sent` (shown as Partially Paid).
    expect(statusOf(invoice.id)).toBe('sent')
  })

  it('rejects payments that exceed the outstanding balance', () => {
    const invoice = addSentInvoice()
    const validation = usePaymentStore.getState().validatePayment(invoice.id, 1000.01)
    expect(validation.ok).toBe(false)
    expect(validation.error).toMatch(/exceeds/i)
    expect(recordPayment(invoice.id, 1000.01)).toBeNull()
    expect(usePaymentStore.getState().payments).toHaveLength(0)
  })

  it('caps the next payment at what is left after earlier partial payments', () => {
    const invoice = addSentInvoice()
    recordPayment(invoice.id, 600)
    const validation = usePaymentStore.getState().validatePayment(invoice.id, 600.01)
    expect(validation.ok).toBe(false)
    expect(validation.maxAmount).toBe(400)
  })

  it('rejects zero and negative payments', () => {
    const invoice = addSentInvoice()
    expect(usePaymentStore.getState().validatePayment(invoice.id, 0).ok).toBe(false)
    expect(usePaymentStore.getState().validatePayment(invoice.id, -50).ok).toBe(false)
  })

  it('flips the invoice to paid once settled, and back to sent after a payment is deleted', () => {
    const invoice = addSentInvoice()
    recordPayment(invoice.id, 600)
    expect(statusOf(invoice.id)).toBe('sent')
    recordPayment(invoice.id, 400, '2026-06-10')
    expect(statusOf(invoice.id)).toBe('paid')

    // Delete the second payment → balance reopens.
    const lastPayment = usePaymentStore.getState().payments.find((p) => p.amount === 400)!
    usePaymentStore.getState().deletePayment(lastPayment.id)
    expect(statusOf(invoice.id)).toBe('sent')
  })

  it('edits a payment amount and re-syncs the invoice status', () => {
    const invoice = addSentInvoice()
    const payment = recordPayment(invoice.id, 400)!
    const ok = usePaymentStore.getState().updatePayment(payment.id, { amount: 1000 })
    expect(ok).toBe(true)
    expect(statusOf(invoice.id)).toBe('paid')
  })

  it('refuses an edit that would overpay the invoice', () => {
    const invoice = addSentInvoice()
    const payment = recordPayment(invoice.id, 400)!
    const ok = usePaymentStore.getState().updatePayment(payment.id, { amount: 1500 })
    expect(ok).toBe(false)
    expect(usePaymentStore.getState().payments[0].amount).toBe(400)
  })
})

describe('coordination (cross-store operations)', () => {
  it('deleting an invoice removes its payments too', () => {
    const invoice = addSentInvoice()
    recordPayment(invoice.id, 250)
    deleteInvoiceCascade(invoice.id)
    expect(useInvoiceStore.getState().invoices).toHaveLength(0)
    expect(usePaymentStore.getState().payments).toHaveLength(0)
  })

  it('refuses to delete a client that still has invoices', () => {
    addSentInvoice()
    const client = useClientStore.getState().clients[0]
    const result = deleteClientGuarded(client.id)
    expect(result.ok).toBe(false)
    expect(result.reason).toMatch(/invoices attached/i)
    expect(useClientStore.getState().clients).toHaveLength(1)
  })

  it('deletes a client that has no invoices', () => {
    const client = useClientStore.getState().addClient({ name: 'Solo', email: 'solo@example.com' })
    const result = deleteClientGuarded(client.id)
    expect(result.ok).toBe(true)
    expect(useClientStore.getState().clients).toHaveLength(0)
  })
})
