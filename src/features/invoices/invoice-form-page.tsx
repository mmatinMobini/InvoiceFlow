import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useFieldArray, useForm, Controller, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  Plus,
  Save,
  Send,
  Trash2,
  UserRoundPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { EmptyState } from '@/components/ui/empty-state'
import { ClientQuickDialog } from '@/features/clients/client-quick-dialog'
import { computeInvoiceTotals, computeLineTotals } from '@/lib/calculations'
import { CURRENCIES, PAYMENT_TERMS, PAYMENT_TERMS_META } from '@/lib/constants'
import { addDaysISO, formatCurrency, todayISO, uid } from '@/lib/utils'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore, type InvoiceInput } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { useSettingsStore } from '@/store/settingsStore'
import type { CurrencyCode, DiscountType } from '@/types'
import { cn } from '@/lib/utils'

/* ------------------------- validation schema ---------------------- */

const itemSchema = z
  .object({
    id: z.string(),
    description: z.string().trim().min(1, 'Description is required'),
    quantity: z.coerce
      .number({ invalid_type_error: 'Enter a quantity' })
      .positive('Quantity must be greater than 0'),
    unitPrice: z.coerce
      .number({ invalid_type_error: 'Enter a price' })
      .min(0, 'Price cannot be negative'),
    discountType: z.enum(['percentage', 'fixed']),
    discountValue: z.coerce
      .number({ invalid_type_error: 'Enter a discount' })
      .min(0, 'Discount cannot be negative'),
  })
  .refine((item) => item.discountType !== 'percentage' || item.discountValue <= 100, {
    message: 'Percentage discount cannot exceed 100%',
    path: ['discountValue'],
  })

const formSchema = z
  .object({
    clientId: z.string().min(1, 'Select a client'),
    issueDate: z.string().min(1, 'Issue date is required'),
    dueDate: z.string().min(1, 'Due date is required'),
    currency: z.enum(CURRENCIES as [CurrencyCode, ...CurrencyCode[]]),
    items: z.array(itemSchema).min(1, 'Add at least one item'),
    discountType: z.enum(['percentage', 'fixed']),
    discountValue: z.coerce.number().min(0, 'Discount cannot be negative'),
    taxType: z.enum(['percentage', 'fixed']),
    taxValue: z.coerce.number().min(0, 'Tax cannot be negative'),
    notes: z.string(),
    terms: z.string(),
  })
  .refine((d) => !d.issueDate || !d.dueDate || d.dueDate >= d.issueDate, {
    message: 'Due date must be on or after the issue date',
    path: ['dueDate'],
  })
  .refine((d) => d.discountType !== 'percentage' || d.discountValue <= 100, {
    message: 'Percentage discount cannot exceed 100%',
    path: ['discountValue'],
  })
  .refine((d) => d.taxType !== 'percentage' || d.taxValue <= 100, {
    message: 'Percentage tax cannot exceed 100%',
    path: ['taxValue'],
  })

type FormValues = z.infer<typeof formSchema>

const NEW_CLIENT_OPTION = '__new__'

/* ------------------------------ page ------------------------------ */

