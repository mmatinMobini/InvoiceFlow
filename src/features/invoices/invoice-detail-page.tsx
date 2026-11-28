import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Copy,
  Download,
  FileText,
  MoreHorizontal,
  Pencil,
  Send,
  Trash2,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { PageTransition } from '@/components/shared/page-transition'
import { StatusBadge } from '@/components/shared/status-badge'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { InvoicePreview } from '@/features/invoices/invoice-preview'
import { useInvoiceActions } from '@/features/invoices/use-invoice-actions'
import { PaymentDialog } from '@/features/payments/payment-dialog'
import { findPaymentsForInvoice, useInvoiceRows } from '@/hooks/useInvoiceRows'
import { computeLineTotals } from '@/lib/calculations'
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'
import { daysUntilDue } from '@/lib/status'
import { PAYMENT_METHOD_META } from '@/lib/constants'
import { useClientStore } from '@/store/clientStore'
import { usePaymentStore } from '@/store/paymentStore'
import { useSettingsStore } from '@/store/settingsStore'
import { cn } from '@/lib/utils'

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const rows = useInvoiceRows()
  const row = rows.find((r) => r.invoice.id === id)
  const settings = useSettingsStore((s) => s.settings)
  const clients = useClientStore((s) => s.clients)
  const actions = useInvoiceActions()

  const [tab, setTab] = useState('details')
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (!row) {
    return (
      <PageTransition>
        <EmptyState
          icon={FileText}
          title="Invoice not found"
          description="This invoice may have been deleted or the link is outdated."
          action={<Button onClick={() => navigate('/invoices')}>Back to invoices</Button>}
        />
      </PageTransition>
    )
  }

  const { invoice, client, totals, displayStatus } = row
  const invoicePayments = useInvoicePayments(invoice.id)
  const clientDetail = client ?? clients.find((c) => c.id === invoice.clientId)
  const canPay = totals.balanceDue > 0 && displayStatus !== 'draft' && displayStatus !== 'cancelled'
  const dueIn = daysUntilDue(invoice.dueDate)

  return (
    <PageTransition>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/invoices')}
            aria-label="Back to invoices"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="mr-auto">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight tabular-nums">{invoice.number}</h1>
              <StatusBadge status={displayStatus} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground" data-numeric>
              {clientDetail?.company ?? clientDetail?.name ?? 'Unknown client'} · issued{' '}
              {formatDate(invoice.issueDate)} ·{' '}
              {displayStatus === 'paid'
                ? 'fully paid'
                : dueIn >= 0
                  ? `due in ${dueIn} day${dueIn === 1 ? '' : 's'}`
                  : `overdue by ${Math.abs(dueIn)} day${Math.abs(dueIn) === 1 ? '' : 's'}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {invoice.status === 'draft' && (
              <Button variant="secondary" onClick={() => actions.markSent(invoice.id, invoice.number)}>
                <Send className="h-4 w-4" />
                Mark as Sent
              </Button>
            )}
            {canPay && (
              <Button onClick={() => setPaymentOpen(true)}>
                <Wallet className="h-4 w-4" />
                Record Payment
              </Button>
            )}
            <Button variant="outline" onClick={() => actions.downloadPdf(row)}>
              <Download className="h-4 w-4" />
              PDF
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => navigate(`/invoices/${invoice.id}/edit`)}>
                  <Pencil />
                  Edit invoice
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => actions.duplicate(invoice.id)}>
                  <Copy />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Balance banner */}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-x-10 gap-y-3" data-numeric>
              <Metric label="Total" value={formatCurrency(totals.total, invoice.currency)} />
              <Metric label="Amount Paid" value={formatCurrency(totals.paidAmount, invoice.currency)} className="text-success" />
              <Metric
                label="Balance Due"
                value={formatCurrency(totals.balanceDue, invoice.currency)}
                className={totals.balanceDue > 0 ? 'text-destructive' : 'text-success'}
              />
            </div>
            <div className="shrink-0 text-sm text-muted-foreground">
              {totals.balanceDue === 0 && totals.paidAmount > 0 ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  Fully paid
                </span>
              ) : (
                <>Due {formatDate(invoice.dueDate)}</>
              )}
            </div>
          </div>
        </Card>

        {/* Tabs: details / preview */}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>

          {/* ------------------------- details ------------------------- */}
          <TabsContent value="details" className="mt-4 space-y-5">
            <div className="grid gap-5 lg:grid-cols-3">
              {/* Left: items + notes */}
              <div className="space-y-5 lg:col-span-2 min-w-0">
                <Card className="overflow-hidden">
                  <CardHeader>
                    <CardTitle>Items</CardTitle>
                  </CardHeader>
                  <CardContent className="px-0 pb-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-y bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                            <th className="px-5 py-2.5 text-left font-semibold">Description</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Unit Price</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Discount</th>
                            <th className="px-5 py-2.5 text-right font-semibold">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invoice.items.map((item) => {
                            const line = computeLineTotals(item)
                            return (
                              <tr key={item.id} className="border-b last:border-0">
                                <td className="max-w-[320px] px-5 py-3 text-foreground">{item.description}</td>
                                <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                                  {formatNumber(item.quantity)}
                                </td>
                                <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                                  {formatCurrency(item.unitPrice, invoice.currency)}
                                </td>
                                <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                                  {item.discountValue > 0
                                    ? item.discountType === 'percentage'
                                      ? `${formatNumber(item.discountValue)}%`
                                      : formatCurrency(item.discountValue, invoice.currency)
                                    : '—'}
                                </td>
                                <td className="px-5 py-3 text-right font-semibold tabular-nums">
                                  {formatCurrency(line.lineNet, invoice.currency)}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Totals footer */}
                    <div className="border-t bg-muted/20 px-5 py-4">
                      <div className="ml-auto max-w-xs space-y-1" data-numeric>
                        <TotalRow label="Subtotal" value={formatCurrency(totals.subtotal, invoice.currency)} />
                        {totals.itemDiscounts > 0 && (
                          <TotalRow label="Item discounts" value={`− ${formatCurrency(totals.itemDiscounts, invoice.currency)}`} />
                        )}
                        {totals.invoiceDiscount > 0 && (
                          <TotalRow
                            label={
                              invoice.discount?.type === 'percentage'
                                ? `Discount (${formatNumber(invoice.discount.value)}%)`
                                : 'Discount'
                            }
                            value={`− ${formatCurrency(totals.invoiceDiscount, invoice.currency)}`}
                          />
                        )}
                        {totals.invoiceDiscount > 0 && (
                          <TotalRow label="Taxable amount" value={formatCurrency(totals.taxableAmount, invoice.currency)} />
                        )}
                        {totals.taxAmount > 0 && (
                          <TotalRow
                            label={invoice.tax?.type === 'percentage' ? `Tax (${formatNumber(invoice.tax.value)}%)` : 'Tax'}
                            value={formatCurrency(totals.taxAmount, invoice.currency)}
                          />
                        )}
                        <div className="border-t pt-2" />
                        <TotalRow
                          label="Total"
                          value={formatCurrency(totals.total, invoice.currency)}
                          className="text-base font-bold"
                          valueClassName="text-primary"
                        />
                        <TotalRow
                          label="Balance Due"
                          value={formatCurrency(totals.balanceDue, invoice.currency)}
                          className="font-bold"
                          valueClassName={totals.balanceDue > 0 ? 'text-destructive' : 'text-success'}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {(invoice.notes || invoice.terms) && (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {invoice.notes && (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">Notes</CardTitle>
                        </CardHeader>
                        <CardContent className="whitespace-pre-line text-sm text-muted-foreground">
                          {invoice.notes}
                        </CardContent>
                      </Card>
                    )}
                    {invoice.terms && (
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">Terms</CardTitle>
                        </CardHeader>
                        <CardContent className="whitespace-pre-line text-sm text-muted-foreground">
                          {invoice.terms}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}
              </div>

              {/* Right: client + payments */}
              <div className="space-y-5">
                <Card>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-base">Billed To</CardTitle>
                    {clientDetail && (
                      <Link
                        to={`/clients/${clientDetail.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        View client
                      </Link>
                    )}
                  </CardHeader>
                  <CardContent className="text-sm">
                    {clientDetail ? (
                      <>
                        <p className="font-semibold">
                          {clientDetail.company ?? clientDetail.name}
                        </p>
                        {clientDetail.company && clientDetail.name && (
                          <p className="text-muted-foreground">{clientDetail.name}</p>
                        )}
                        <p className="mt-2 text-muted-foreground">{clientDetail.email}</p>
                        {clientDetail.phone && <p className="text-muted-foreground">{clientDetail.phone}</p>}
                        {clientDetail.address && (
                          <p className="whitespace-pre-line text-muted-foreground">
                            {clientDetail.address}
                            {clientDetail.city ? `\n${clientDetail.city}` : ''}
                          </p>
                        )}
                        {clientDetail.taxId && (
                          <p className="mt-2 text-xs text-muted-foreground">Tax ID: {clientDetail.taxId}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-muted-foreground">Client was removed.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-base">Payment History</CardTitle>
                    {canPay && (
                      <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setPaymentOpen(true)}>
                        Add
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="px-0">
                    {invoicePayments.length === 0 ? (
                      <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                        No payments recorded yet.
                      </p>
                    ) : (
                      <ul className="divide-y">
                        {invoicePayments.map((payment) => (
                          <li key={payment.id} className="flex items-center gap-3 px-5 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium tabular-nums">
                                {formatCurrency(payment.amount, invoice.currency)}
                              </p>
                              <p className="text-xs text-muted-foreground" data-numeric>
                                {formatDate(payment.date)} · {PAYMENT_METHOD_META[payment.method].label}
                                {payment.reference ? ` · ${payment.reference}` : ''}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="border-t px-5 py-3" data-numeric>
                      <TotalRow
                        label="Total paid"
                        value={formatCurrency(totals.paidAmount, invoice.currency)}
                        valueClassName="text-success"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ------------------------- preview ------------------------- */}
          <TabsContent value="preview" className="mt-4">
            <InvoicePreview
              invoice={invoice}
              client={clientDetail}
              totals={totals}
              payments={invoicePayments}
              settings={settings}
            />
            <div className="mt-4 text-center">
              <Button variant="outline" onClick={() => actions.downloadPdf(row)}>
                <Download className="h-4 w-4" />
                Download PDF — matches this preview
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <PaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        invoiceId={invoice.id}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete invoice ${invoice.number}?`}
        description="This permanently removes the invoice and its payment history. This action cannot be undone."
        confirmLabel="Delete invoice"
        onConfirm={() => {
          actions.remove(invoice.id, invoice.number)
          navigate('/invoices')
        }}
      />
    </PageTransition>
  )
}

/* ------------------------------ helpers ---------------------------- */

function Metric({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn('mt-0.5 text-xl font-bold tabular-nums', className)}>{value}</p>
    </div>
  )
}

function TotalRow({
  label,
  value,
  className,
  valueClassName,
}: {
  label: string
  value: string
  className?: string
  valueClassName?: string
}) {
  return (
    <div className={cn('flex items-center justify-between py-0.5 text-sm', className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className={cn('font-semibold tabular-nums', valueClassName)}>{value}</span>
    </div>
  )
}

/** Hook: payments for one invoice, newest first. */
function useInvoicePayments(invoiceId: string) {
  const payments = usePaymentStore((s) => s.payments)
  return findPaymentsForInvoice(payments, invoiceId)
}
