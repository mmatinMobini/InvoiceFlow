import { useMemo } from 'react'
import { getDisplayStatus } from '@/lib/status'
import { invoiceTotals } from '@/store/invoiceStore'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import type { Client, DisplayInvoiceStatus, Invoice, InvoiceTotals, Payment } from '@/types'

export interface InvoiceRow {
  invoice: Invoice
  client: Client | undefined
  totals: InvoiceTotals
  displayStatus: DisplayInvoiceStatus
}

/**
 * Invoices enriched with client, totals and derived status — the shape
 * every list/detail view consumes. Memoized on store contents.
 */
export function useInvoiceRows(): InvoiceRow[] {
  const invoices = useInvoiceStore((s) => s.invoices)
  const payments = usePaymentStore((s) => s.payments)
  const clients = useClientStore((s) => s.clients)

  return useMemo(() => {
    const clientMap = new Map(clients.map((c) => [c.id, c]))
    return invoices.map((invoice) => {
      const totals = invoiceTotals(invoice, payments)
      const displayStatus = getDisplayStatus(invoice, totals)
      return {
        invoice,
        client: clientMap.get(invoice.clientId),
        totals,
        displayStatus,
      }
    })
  }, [invoices, payments, clients])
}

export function findPaymentsForInvoice(payments: Payment[], invoiceId: string): Payment[] {
  return payments
    .filter((p) => p.invoiceId === invoiceId)
    .sort((a, b) => b.date.localeCompare(a.date))
}