export default function InvoiceFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  const existing = useInvoiceStore((s) => s.invoices.find((inv) => inv.id === id))
  const settings = useSettingsStore((s) => s.settings)
  const clients = useClientStore((s) => s.clients)
  const allPayments = usePaymentStore((s) => s.payments)
  const recordedPayments = useMemo(
    () => (id ? allPayments.filter((p) => p.invoiceId === id) : []),
    [allPayments, id],
  )

  const [quickClientOpen, setQuickClientOpen] = useState(false)

  const nextNumber = `${settings.invoiceNumberPrefix}${settings.nextInvoiceNumber}`
  const defaultTermsDays = PAYMENT_TERMS_META[settings.defaultPaymentTerms].days ?? 0

  const emptyItem = () => ({
    id: uid('it'),
    description: '',
    quantity: 1,
    unitPrice: 0,
    discountType: 'percentage' as DiscountType,
    discountValue: 0,
  })

  const defaultValues: FormValues = useMemo(() => {
    if (isEdit && existing) {
      return {
        clientId: existing.clientId,
        issueDate: existing.issueDate,
        dueDate: existing.dueDate,
        currency: existing.currency,
        items: existing.items.map((item) => ({
          id: item.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountType: item.discountType,
          discountValue: item.discountValue,
        })),
        discountType: existing.discount?.type ?? 'percentage',
        discountValue: existing.discount?.value ?? 0,
        taxType: existing.tax?.type ?? 'percentage',
        taxValue: existing.tax?.value ?? 0,
        notes: existing.notes ?? '',
        terms: existing.terms ?? '',
      }
    }
    return {
      clientId: '',
      issueDate: todayISO(),
      dueDate: addDaysISO(todayISO(), defaultTermsDays),
      currency: settings.defaultCurrency,
      items: [emptyItem()],
      discountType: 'percentage',
      discountValue: 0,
      taxType: settings.defaultTaxType,
      taxValue: settings.defaultTaxRate,
      notes: settings.defaultNotes,
      terms: settings.defaultTerms,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, existing?.id])

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: 'onTouched',
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'items' })

  const watchedItems = useWatch({ control: form.control, name: 'items' })
  const watchedDiscountType = useWatch({ control: form.control, name: 'discountType' })
  const watchedDiscountValue = useWatch({ control: form.control, name: 'discountValue' })
  const watchedTaxType = useWatch({ control: form.control, name: 'taxType' })
  const watchedTaxValue = useWatch({ control: form.control, name: 'taxValue' })

  /* Live totals from the shared calculation engine (always unpaid here). */
  const totals = useMemo(() => {
    const items = (watchedItems ?? []).map((item) => ({
      ...item,
      quantity: Number(item.quantity) || 0,
      unitPrice: Number(item.unitPrice) || 0,
      discountValue: Number(item.discountValue) || 0,
    }))
    return computeInvoiceTotals(
      {
        items,
        discount:
          Number(watchedDiscountValue) > 0
            ? { type: watchedDiscountType as DiscountType, value: Number(watchedDiscountValue) }
            : null,
        tax:
          Number(watchedTaxValue) > 0
            ? { type: watchedTaxType as DiscountType, value: Number(watchedTaxValue) }
            : null,
      },
      [],
    )
  }, [watchedItems, watchedDiscountType, watchedDiscountValue, watchedTaxType, watchedTaxValue])

  const clientNameOf = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId)
    return client?.company ?? client?.name ?? ''
  }

  const handleClientValueChange = (value: string) => {
    if (value === NEW_CLIENT_OPTION) {
      setQuickClientOpen(true)
      return
    }
    form.setValue('clientId', value, { shouldValidate: true })
  }

  const applyTerms = (terms: string) => {
    const meta = PAYMENT_TERMS_META[terms as keyof typeof PAYMENT_TERMS_META]
    if (meta?.days !== null && meta?.days !== undefined) {
      form.setValue('dueDate', addDaysISO(form.getValues('issueDate'), meta.days), {
        shouldValidate: true,
      })
    }
  }

  const save = (send: boolean) => {
    form.handleSubmit((values) => {
      const invoiceInput: InvoiceInput = {
        clientId: values.clientId,
        issueDate: values.issueDate,
        dueDate: values.dueDate,
        currency: values.currency,
        items: values.items.map((item) => ({
          id: item.id,
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountType: item.discountType,
          discountValue: item.discountValue,
        })),
        discount:
          values.discountValue > 0
            ? { type: values.discountType, value: values.discountValue }
            : null,
        tax: values.taxValue > 0 ? { type: values.taxType, value: values.taxValue } : null,
        notes: values.notes,
        terms: values.terms,
        status: send ? 'sent' : (existing?.status ?? 'draft'),
      }

      if (isEdit && existing) {
        useInvoiceStore.getState().updateInvoice(existing.id, invoiceInput)
        if (send && existing.status === 'draft') {
          toast.success(`Invoice ${existing.number} saved & sent`, {
            description: 'Status changed from Draft to Sent.',
          })
        } else {
          toast.success(`Invoice ${existing.number} updated`)
        }
        navigate(`/invoices/${existing.id}`)
      } else {
        const created = useInvoiceStore.getState().addInvoice(invoiceInput, nextNumber)
        toast.success(
          send ? `Invoice ${created.number} created & sent` : `Invoice ${created.number} saved as draft`,
          {
            description: send
              ? 'It is now awaiting payment.'
              : 'Continue editing it from the invoice list.',
          },
        )
        navigate(`/invoices/${created.id}`)
      }
    })()
  }

  /* ------------------------- not found state ----------------------- */

  if (isEdit && !existing) {
    return (
      <EmptyState
        icon={ChevronLeft}
        title="Invoice not found"
        description="This invoice may have been deleted."
        action={<Button onClick={() => navigate('/invoices')}>Back to invoices</Button>}
      />
    )
  }

  const itemCountError = form.formState.errors.items?.root?.message ?? form.formState.errors.items?.message

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/invoices')} aria-label="Back to invoices">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="mr-auto">
          <h1 className="text-2xl font-bold tracking-tight">
            {isEdit ? `Edit ${existing?.number ?? 'Invoice'}` : 'New Invoice'}
          </h1>
          {!isEdit && (
            <p className="text-sm text-muted-foreground">
              Number <span className="font-medium text-foreground tabular-nums">{nextNumber}</span> will
              be assigned on save
            </p>
          )}
          {isEdit && recordedPayments.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {recordedPayments.length} payment{recordedPayments.length === 1 ? '' : 's'} recorded — the
              balance updates automatically.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate('/invoices')}>
            Cancel
          </Button>
          <Button variant="secondary" onClick={() => save(false)} disabled={form.formState.isSubmitting}>
            <Save className="h-4 w-4" />
            {isEdit ? 'Save Changes' : 'Save Draft'}
          </Button>
          <Button onClick={() => save(true)}>
            <Send className="h-4 w-4" />
            {isEdit && existing?.status !== 'draft' ? 'Save & Keep Sent' : 'Save & Send'}
          </Button>
        </div>
      </div>

      <form className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" onSubmit={(e) => e.preventDefault()}>
        {/* ------------------------- left column ------------------------- */}
        <div className="space-y-5 min-w-0">
          {/* Invoice details */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {/* Client */}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="inv-client">Client</Label>
                <Controller
                  control={form.control}
                  name="clientId"
                  render={({ field, fieldState }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={handleClientValueChange}
                    >
                      <SelectTrigger id="inv-client" aria-invalid={!!fieldState.error}>
                        <SelectValue placeholder="Select an existing client or create a new one" />
                      </SelectTrigger>
                      <SelectContent>
                        {[...clients]
                          .sort((a, b) =>
                            (a.company ?? a.name).localeCompare(b.company ?? b.name),
                          )
                          .map((client) => (
                            <SelectItem key={client.id} value={client.id}>
                              {client.company ?? client.name}
                              {client.company && client.name ? ` — ${client.name}` : ''}
                            </SelectItem>
                          ))}
                        <SelectItem
                          value={NEW_CLIENT_OPTION}
                          className="text-primary data-[highlighted]:text-primary"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <UserRoundPlus className="h-3.5 w-3.5" />
                            Create new client…
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.clientId && (
                  <p className="text-xs text-destructive">{form.formState.errors.clientId.message}</p>
                )}
                {form.getValues('clientId') && clientNameOf(form.getValues('clientId')) && (
                  <p className="text-xs text-muted-foreground">
                    Billing {clientNameOf(form.getValues('clientId'))}
                  </p>
                )}
              </div>

              {/* Number (auto) */}
              <div className="space-y-1.5">
                <Label htmlFor="inv-number">Invoice number</Label>
                <Input id="inv-number" value={isEdit ? existing?.number ?? '' : nextNumber} disabled className="tabular-nums" />
                <p className="text-xs text-muted-foreground">
                  Generated automatically from your Settings prefix.
                </p>
              </div>

              {/* Currency */}
              <div className="space-y-1.5">
                <Label htmlFor="inv-currency">Currency</Label>
                <Controller
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="inv-currency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((code) => (
                          <SelectItem key={code} value={code}>
                            {code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              {/* Dates */}
              <div className="space-y-1.5">
                <Label htmlFor="inv-issue">Issue date</Label>
                <Controller
                  control={form.control}
                  name="issueDate"
                  render={({ field }) => (
                    <DatePicker
                      id="inv-issue"
                      value={field.value}
                      onChange={(v) => {
                        field.onChange(v)
                        // Keep the due date aligned with the payment terms.
                        const terms = PAYMENT_TERMS_META[settings.defaultPaymentTerms]
                        if (v && terms.days !== null && !form.getValues('dueDate')) {
                          form.setValue('dueDate', addDaysISO(v, terms.days), { shouldValidate: true })
                        }
                      }}
                    />
                  )}
                />
                {form.formState.errors.issueDate && (
                  <p className="text-xs text-destructive">{form.formState.errors.issueDate.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-due">Due date</Label>
                <Controller
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <DatePicker
                      id="inv-due"
                      value={field.value}
                      onChange={field.onChange}
                      disabledBefore={form.getValues('issueDate') || undefined}
                    />
                  )}
                />
                {form.formState.errors.dueDate && (
                  <p className="text-xs text-destructive">{form.formState.errors.dueDate.message}</p>
                )}
              </div>

              {/* Payment terms shortcut */}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="inv-terms-select">Payment terms</Label>
                <Select
                  value={settings.defaultPaymentTerms}
                  onValueChange={(v) => applyTerms(v)}
                >
                  <SelectTrigger id="inv-terms-select" className="sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TERMS.map((terms) => (
                      <SelectItem key={terms} value={terms}>
                        {PAYMENT_TERMS_META[terms].label} ({PAYMENT_TERMS_META[terms].days} days)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Applying terms recalculates the due date from the issue date. You can still set a custom
                  due date above.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Items */}
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Items</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append(emptyItem())}
              >
                <Plus className="h-3.5 w-3.5" />
                Add item
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Header row (desktop) */}
              <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_72px_110px_84px_96px_104px_36px] items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <span>Description</span>
                <span className="text-right">Qty</span>
                <span className="text-right">Unit Price</span>
                <span className="text-right">Discount</span>
                <span>Type</span>
                <span className="text-right">Line Total</span>
                <span />
              </div>

              {fields.map((field, index) => {
                const item = watchedItems?.[index]
                const line = item
                  ? computeLineTotals({
                      ...item,
                      quantity: Number(item.quantity) || 0,
                      unitPrice: Number(item.unitPrice) || 0,
                      discountValue: Number(item.discountValue) || 0,
                    })
                  : null
                const discountError = form.formState.errors.items?.[index]?.discountValue
                const descriptionError = form.formState.errors.items?.[index]?.description
                const quantityError = form.formState.errors.items?.[index]?.quantity
                const priceError = form.formState.errors.items?.[index]?.unitPrice

                return (
                  <div
                    key={field.id}
                    className="grid grid-cols-6 items-center gap-2 rounded-lg border bg-muted/20 p-3 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:grid-cols-[minmax(0,1fr)_72px_110px_84px_96px_104px_36px]"
                  >
                    {/* Description */}
                    <div className="col-span-6 md:col-span-1">
                      <Input
                        placeholder="e.g. Design sprint — 1 week"
                        aria-label={`Item ${index + 1} description`}
                        aria-invalid={!!descriptionError}
                        {...form.register(`items.${index}.description` as const)}
                      />
                      {descriptionError && (
                        <p className="mt-1 text-xs text-destructive">{descriptionError.message}</p>
                      )}
                    </div>

                    {/* Quantity */}
                    <div className="col-span-2 md:col-span-1">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        inputMode="decimal"
                        placeholder="Qty"
                        aria-label={`Item ${index + 1} quantity`}
                        aria-invalid={!!quantityError}
                        className="text-right"
                        {...form.register(`items.${index}.quantity` as const)}
                      />
                      {quantityError && (
                        <p className="mt-1 text-xs text-destructive">{quantityError.message}</p>
                      )}
                    </div>

                    {/* Unit price */}
                    <div className="col-span-2 md:col-span-1">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Item ${index + 1} unit price`}
                        aria-invalid={!!priceError}
                        className="text-right tabular-nums"
                        {...form.register(`items.${index}.unitPrice` as const)}
                      />
                      {priceError && (
                        <p className="mt-1 text-xs text-destructive">{priceError.message}</p>
                      )}
                    </div>

                    {/* Discount value */}
                    <div className="col-span-2 md:col-span-1">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        inputMode="decimal"
                        placeholder="0"
                        aria-label={`Item ${index + 1} discount`}
                        aria-invalid={!!discountError}
                        className="text-right tabular-nums"
                        {...form.register(`items.${index}.discountValue` as const)}
                      />
                      {discountError && (
                        <p className="mt-1 text-xs text-destructive">{discountError.message}</p>
                      )}
                    </div>

                    {/* Discount type */}
                    <div className="col-span-3 md:col-span-1">
                      <Controller
                        control={form.control}
                        name={`items.${index}.discountType` as const}
                        render={({ field: typeField }) => (
                          <Select value={typeField.value} onValueChange={typeField.onChange}>
                            <SelectTrigger aria-label={`Item ${index + 1} discount type`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="percentage">%</SelectItem>
                              <SelectItem value="fixed">Fixed</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    {/* Line total */}
                    <div className="col-span-2 text-right font-semibold tabular-nums md:col-span-1">
                      {line ? formatCurrency(line.lineNet, form.getValues('currency')) : '—'}
                      {line && line.discountAmount > 0 && (
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          −{formatCurrency(line.discountAmount, form.getValues('currency'))} discount
                        </span>
                      )}
                    </div>

                    {/* Remove */}
                    <div className="col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove item ${index + 1}`}
                        disabled={fields.length === 1}
                        onClick={() => remove(index)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}

              {itemCountError && (
                <p className="text-xs text-destructive">{itemCountError}</p>
              )}
            </CardContent>
          </Card>

          {/* Notes & terms */}
          <Card>
            <CardHeader>
              <CardTitle>Notes & terms</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inv-notes">Notes (shown to client)</Label>
                <Textarea id="inv-notes" rows={4} placeholder="Thank you for your business!" {...form.register('notes')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-terms-text">Terms & conditions</Label>
                <Textarea id="inv-terms-text" rows={4} placeholder="Payment due within 15 days…" {...form.register('terms')} />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ------------------------- summary panel ------------------------- */}
        <div className="lg:sticky lg:top-20 lg:self-start space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Invoice-level discount */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Invoice discount</Label>
                <div className="grid grid-cols-[96px_1fr] gap-2">
                  <Controller
                    control={form.control}
                    name="discountType"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger aria-label="Discount type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percentage">%</SelectItem>
                          <SelectItem value="fixed">Fixed</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="0"
                    aria-label="Invoice discount value"
                    className="tabular-nums"
                    {...form.register('discountValue')}
                  />
                </div>
                {form.formState.errors.discountValue && (
                  <p className="text-xs text-destructive">{form.formState.errors.discountValue.message}</p>
                )}
              </div>

              {/* Tax */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Tax</Label>
                <div className="grid grid-cols-[96px_1fr] gap-2">
                  <Controller
                    control={form.control}
                    name="taxType"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger aria-label="Tax type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percentage">%</SelectItem>
                          <SelectItem value="fixed">Fixed</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="0"
                    aria-label="Tax value"
                    className="tabular-nums"
                    {...form.register('taxValue')}
                  />
                </div>
                {form.formState.errors.taxValue && (
                  <p className="text-xs text-destructive">{form.formState.errors.taxValue.message}</p>
                )}
              </div>

              <div className="border-t pt-3" data-numeric>
                <SummaryRow label="Subtotal" value={formatCurrency(totals.subtotal, form.getValues('currency'))} />
                {totals.itemDiscounts > 0 && (
                  <SummaryRow
                    label="Item discounts"
                    value={`− ${formatCurrency(totals.itemDiscounts, form.getValues('currency'))}`}
                  />
                )}
                {totals.invoiceDiscount > 0 && (
                  <SummaryRow
                    label="Invoice discount"
                    value={`− ${formatCurrency(totals.invoiceDiscount, form.getValues('currency'))}`}
                  />
                )}
                <SummaryRow label="Taxable amount" value={formatCurrency(totals.taxableAmount, form.getValues('currency'))} />
                <SummaryRow label="Tax" value={formatCurrency(totals.taxAmount, form.getValues('currency'))} />
                <div className="my-2 border-t" />
                <SummaryRow
                  label="Grand total"
                  value={formatCurrency(totals.total, form.getValues('currency'))}
                  className="text-base font-bold"
                  valueClassName="text-primary"
                />
              </div>

              {isEdit && recordedPayments.length > 0 && (
                <div className="rounded-lg bg-muted p-3 text-sm" data-numeric>
                  <SummaryRow label="Amount paid" value={formatCurrency(recordedPayments.reduce((s, p) => s + p.amount, 0), form.getValues('currency'))} />
                  <SummaryRow
                    label="Balance after save"
                    value={formatCurrency(Math.max(0, totals.total - recordedPayments.reduce((s, p) => s + p.amount, 0)), form.getValues('currency'))}
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground">
                <BadgeCheck className="h-3.5 w-3.5" />
                Totals recalculate instantly as you edit.
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" onClick={() => save(false)}>
                  <Save className="h-4 w-4" />
                  Save
                </Button>
                <Button type="button" onClick={() => save(true)}>
                  <Send className="h-4 w-4" />
                  Save & Send
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Quick client creation */}
      <ClientQuickDialog
        open={quickClientOpen}
        onOpenChange={setQuickClientOpen}
        onCreated={(client) => {
          form.setValue('clientId', client.id, { shouldValidate: true })
          toast.success(`${client.name} selected for this invoice`)
        }}
      />
    </div>
  )
}

/* ---------------------------- summary row -------------------------- */

function SummaryRow({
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
