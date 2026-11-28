import type {
  DisplayInvoiceStatus,
  Invoice,
  InvoiceTotals,
} from '@/types'
import { daysBetween, todayISO } from '@/lib/utils'

/**
 * Derive the display status of an invoice from its stored status,
 * its payments and the current date. Derived statuses (`partially_paid`,
 * `overdue`) are never persisted, so they can never go stale.
 *
 * Rules:
 *  - draft / cancelled  → shown as-is
 *  - fully paid         → `paid`
 *  - partly paid        → `partially_paid` (→ `overdue` when past due)
 *  - unpaid + past due  → `overdue`
 *  - otherwise          → `sent`
 */
export function getDisplayStatus(
  invoice: Pick<Invoice, 'status' | 'dueDate'>,
  totals: Pick<InvoiceTotals, 'total' | 'paidAmount' | 'balanceDue'>,
): DisplayInvoiceStatus {
  const { status } = invoice
  const { total, paidAmount, balanceDue } = totals

  if (status === 'draft' || status === 'cancelled') return status

  if (total > 0 && balanceDue <= 0 && paidAmount > 0) return 'paid'

  if (paidAmount > 0) {
    if (isPastDue(invoice.dueDate)) return 'overdue'
    return 'partially_paid'
  }

  if (status === 'paid') {
    // Paid marker exists but payments no longer cover the total
    // (e.g. a payment was deleted) → fall back to sent/overdue.
    return isPastDue(invoice.dueDate) ? 'overdue' : 'sent'
  }

  if (isPastDue(invoice.dueDate)) return 'overdue'
  return 'sent'
}

function isPastDue(dueDate: string): boolean {
  return daysBetween(dueDate, todayISO()) > 0
}

/** Days until due (negative = overdue by N days). */
export function daysUntilDue(dueDate: string): number {
  return daysBetween(todayISO(), dueDate)
}
