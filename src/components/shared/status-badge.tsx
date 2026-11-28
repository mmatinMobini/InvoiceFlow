import { INVOICE_STATUS_META } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { DisplayInvoiceStatus } from '@/types'

/** Colored status pill with a status dot — used across tables and details. */
export function StatusBadge({
  status,
  className,
}: {
  status: DisplayInvoiceStatus
  className?: string
}) {
  const meta = INVOICE_STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        meta.badgeClass,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  )
}
