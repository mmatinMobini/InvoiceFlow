import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import type { ID } from '@/types'

/**
 * Cross-store operations that must stay atomic from the UI's point of
 * view. Stores never import each other in a cycle — orchestration
 * lives here.
 */

/** Delete an invoice together with its payment history. */
export function deleteInvoiceCascade(invoiceId: ID): void {
  usePaymentStore.getState().removePaymentsForInvoice(invoiceId)
  useInvoiceStore.getState().deleteInvoice(invoiceId)
}

/** A client with invoices cannot be deleted — used to guard the UI. */
export function clientHasInvoices(clientId: ID): boolean {
  return useInvoiceStore
    .getState()
    .invoices.some((inv) => inv.clientId === clientId)
}

/** True when the client can be safely deleted. */
export function deleteClientGuarded(clientId: ID): { ok: boolean; reason?: string } {
  if (clientHasInvoices(clientId)) {
    return {
      ok: false,
      reason: 'This client has invoices attached. Delete or reassign their invoices first.',
    }
  }
  useClientStore.getState().deleteClient(clientId)
  return { ok: true }
}
