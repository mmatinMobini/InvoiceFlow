import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Controller } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { Textarea } from '@/components/ui/textarea'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore, invoiceTotals } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { formatCurrency, formatDate, todayISO } from '@/lib/utils'
import { PAYMENT_METHODS, PAYMENT_METHOD_META } from '@/lib/constants'
import type { CurrencyCode, Payment, PaymentMethod } from '@/types'

const paymentSchema = z.object({
  invoiceId: z.string().min(1, 'Select an invoice'),
  amount: z.coerce
    .number({ invalid_type_error: 'Enter a valid amount' })
    .positive('Amount must be greater than zero'),
  date: z.string().min(1, 'Pick a payment date'),
  method: z.enum(['bank_transfer', 'cash', 'credit_card', 'other']),
  reference: z.string().max(80, 'Reference is too long').optional(),
  notes: z.string().max(400, 'Notes are too long').optional(),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

export interface PaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Preselect (and lock) an invoice — used when recording from invoice context. */
  invoiceId?: string
  /** When provided the dialog edits an existing payment instead. */
  payment?: Payment | null
}

/**
 * Record or edit a payment. Amounts are validated against the
 * invoice's outstanding balance (partial payments supported);
 * the invoice's paid amount and status update automatically.
 */
export function PaymentDialog({ open, onOpenChange, invoiceId, payment }: PaymentDialogProps) {
  const invoices = useInvoiceStore((s) => s.invoices)
  const payments = usePaymentStore((s) => s.payments)
  const clients = useClientStore((s) => s.clients)
  const [error, setError] = useState<string | null>(null)

  const isEdit = Boolean(payment)

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      invoiceId: invoiceId ?? '',
      amount: 0,
      date: todayISO(),
      method: 'bank_transfer',
      reference: '',
      notes: '',
    },
  })

  // (Re)initialise the form when the dialog opens.
  useEffect(() => {
    if (!open) return
    setError(null)
    if (payment) {
      form.reset({
        invoiceId: payment.invoiceId,
        amount: payment.amount,
        date: payment.date,
        method: payment.method,
        reference: payment.reference ?? '',
        notes: payment.notes ?? '',
      })
    } else {
      form.reset({
        invoiceId: invoiceId ?? '',
        amount: 0,
        date: todayISO(),
        method: 'bank_transfer',
        reference: '',
        notes: '',
      })
    }
  }, [open, payment, invoiceId, form])

  const selectedInvoiceId = form.watch('invoiceId')

  /* Eligible invoices: payable ones, sorted newest first. */
  const eligibleInvoices = useMemo(() => {
    return invoices
      .map((invoice) => ({ invoice, totals: invoiceTotals(invoice, payments) }))
      .filter(
        ({ invoice, totals }) =>
          invoice.status !== 'draft' &&
          invoice.status !== 'cancelled' &&
          (totals.balanceDue > 0 || invoice.id === payment?.invoiceId),
      )
      .sort((a, b) => b.invoice.issueDate.localeCompare(a.invoice.issueDate))
  }, [invoices, payments, payment])

  const selected = eligibleInvoices.find((e) => e.invoice.id === selectedInvoiceId)
  const clientName = selected
    ? clients.find((c) => c.id === selected.invoice.clientId)?.company ??
      clients.find((c) => c.id === selected.invoice.clientId)?.name ??
      'Unknown client'
    : null

  const maxAmount = useMemo(() => {
    if (!selected) return 0
    const others = payments
      .filter((p) => p.invoiceId === selected.invoice.id && p.id !== payment?.id)
      .reduce((sum, p) => sum + Math.max(0, p.amount || 0), 0)
    return Math.max(0, Math.round((selected.totals.total - others) * 100) / 100)
  }, [selected, payments, payment])

  const onSubmit = (values: PaymentFormValues) => {
    const store = usePaymentStore.getState()
    const validation = store.validatePayment(
      values.invoiceId,
      values.amount,
      payment?.id,
    )
    if (!validation.ok) {
      setError(validation.error ?? 'Invalid payment.')
      return
    }

    if (payment) {
      const ok = store.updatePayment(payment.id, values)
      if (!ok) {
        setError('Could not update the payment — check the amount.')
        return
      }
      toast.success('Payment updated', {
        description: 'Invoice balances and statuses were recalculated.',
      })
    } else {
      const created = store.addPayment(values)
      if (!created) {
        setError(validation.error ?? 'Could not record the payment.')
        return
      }
      toast.success(`Payment of ${formatCurrency(values.amount, selected?.invoice.currency ?? 'USD')} recorded`, {
        description: 'The invoice balance and status were updated.',
      })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit payment' : 'Record payment'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update the payment details. Invoice balances stay in sync automatically.'
              : 'Apply a full or partial payment to an invoice.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Invoice */}
          <div className="space-y-1.5">
            <Label htmlFor="payment-invoice">Invoice</Label>
            <Controller
              control={form.control}
              name="invoiceId"
              render={({ field, fieldState }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v)
                    setError(null)
                  }}
                  disabled={Boolean(invoiceId) || isEdit}
                >
                  <SelectTrigger id="payment-invoice" aria-invalid={!!fieldState.error}>
                    <SelectValue placeholder="Select an invoice" />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleInvoices.length === 0 && (
                      <div className="px-2 py-3 text-sm text-muted-foreground">
                        No invoices with an outstanding balance.
                      </div>
                    )}
                    {eligibleInvoices.map(({ invoice, totals }) => (
                      <SelectItem key={invoice.id} value={invoice.id}>
                        {invoice.number} · {formatCurrency(totals.balanceDue, invoice.currency)} due
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {form.formState.errors.invoiceId && (
              <p className="text-xs text-destructive">{form.formState.errors.invoiceId.message}</p>
            )}
            {selected && clientName && (
              <p className="text-xs text-muted-foreground">
                {clientName} · total {formatCurrency(selected.totals.total, selected.invoice.currency)} ·
                balance{' '}
                <span className="font-medium text-foreground">
                  {formatCurrency(maxAmount, selected.invoice.currency)}
                </span>
              </p>
            )}
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="payment-amount">Amount</Label>
              {selected && maxAmount > 0 && (
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => {
                    form.setValue('amount', maxAmount, { shouldValidate: true })
                    setError(null)
                  }}
                >
                  Pay full balance ({formatCurrency(maxAmount, selected.invoice.currency)})
                </button>
              )}
            </div>
            <Controller
              control={form.control}
              name="amount"
              render={({ field, fieldState }) => (
                <Input
                  id="payment-amount"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  aria-invalid={!!fieldState.error}
                  {...field}
                  onChange={(e) => {
                    field.onChange(e.target.value)
                    setError(null)
                  }}
                />
              )}
            />
            {form.formState.errors.amount ? (
              <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
            ) : (
              selected && (
                <p className="text-xs text-muted-foreground">
                  Maximum {formatCurrency(maxAmount, selected.invoice.currency)} — partial payments are allowed.
                </p>
              )
            )}
          </div>

          {/* Date + method */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="payment-date">Payment date</Label>
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DatePicker id="payment-date" value={field.value} onChange={field.onChange} />
                )}
              />
              {form.formState.errors.date && (
                <p className="text-xs text-destructive">{form.formState.errors.date.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment-method">Method</Label>
              <Controller
                control={form.control}
                name="method"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="payment-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((method: PaymentMethod) => (
                        <SelectItem key={method} value={method}>
                          {PAYMENT_METHOD_META[method].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Reference */}
          <div className="space-y-1.5">
            <Label htmlFor="payment-reference">Reference (optional)</Label>
            <Input
              id="payment-reference"
              placeholder="e.g. TRX-8841 or cheque number"
              {...form.register('reference')}
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="payment-notes">Notes (optional)</Label>
            <Textarea id="payment-notes" placeholder="Internal note about this payment" {...form.register('notes')} />
          </div>

          {error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={eligibleInvoices.length === 0}>
              {isEdit ? 'Save changes' : 'Record payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Small helper for lists: one-line description of a payment. */
export function paymentSummary(payment: Payment, currency: CurrencyCode): string {
  return `${formatCurrency(payment.amount, currency)} · ${formatDate(payment.date)}`
}
