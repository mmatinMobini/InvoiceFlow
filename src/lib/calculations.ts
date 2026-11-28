import type {
  Discount,
  Invoice,
  InvoiceItem,
  InvoiceTotals,
  LineTotals,
  Payment,
} from '@/types'
import { clamp, round2 } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/*  InvoiceFlow calculation engine                                     */
/* ------------------------------------------------------------------ */
/*
 *  CALCULATION ORDER (single source of truth for UI, preview and PDF):
 *
 *  1. Line subtotal      = quantity × unit price
 *  2. Item discount      = percentage of line subtotal (0–100)
 *                         or fixed amount, capped at the line subtotal
 *  3. Line net           = line subtotal − item discount
 *  4. Invoice subtotal   = Σ line nets
 *  5. Invoice discount   = percentage of invoice subtotal (0–100)
 *                         or fixed amount, capped at the subtotal
 *  6. Taxable amount     = invoice subtotal − invoice discount
 *  7. Tax amount         = percentage of taxable amount
 *                         or fixed amount (never negative)
 *  8. Grand total        = taxable amount + tax amount
 *  9. Paid amount        = Σ payment amounts (validated at input time)
 * 10. Balance due        = max(0, grand total − paid amount)
 *
 *  Every intermediate value is rounded to 2 decimals so the numbers
 *  shown in the UI, the invoice preview and the generated PDF always
 *  match exactly.
 * ------------------------------------------------------------------ */

function discountAmountFor(base: number, discount: Discount | null): number {
  if (!discount || discount.value <= 0 || base <= 0) return 0
  if (discount.type === 'percentage') {
    const pct = clamp(discount.value, 0, 100)
    return round2((base * pct) / 100)
  }
  return round2(clamp(discount.value, 0, base))
}

/** Step 1–3: totals for a single invoice line. */
export function computeLineTotals(item: InvoiceItem): LineTotals {
  const quantity = Math.max(0, item.quantity || 0)
  const unitPrice = Math.max(0, item.unitPrice || 0)

  const lineSubtotal = round2(quantity * unitPrice)
  const discountAmount = discountAmountFor(lineSubtotal, {
    type: item.discountType,
    value: item.discountValue,
  })
  const lineNet = round2(lineSubtotal - discountAmount)

  return { itemId: item.id, lineSubtotal, discountAmount, lineNet }
}

/** Step 4–10: totals for a whole invoice given its payments. */
export function computeInvoiceTotals(
  invoice: Pick<Invoice, 'items' | 'discount' | 'tax'>,
  payments: Pick<Payment, 'amount'>[] = [],
): InvoiceTotals {
  const lines = invoice.items.map(computeLineTotals)

  // 4. Invoice subtotal
  const subtotal = round2(lines.reduce((sum, l) => sum + l.lineNet, 0))

  // 5–6. Invoice-level discount and taxable amount
  const invoiceDiscount = discountAmountFor(subtotal, invoice.discount)
  const taxableAmount = round2(subtotal - invoiceDiscount)

  // 7. Tax
  let taxAmount = 0
  if (invoice.tax && invoice.tax.value > 0) {
    if (invoice.tax.type === 'percentage') {
      const pct = Math.max(0, invoice.tax.value)
      taxAmount = round2((taxableAmount * pct) / 100)
    } else {
      taxAmount = round2(Math.max(0, invoice.tax.value))
    }
  }

  // 8. Grand total
  const total = round2(taxableAmount + taxAmount)

  // 9. Paid amount
  const paidAmount = round2(
    payments.reduce((sum, p) => sum + Math.max(0, p.amount || 0), 0),
  )

  // 10. Balance due
  const balanceDue = Math.max(0, round2(total - paidAmount))

  return {
    subtotal,
    itemDiscounts: round2(lines.reduce((sum, l) => sum + l.discountAmount, 0)),
    invoiceDiscount,
    taxableAmount,
    taxAmount,
    total,
    paidAmount,
    balanceDue,
  }
}

/** Convenience: line net for an item (used by form row summaries). */
export function lineNet(item: InvoiceItem): number {
  return computeLineTotals(item).lineNet
}
