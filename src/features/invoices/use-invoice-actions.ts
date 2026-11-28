import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { deleteInvoiceCascade } from '@/store/coordination'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { useSettingsStore } from '@/store/settingsStore'
import { downloadInvoicePdf } from '@/services/pdf/invoicePdf'
import type { InvoiceRow } from '@/hooks/useInvoiceRows'
import type { ID } from '@/types'

/**
 * Shared invoice mutations + PDF export used by the list, detail and
 * table actions. Keeps behaviour identical wherever invoices are used.
 */
export function useInvoiceActions() {
  const navigate = useNavigate()

  const duplicate = (id: ID) => {
    const copy = useInvoiceStore.getState().duplicateInvoice(id)
    if (!copy) {
      toast.error('Could not duplicate this invoice.')
      return
    }
    toast.success(`Duplicated as ${copy.number}`, {
      description: 'The copy was saved as a draft with today’s issue date.',
    })
    navigate(`/invoices/${copy.id}/edit`)
  }

  const remove = (id: ID, number?: string) => {
    deleteInvoiceCascade(id)
    toast.success(`Invoice ${number ?? ''} deleted`, {
      description: 'Linked payments were removed as well.',
    })
  }

  const markSent = (id: ID, number?: string) => {
    useInvoiceStore.getState().markAsSent(id)
    toast.success(`Invoice ${number ?? ''} marked as sent`)
  }

  const downloadPdf = (row: InvoiceRow) => {
    const settings = useSettingsStore.getState().settings
    const client = row.client
    if (!client) {
      toast.error('The client for this invoice no longer exists.')
      return
    }
    try {
      downloadInvoicePdf({
        invoice: row.invoice,
        client,
        payments: usePaymentStore
          .getState()
          .payments.filter((p) => p.invoiceId === row.invoice.id),
        settings,
      })
      toast.success(`PDF for ${row.invoice.number} downloaded`)
    } catch {
      toast.error('PDF generation failed. Please try again.')
    }
  }

  return { duplicate, remove, markSent, downloadPdf }
}
