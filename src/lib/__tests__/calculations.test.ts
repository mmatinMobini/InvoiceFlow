import { describe, expect, it, vi } from 'vitest'
import { computeInvoiceTotals, computeLineTotals } from '@/lib/calculations'
import { getDisplayStatus } from '@/lib/status'
import type { Discount, InvoiceItem, Payment } from '@/types'

/* Fixed system clock (2026-06-15) so overdue/paid derivation is deterministic. */
vi.mock('@/lib/utils', async () => {
  const actual = await vi.importActual<typeof import('@/lib/utils')>('@/lib/utils')
  return { ...actual, todayISO: () => '2026-06-15' }
})

const item = (overrides: Partial<InvoiceItem>): InvoiceItem => ({
  id: 'it1',
  description: 'Item',
  quantity: 1,
  unitPrice: 100,
  discountType: 'percentage',
  discountValue: 0,
  ...overrides,
})

const discount = (type: Discount['type'], value: number): Discount => ({ type, value })

describe('computeLineTotals', () => {
  it('multiplies quantity by unit price', () => {
    expect(computeLineTotals(item({ quantity: 3, unitPrice: 49.99 })).lineNet).toBe(149.97)
  })

  it('applies a percentage discount on the line subtotal', () => {
    const line = computeLineTotals(item({ quantity: 2, unitPrice: 100, discountValue: 10 }))
    expect(line.lineSubtotal).toBe(200)
    expect(line.discountAmount).toBe(20)
    expect(line.lineNet).toBe(180)
  })

  it('applies a fixed-amount discount', () => {
    const line = computeLineTotals(
      item({ quantity: 2, unitPrice: 100, discountType: 'fixed', discountValue: 30 }),
    )
    expect(line.discountAmount).toBe(30)
    expect(line.lineNet).toBe(170)
  })

  it('caps a fixed discount at the line subtotal so lines never go negative', () => {
    const line = computeLineTotals(
      item({ quantity: 1, unitPrice: 40, discountType: 'fixed', discountValue: 500 }),
    )
    expect(line.discountAmount).toBe(40)
    expect(line.lineNet).toBe(0)
  })

  it('clamps percentage discounts above 100 to 100%', () => {
    const line = computeLineTotals(item({ quantity: 1, unitPrice: 80, discountValue: 250 }))
    expect(line.discountAmount).toBe(80)
    expect(line.lineNet).toBe(0)
  })

  it('treats negative or invalid quantities and prices as zero', () => {
    expect(computeLineTotals(item({ quantity: -5, unitPrice: 100 })).lineNet).toBe(0)
    expect(computeLineTotals(item({ quantity: 2, unitPrice: -10 })).lineNet).toBe(0)
    expect(computeLineTotals(item({ quantity: Number.NaN, unitPrice: 100 })).lineNet).toBe(0)
  })

  it('rounds to cents without floating point drift', () => {
    // 3 × 19.99 = 59.97000000000001 in raw float math
    expect(computeLineTotals(item({ quantity: 3, unitPrice: 19.99 })).lineNet).toBe(59.97)
    // 0.1 × 0.2 = 0.020000000000000004 in raw float math
    expect(computeLineTotals(item({ quantity: 0.1, unitPrice: 0.2 })).lineSubtotal).toBe(0.02)
  })
})

