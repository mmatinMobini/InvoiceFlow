import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarRange,
  Copy,
  Download,
  Eye,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DatePicker } from '@/components/ui/date-picker'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { PageTransition } from '@/components/shared/page-transition'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Pagination } from '@/components/shared/pagination'
import { PaymentDialog } from '@/features/payments/payment-dialog'
import { useInvoiceActions } from '@/features/invoices/use-invoice-actions'
import { useInvoiceRows } from '@/hooks/useInvoiceRows'
import { usePagination } from '@/hooks/usePagination'
import { useDebounce } from '@/hooks/useDebounce'
import { INVOICE_STATUS_FILTERS, INVOICE_STATUS_META } from '@/lib/constants'
import { formatCurrency, formatDate } from '@/lib/utils'
import { cn } from '@/lib/utils'
import type { DateRange, DisplayInvoiceStatus, SortState } from '@/types'

type SortKey = 'number' | 'client' | 'issueDate' | 'dueDate' | 'total' | 'status'

const STATUS_ORDER: DisplayInvoiceStatus[] = [
  'draft',
  'sent',
  'partially_paid',
  'overdue',
  'paid',
  'cancelled',
]

export default function InvoicesPage() {
  const navigate = useNavigate()
  const rows = useInvoiceRows()
  const actions = useInvoiceActions()

  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query)
  const [status, setStatus] = useState<'all' | DisplayInvoiceStatus>('all')
  const [range, setRange] = useState<DateRange>({})
  const [rangeOpen, setRangeOpen] = useState(false)
  const [sort, setSort] = useState<SortState<SortKey>>({ key: 'issueDate', direction: 'desc' })
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; number: string } | null>(null)

  /* --------------------------- filtering --------------------------- */

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    return rows.filter((row) => {
      if (status !== 'all' && row.displayStatus !== status) return false
      const client = row.client?.company ?? row.client?.name ?? ''
      if (
        q &&
        !row.invoice.number.toLowerCase().includes(q) &&
        !client.toLowerCase().includes(q)
      ) {
        return false
      }
      if (range.from && row.invoice.issueDate < range.from) return false
      if (range.to && row.invoice.issueDate > range.to) return false
      return true
    })
  }, [rows, status, debouncedQuery, range])

  const sorted = useMemo(() => {
    const dir = sort.direction === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      switch (sort.key) {
        case 'number':
          return a.invoice.number.localeCompare(b.invoice.number, undefined, { numeric: true }) * dir
        case 'client':
          return (
            (a.client?.company ?? a.client?.name ?? '').localeCompare(
              b.client?.company ?? b.client?.name ?? '',
            ) * dir
          )
        case 'issueDate':
          return a.invoice.issueDate.localeCompare(b.invoice.issueDate) * dir
        case 'dueDate':
          return a.invoice.dueDate.localeCompare(b.invoice.dueDate) * dir
        case 'total':
          return (a.totals.total - b.totals.total) * dir
        case 'status':
          return (
            (STATUS_ORDER.indexOf(a.displayStatus) - STATUS_ORDER.indexOf(b.displayStatus)) * dir
          )
        default:
          return 0
      }
    })
  }, [filtered, sort])

  const statusCounts = useMemo(() => {
    const counts = new Map<DisplayInvoiceStatus, number>()
    for (const row of rows) counts.set(row.displayStatus, (counts.get(row.displayStatus) ?? 0) + 1)
    return counts
  }, [rows])

  const pagination = usePagination({ totalItems: sorted.length, initialPageSize: 10 })

  // Reset to the first page whenever the filters change.
  useEffect(() => {
    pagination.resetToFirstPage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, status, range])

  const pageRows = sorted.slice(pagination.range.start, pagination.range.end)
  const hasFilters = debouncedQuery !== '' || status !== 'all' || range.from || range.to

  const toggleSort = (key: SortKey) => {
    setSort((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )
  }

  const totalValue = sorted.reduce((sum, r) => sum + r.totals.total, 0)

  return (
    <PageTransition>
      <div className="space-y-5">
        <PageHeader
          title="Invoices"
          description="Create, track and manage every invoice in one place."
          actions={
            <Button onClick={() => navigate('/invoices/new')}>
              <Plus className="h-4 w-4" />
              New Invoice
            </Button>
          }
        />

        {/* Filter bar */}
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search by number or client…"
            ariaLabel="Search invoices"
          />
          <div className="flex items-center gap-2.5">
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as 'all' | DisplayInvoiceStatus)}
            >
              <SelectTrigger className="w-full md:w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses ({rows.length})</SelectItem>
                {INVOICE_STATUS_FILTERS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {INVOICE_STATUS_META[s].label} ({statusCounts.get(s) ?? 0})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover open={rangeOpen} onOpenChange={setRangeOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="shrink-0">
                  <CalendarRange className="h-4 w-4 text-muted-foreground" />
                  <span className="hidden sm:inline">
                    {range.from || range.to
                      ? `${range.from ? formatDate(range.from, 'd MMM') : '…'} – ${range.to ? formatDate(range.to, 'd MMM') : '…'}`
                      : 'Dates'}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 space-y-3" align="end">
                <p className="text-sm font-medium">Filter by issue date</p>
                <div className="space-y-2">
                  <DatePicker
                    value={range.from}
                    onChange={(v) => setRange((r) => ({ ...r, from: v || undefined }))}
                    placeholder="From date"
                  />
                  <DatePicker
                    value={range.to}
                    onChange={(v) => setRange((r) => ({ ...r, to: v || undefined }))}
                    placeholder="To date"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setRange({})}
                  disabled={!range.from && !range.to}
                >
                  <X className="h-3.5 w-3.5" />
                  Clear range
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Table */}
        <Card className="overflow-hidden">
          {rows.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No invoices yet"
              description="Create your first invoice to start tracking revenue, due dates and payments."
              action={
                <Button onClick={() => navigate('/invoices/new')}>
                  <Plus className="h-4 w-4" />
                  Create invoice
                </Button>
              }
            />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={FileText}
              illustration={false}
              title="No matching invoices"
              description="Try adjusting your search, status or date filters."
              action={
                hasFilters ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQuery('')
                      setStatus('all')
                      setRange({})
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortHead label="Invoice" active={sort} ownKey="number" onSort={toggleSort} />
                      <SortHead label="Client" active={sort} ownKey="client" onSort={toggleSort} />
                      <SortHead label="Issue Date" active={sort} ownKey="issueDate" onSort={toggleSort} />
                      <SortHead label="Due Date" active={sort} ownKey="dueDate" onSort={toggleSort} />
                      <SortHead label="Total" active={sort} ownKey="total" onSort={toggleSort} className="text-right" />
                      <SortHead label="Status" active={sort} ownKey="status" onSort={toggleSort} />
                      <TableHead className="w-12 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((row) => (
                      <TableRow
                        key={row.invoice.id}
                        className="cursor-pointer"
                        onClick={() => navigate(`/invoices/${row.invoice.id}`)}
                      >
                        <TableCell className="font-medium">{row.invoice.number}</TableCell>
                        <TableCell>
                          <span className="block max-w-[220px] truncate">
                            {row.client?.company ?? row.client?.name ?? 'Unknown client'}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {formatDate(row.invoice.issueDate)}
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {formatDate(row.invoice.dueDate)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatCurrency(row.totals.total, row.invoice.currency)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={row.displayStatus} />
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <RowActions
                            row={row}
                            actions={actions}
                            onPay={() => setPaymentInvoiceId(row.invoice.id)}
                            onDelete={() =>
                              setPendingDelete({ id: row.invoice.id, number: row.invoice.number })
                            }
                            onEdit={() => navigate(`/invoices/${row.invoice.id}/edit`)}
                            onView={() => navigate(`/invoices/${row.invoice.id}`)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y md:hidden">
                {pageRows.map((row) => (
                  <li key={row.invoice.id}>
                    <button
                      className="flex w-full flex-col gap-2 px-4 py-3.5 text-left transition-colors hover:bg-muted/40"
                      onClick={() => navigate(`/invoices/${row.invoice.id}`)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{row.invoice.number}</span>
                        <StatusBadge status={row.displayStatus} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm text-muted-foreground">
                          {row.client?.company ?? row.client?.name ?? 'Unknown client'}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(row.totals.total, row.invoice.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span data-numeric>Due {formatDate(row.invoice.dueDate)}</span>
                        <RowActions
                          row={row}
                          actions={actions}
                          onPay={() => setPaymentInvoiceId(row.invoice.id)}
                          onDelete={() =>
                            setPendingDelete({ id: row.invoice.id, number: row.invoice.number })
                          }
                          onEdit={() => navigate(`/invoices/${row.invoice.id}/edit`)}
                          onView={() => navigate(`/invoices/${row.invoice.id}`)}
                        />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              <Pagination
                page={pagination.page}
                pageCount={pagination.pageCount}
                pageSize={pagination.pageSize}
                totalItems={sorted.length}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                itemName="invoices"
              />
            </>
          )}
        </Card>

        {sorted.length > 0 && (
          <p className="text-center text-xs text-muted-foreground" data-numeric>
            {sorted.length} invoice{sorted.length === 1 ? '' : 's'} matching · total value{' '}
            {formatCurrency(totalValue, 'USD')}
          </p>
        )}
      </div>

      {/* Record payment (from list actions) */}
      <PaymentDialog
        open={paymentInvoiceId !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentInvoiceId(null)
        }}
        invoiceId={paymentInvoiceId ?? undefined}
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={`Delete invoice ${pendingDelete?.number ?? ''}?`}
        description="This permanently removes the invoice and its payment history. This action cannot be undone."
        confirmLabel="Delete invoice"
        onConfirm={() => {
          if (pendingDelete) {
            actions.remove(pendingDelete.id, pendingDelete.number)
            setPendingDelete(null)
          }
        }}
      />
    </PageTransition>
  )
}

/* --------------------------- sort head ---------------------------- */

function SortHead({
  label,
  active,
  ownKey,
  onSort,
  className,
}: {
  label: string
  active: SortState<SortKey>
  ownKey: SortKey
  onSort: (key: SortKey) => void
  className?: string
}) {
  const isActive = active.key === ownKey
  const Icon = isActive ? (active.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <TableHead className={className}>
      <button
        onClick={() => onSort(ownKey)}
        className={cn(
          'inline-flex items-center gap-1 rounded px-1 py-0.5 -mx-1 transition-colors hover:text-foreground',
          isActive && 'text-foreground',
        )}
        aria-label={`Sort by ${label}`}
      >
        {label}
        <Icon className={cn('h-3 w-3', isActive ? 'opacity-100' : 'opacity-40')} />
      </button>
    </TableHead>
  )
}

/* --------------------------- row actions -------------------------- */

function RowActions({
  row,
  actions,
  onView,
  onEdit,
  onPay,
  onDelete,
}: {
  row: ReturnType<typeof useInvoiceRows>[number]
  actions: ReturnType<typeof useInvoiceActions>
  onView: () => void
  onEdit: () => void
  onPay: () => void
  onDelete: () => void
}) {
  const canPay = row.totals.balanceDue > 0 && row.displayStatus !== 'draft' && row.displayStatus !== 'cancelled'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Invoice actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={onView}>
          <Eye />
          View details
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit}>
          <Pencil />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => actions.duplicate(row.invoice.id)}>
          <Copy />
          Duplicate
        </DropdownMenuItem>
        {canPay && (
          <DropdownMenuItem onClick={onPay}>
            <Wallet />
            Record payment
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => actions.downloadPdf(row)}>
          <Download />
          Download PDF
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
