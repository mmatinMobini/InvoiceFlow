import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Wallet,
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
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { PageTransition } from '@/components/shared/page-transition'
import { SearchInput } from '@/components/shared/search-input'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Pagination } from '@/components/shared/pagination'
import { PaymentDialog } from '@/features/payments/payment-dialog'
import { usePagination } from '@/hooks/usePagination'
import { useDebounce } from '@/hooks/useDebounce'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { PAYMENT_METHODS, PAYMENT_METHOD_META } from '@/lib/constants'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import type { Payment, PaymentMethod, SortState } from '@/types'

type SortKey = 'date' | 'invoice' | 'amount' | 'method'

export default function PaymentsPage() {
  const navigate = useNavigate()
  const payments = usePaymentStore((s) => s.payments)
  const invoices = useInvoiceStore((s) => s.invoices)
  const clients = useClientStore((s) => s.clients)
  const deletePayment = usePaymentStore((s) => s.deletePayment)

  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query)
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all')
  const [sort, setSort] = useState<SortState<SortKey>>({ key: 'date', direction: 'desc' })
  const [recordOpen, setRecordOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Payment | null>(null)

  const invoiceById = useMemo(() => new Map(invoices.map((inv) => [inv.id, inv])), [invoices])
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])

  const labelFor = (payment: Payment) => {
    const invoice = invoiceById.get(payment.invoiceId)
    const client = invoice ? clientById.get(invoice.clientId) : undefined
    return {
      invoiceNumber: invoice?.number ?? 'Deleted invoice',
      clientName: client?.company ?? client?.name ?? 'Unknown client',
      currency: invoice?.currency ?? 'USD',
      invoiceId: invoice?.id,
    }
  }

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    return payments
      .filter((payment) => {
        if (methodFilter !== 'all' && payment.method !== methodFilter) return false
        if (!q) return true
        const { invoiceNumber, clientName } = labelFor(payment)
        return (
          invoiceNumber.toLowerCase().includes(q) ||
          clientName.toLowerCase().includes(q) ||
          String(payment.amount).includes(q) ||
          (payment.reference?.toLowerCase().includes(q) ?? false)
        )
      })
      .sort((a, b) => {
        const dir = sort.direction === 'asc' ? 1 : -1
        switch (sort.key) {
          case 'date':
            return (a.date.localeCompare(b.date) || b.createdAt.localeCompare(a.createdAt)) * dir
          case 'invoice':
            return labelFor(a).invoiceNumber.localeCompare(labelFor(b).invoiceNumber) * dir
          case 'amount':
            return (a.amount - b.amount) * dir
          case 'method':
            return PAYMENT_METHOD_META[a.method].label.localeCompare(PAYMENT_METHOD_META[b.method].label) * dir
          default:
            return 0
        }
      })
  }, [payments, methodFilter, debouncedQuery, sort, invoiceById, clientById])

  const pagination = usePagination({ totalItems: filtered.length, initialPageSize: 10 })

  useEffect(() => {
    pagination.resetToFirstPage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, methodFilter])

  const pageRows = filtered.slice(pagination.range.start, pagination.range.end)
  const totalReceived = filtered.reduce((sum, p) => sum + p.amount, 0)

  const toggleSort = (key: SortKey) => {
    setSort((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )
  }

  return (
    <PageTransition>
      <div className="space-y-5">
        <PageHeader
          title="Payments"
          description="Every payment received — balances and invoice statuses stay in sync automatically."
          actions={
            <Button
              onClick={() => {
                setEditingPayment(null)
                setRecordOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Record Payment
            </Button>
          }
        />

        {/* Filters */}
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search invoice, client or reference…"
            ariaLabel="Search payments"
          />
          <Select
            value={methodFilter}
            onValueChange={(v) => setMethodFilter(v as 'all' | PaymentMethod)}
          >
            <SelectTrigger className="md:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All methods</SelectItem>
              {PAYMENT_METHODS.map((method) => (
                <SelectItem key={method} value={method}>
                  {PAYMENT_METHOD_META[method].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="ml-auto text-sm text-muted-foreground" data-numeric>
            {filtered.length} payment{filtered.length === 1 ? '' : 's'} ·{' '}
            <span className="font-semibold text-foreground">
              {formatCurrency(totalReceived, 'USD')}
            </span>{' '}
            received
          </p>
        </div>

        <Card className="overflow-hidden">
          {payments.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No payments recorded yet"
              description="Record a payment against an invoice to start tracking your revenue."
              action={
                <Button
                  onClick={() => {
                    setEditingPayment(null)
                    setRecordOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Record Payment
                </Button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Wallet}
              illustration={false}
              title="No matching payments"
              description="Try a different search or method filter."
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortHead label="Date" active={sort} ownKey="date" onSort={toggleSort} />
                      <SortHead label="Invoice" active={sort} ownKey="invoice" onSort={toggleSort} />
                      <TableHead>Client</TableHead>
                      <TableHead>Reference</TableHead>
                      <SortHead label="Method" active={sort} ownKey="method" onSort={toggleSort} />
                      <SortHead label="Amount" active={sort} ownKey="amount" onSort={toggleSort} className="text-right" />
                      <TableHead className="w-12 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((payment) => {
                      const meta = labelFor(payment)
                      return (
                        <TableRow key={payment.id}>
                          <TableCell className="text-muted-foreground tabular-nums">
                            {formatDate(payment.date)}
                          </TableCell>
                          <TableCell className="font-medium tabular-nums">
                            {meta.invoiceId ? (
                              <button
                                className="text-primary hover:underline"
                                onClick={() => navigate(`/invoices/${meta.invoiceId}`)}
                              >
                                {meta.invoiceNumber}
                              </button>
                            ) : (
                              meta.invoiceNumber
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[10px] font-semibold text-primary">
                                {initials(meta.clientName)}
                              </span>
                              <span className="max-w-[200px] truncate">{meta.clientName}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {payment.reference ?? '—'}
                          </TableCell>
                          <TableCell>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                              {PAYMENT_METHOD_META[payment.method].label}
                            </span>
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-success">
                            {formatCurrency(payment.amount, meta.currency)}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon-sm" aria-label="Payment actions">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                {meta.invoiceId && (
                                  <DropdownMenuItem onClick={() => navigate(`/invoices/${meta.invoiceId}`)}>
                                    <Eye />
                                    View invoice
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingPayment(payment)
                                    setRecordOpen(true)
                                  }}
                                >
                                  <Pencil />
                                  Edit payment
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setPendingDelete(payment)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 />
                                  Delete payment
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y md:hidden">
                {pageRows.map((payment) => {
                  const meta = labelFor(payment)
                  return (
                    <li key={payment.id} className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          className="font-medium tabular-nums text-primary"
                          onClick={() => meta.invoiceId && navigate(`/invoices/${meta.invoiceId}`)}
                        >
                          {meta.invoiceNumber}
                        </button>
                        <span className="font-semibold text-success tabular-nums">
                          {formatCurrency(payment.amount, meta.currency)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {meta.clientName} · {formatDate(payment.date)}
                        </span>
                        <RowMenu
                          onEdit={() => {
                            setEditingPayment(payment)
                            setRecordOpen(true)
                          }}
                          onDelete={() => setPendingDelete(payment)}
                          onNavigate={() => meta.invoiceId && navigate(`/invoices/${meta.invoiceId}`)}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>

              <Pagination
                page={pagination.page}
                pageCount={pagination.pageCount}
                pageSize={pagination.pageSize}
                totalItems={filtered.length}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                itemName="payments"
              />
            </>
          )}
        </Card>
      </div>

      <PaymentDialog
        open={recordOpen}
        onOpenChange={(open) => {
          setRecordOpen(open)
          if (!open) setEditingPayment(null)
        }}
        payment={editingPayment}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title="Delete this payment?"
        description="The invoice's paid amount and status will be recalculated immediately. This action cannot be undone."
        confirmLabel="Delete payment"
        onConfirm={() => {
          if (!pendingDelete) return
          deletePayment(pendingDelete.id)
          toast.success('Payment deleted', {
            description: 'Invoice balances were recalculated.',
          })
          setPendingDelete(null)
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
        className={`inline-flex items-center gap-1 rounded px-1 py-0.5 -mx-1 transition-colors hover:text-foreground ${
          isActive ? 'text-foreground' : ''
        }`}
        aria-label={`Sort by ${label}`}
      >
        {label}
        <Icon className={`h-3 w-3 ${isActive ? 'opacity-100' : 'opacity-40'}`} />
      </button>
    </TableHead>
  )
}

function RowMenu({
  onEdit,
  onDelete,
  onNavigate,
}: {
  onEdit: () => void
  onDelete: () => void
  onNavigate: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Payment actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={onNavigate}>
          <Eye />
          View invoice
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit}>
          <Pencil />
          Edit payment
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
          <Trash2 />
          Delete payment
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
