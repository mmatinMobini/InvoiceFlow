import { useMemo } from 'react'
import { useInvoiceRows } from '@/hooks/useInvoiceRows'
import type { ClientStats } from '@/features/clients/client-stats-types'

export type { ClientStats }

/** Per-client aggregates (invoice count, billed, paid, outstanding). */
export function useClientStats(): Map<string, ClientStats> {
  const rows = useInvoiceRows()
  return useMemo(() => {
    const stats = new Map<string, ClientStats>()
    for (const row of rows) {
      const entry =
        stats.get(row.invoice.clientId) ??
        ({
          invoiceCount: 0,
          billed: 0,
          paid: 0,
          outstanding: 0,
          currency: row.invoice.currency,
        } satisfies ClientStats)
      entry.invoiceCount += 1
      entry.billed += row.totals.total
      entry.paid += row.totals.paidAmount
      entry.outstanding += row.totals.balanceDue
      stats.set(row.invoice.clientId, entry)
    }
    return stats
  }, [rows])
}