describe('computeInvoiceTotals', () => {
  const payments = (amounts: number[]): Payment[] =>
    amounts.map((amount, i) => ({
      id: `p${i}`,
      invoiceId: 'inv1',
      amount,
      date: '2026-06-01',
      method: 'bank_transfer',
      createdAt: '2026-06-01T00:00:00.000Z',
    }))

  it('sums line nets into the subtotal', () => {
    const totals = computeInvoiceTotals({
      items: [item({ id: 'a', quantity: 2, unitPrice: 100 }), item({ id: 'b', quantity: 1, unitPrice: 50 })],
      discount: null,
      tax: null,
    })
    expect(totals.subtotal).toBe(250)
    expect(totals.itemDiscounts).toBe(0)
    expect(totals.taxableAmount).toBe(250)
    expect(totals.taxAmount).toBe(0)
    expect(totals.total).toBe(250)
    expect(totals.balanceDue).toBe(250)
  })

  it('follows the documented order: items → item discounts → invoice discount → tax → payments', () => {
    const totals = computeInvoiceTotals(
      {
        items: [item({ quantity: 10, unitPrice: 100, discountValue: 10 })], // 1000 → 900
        discount: discount('percentage', 10), // 900 → 810 taxable
        tax: discount('percentage', 10), // 81 tax
      },
      payments([200]),
    )
    expect(totals.subtotal).toBe(900)
    expect(totals.itemDiscounts).toBe(100)
    expect(totals.invoiceDiscount).toBe(90)
    expect(totals.taxableAmount).toBe(810)
    expect(totals.taxAmount).toBe(81)
    expect(totals.total).toBe(891)
    expect(totals.paidAmount).toBe(200)
    expect(totals.balanceDue).toBe(691)
  })

  it('taxes the discounted amount, not the pre-discount subtotal', () => {
    const totals = computeInvoiceTotals({
      items: [item({ quantity: 1, unitPrice: 100 })],
      discount: discount('fixed', 20),
      tax: discount('percentage', 20),
    })
    expect(totals.taxableAmount).toBe(80)
    expect(totals.taxAmount).toBe(16)
    expect(totals.total).toBe(96)
  })

  it('supports a fixed tax amount', () => {
    const totals = computeInvoiceTotals({
      items: [item({ quantity: 2, unitPrice: 25 })],
      discount: null,
      tax: discount('fixed', 7.5),
    })
    expect(totals.taxAmount).toBe(7.5)
    expect(totals.total).toBe(57.5)
  })

  it('caps a fixed invoice discount at the subtotal', () => {
    const totals = computeInvoiceTotals({
      items: [item({ quantity: 1, unitPrice: 60 })],
      discount: discount('fixed', 999),
      tax: null,
    })
    expect(totals.invoiceDiscount).toBe(60)
    expect(totals.taxableAmount).toBe(0)
    expect(totals.total).toBe(0)
  })

  it('clamps the balance due at zero and never reports negative', () => {
    const totals = computeInvoiceTotals(
      { items: [item({ quantity: 1, unitPrice: 50 })], discount: null, tax: null },
      payments([50, 25]),
    )
    expect(totals.paidAmount).toBe(75)
    expect(totals.balanceDue).toBe(0)
  })

  it('handles an invoice with no items', () => {
    const totals = computeInvoiceTotals({ items: [], discount: null, tax: null })
    expect(totals.total).toBe(0)
    expect(totals.balanceDue).toBe(0)
  })

  it('is deterministic for the same inputs (UI, preview and PDF agree)', () => {
    const invoice = {
      items: [
        item({ id: 'x', quantity: 7, unitPrice: 33.33, discountType: 'fixed', discountValue: 5 }),
        item({ id: 'y', quantity: 2.5, unitPrice: 120, discountValue: 15 }),
      ],
      discount: discount('percentage', 5),
      tax: discount('percentage', 8.75),
    }
    const first = computeInvoiceTotals(invoice)
    const second = computeInvoiceTotals(invoice)
    expect(first).toEqual(second)
    // Hand-computed, by documented order:
    //   x: 7 × 33.33 = 233.31, − 5 fixed  = 228.31
    //   y: 2.5 × 120  = 300.00, − 15%      = 255.00
    //   subtotal 483.31 → − 5% (24.17) → taxable 459.14 → + 8.75% tax (40.17)
    expect(first.subtotal).toBe(483.31)
    expect(first.invoiceDiscount).toBe(24.17)
    expect(first.taxableAmount).toBe(459.14)
    expect(first.taxAmount).toBe(40.17)
    expect(first.total).toBe(499.31)
  })
})

describe('getDisplayStatus', () => {
  const base = { status: 'sent' as const, dueDate: '2026-06-30' }

  it('keeps draft and cancelled regardless of payments or dates', () => {
    expect(getDisplayStatus({ ...base, status: 'draft' }, { total: 100, paidAmount: 0, balanceDue: 100 })).toBe('draft')
    expect(getDisplayStatus({ ...base, status: 'cancelled' }, { total: 100, paidAmount: 0, balanceDue: 100 })).toBe('cancelled')
  })

  it('reports paid when the balance is settled', () => {
    expect(getDisplayStatus(base, { total: 100, paidAmount: 100, balanceDue: 0 })).toBe('paid')
  })

  it('reports partially paid when some money is outstanding before the due date', () => {
    expect(getDisplayStatus(base, { total: 100, paidAmount: 40, balanceDue: 60 })).toBe('partially_paid')
  })

  it('reports overdue when past the due date with nothing paid', () => {
    expect(getDisplayStatus({ ...base, dueDate: '2026-06-10' }, { total: 100, paidAmount: 0, balanceDue: 100 })).toBe('overdue')
  })

  it('reports overdue when a partially paid invoice passes its due date', () => {
    expect(getDisplayStatus({ ...base, dueDate: '2026-06-10' }, { total: 100, paidAmount: 40, balanceDue: 60 })).toBe('overdue')
  })

  it('falls back to sent when a paid invoice loses its payments', () => {
    expect(getDisplayStatus({ ...base, status: 'paid' }, { total: 100, paidAmount: 0, balanceDue: 100 })).toBe('sent')
  })
})
