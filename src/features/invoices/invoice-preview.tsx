import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'
import { INVOICE_STATUS_META } from '@/lib/constants'
import { computeLineTotals } from '@/lib/calculations'
import type { Client, Invoice, InvoiceTotals, Payment, Settings } from '@/types'
import { cn } from '@/lib/utils'

export interface InvoicePreviewProps {
  invoice: Invoice
  client?: Client
  totals: InvoiceTotals
  payments: Payment[]
  settings: Settings
  className?: string
}

/**
 * Paper-style invoice document used for the on-screen preview.
 * Renders from the same data + calculation engine as the PDF, so the
 * two always match.
 */
export function InvoicePreview({
  invoice,
  client,
  totals,
  payments,
  settings,
  className,
}: InvoicePreviewProps) {
  const money = (v: number) => formatCurrency(v, invoice.currency)
  const statusMeta = INVOICE_STATUS_META[invoice.status]

  return (
    <div
      className={cn(
        'invoice-paper mx-auto w-full max-w-[820px] overflow-hidden rounded-xl border bg-white paper-shadow',
        className,
      )}
    >
      {/* Header band */}
      <div className="relative bg-gradient-to-r from-[#595bd6] to-[#7c5cd6] px-8 py-7 text-white">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              {settings.business.logo ? (
                <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg bg-white/95 p-1">
                  <img
                    src={settings.business.logo}
                    alt={`${settings.business.name} logo`}
                    className="h-full w-full object-contain"
                  />
                </span>
              ) : null}
              <div>
                <p className="text-lg font-bold leading-tight">
                  {settings.business.name || 'Your Business'}
                </p>
                <p className="text-xs text-white/75">{settings.business.email}</p>
              </div>
            </div>
            <div className="mt-3 whitespace-pre-line text-xs leading-relaxed text-white/80">
              {[settings.business.phone, settings.business.address].filter(Boolean).join('\n')}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-2xl font-bold tracking-wide">INVOICE</p>
            <p className="mt-1 text-sm font-medium tabular-nums">{invoice.number}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
              <span className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dot)} />
              {statusMeta.label}
            </span>
          </div>
        </div>
      </div>

      <div className="px-8 py-7">
        {/* Meta + bill to */}
        <div className="flex flex-col justify-between gap-6 sm:flex-row">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Bill To
            </p>
            <p className="mt-1.5 text-[15px] font-bold text-zinc-900">
              {client?.company ?? client?.name ?? 'Unknown client'}
            </p>
            {client?.company && client?.name && (
              <p className="text-sm text-zinc-500">Attn: {client.name}</p>
            )}
            <div className="mt-1 space-y-0.5 text-sm text-zinc-500">
              {client?.email && <p>{client.email}</p>}
              {client?.phone && <p>{client.phone}</p>}
              {client?.address && <p>{client.address}</p>}
              {client?.city && <p>{client.city}</p>}
              {client?.taxId && <p className="text-xs">Tax ID: {client.taxId}</p>}
            </div>
          </div>
          <div className="space-y-2 text-sm sm:text-right">
            <div className="sm:flex sm:justify-end sm:gap-8">
              <span className="text-zinc-400">Issue Date</span>
              <span className="font-semibold text-zinc-900 tabular-nums sm:w-32 sm:text-right">
                {formatDate(invoice.issueDate)}
              </span>
            </div>
            <div className="sm:flex sm:justify-end sm:gap-8">
              <span className="text-zinc-400">Due Date</span>
              <span className="font-semibold text-zinc-900 tabular-nums sm:w-32 sm:text-right">
                {formatDate(invoice.dueDate)}
              </span>
            </div>
            <div className="sm:flex sm:justify-end sm:gap-8">
              <span className="text-zinc-400">Currency</span>
              <span className="font-semibold text-zinc-900 sm:w-32 sm:text-right">
                {invoice.currency}
              </span>
            </div>
          </div>
        </div>

        {/* Items */}
        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b-2 border-zinc-200 text-[10px] uppercase tracking-wider text-zinc-400">
              <th className="pb-2 text-left font-bold">Description</th>
              <th className="pb-2 text-right font-bold">Qty</th>
              <th className="pb-2 text-right font-bold">Unit Price</th>
              <th className="pb-2 text-right font-bold">Discount</th>
              <th className="pb-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => {
              const line = computeLineTotals(item)
              return (
                <tr key={item.id} className="border-b border-zinc-100 align-top">
                  <td className="py-2.5 pr-4 text-zinc-800">{item.description}</td>
                  <td className="py-2.5 text-right tabular-nums text-zinc-600">
                    {formatNumber(item.quantity)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-zinc-600">
                    {money(item.unitPrice)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-zinc-600">
                    {item.discountValue > 0
                      ? item.discountType === 'percentage'
                        ? `${formatNumber(item.discountValue)}%`
                        : money(item.discountValue)
                      : '—'}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-zinc-900">
                    {money(line.lineNet)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-[320px] rounded-lg bg-zinc-50 p-4 text-sm">
            <TotalRow label="Subtotal" value={money(totals.subtotal)} />
            {totals.itemDiscounts > 0 && (
              <TotalRow label="Item discounts" value={`− ${money(totals.itemDiscounts)}`} />
            )}
            {totals.invoiceDiscount > 0 && (
              <TotalRow
                label={
                  invoice.discount?.type === 'percentage'
                    ? `Discount (${formatNumber(invoice.discount.value)}%)`
                    : 'Discount'
                }
                value={`− ${money(totals.invoiceDiscount)}`}
              />
            )}
            {totals.invoiceDiscount > 0 && (
              <TotalRow label="Taxable amount" value={money(totals.taxableAmount)} />
            )}
            {totals.taxAmount > 0 && (
              <TotalRow
                label={
                  invoice.tax?.type === 'percentage'
                    ? `Tax (${formatNumber(invoice.tax.value)}%)`
                    : 'Tax'
                }
                value={money(totals.taxAmount)}
              />
            )}
            <div className="my-2 border-t border-zinc-200" />
            <TotalRow
              label="Total"
              value={money(totals.total)}
              className="text-[15px] font-bold text-[#4340c0]"
            />
            {totals.paidAmount > 0 && (
              <TotalRow label="Amount Paid" value={money(totals.paidAmount)} className="text-emerald-600" />
            )}
            <TotalRow
              label="Balance Due"
              value={money(totals.balanceDue)}
              className={cn(
                'font-bold',
                totals.balanceDue > 0 ? 'text-red-600' : 'text-emerald-600',
              )}
            />
          </div>
        </div>

        {/* Payments */}
        {payments.length > 0 && (
          <div className="mt-7">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Payments Received
            </p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {[...payments]
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 6)
                .map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-4">
                    <span className="text-zinc-600">
                      {formatDate(payment.date)} ·{' '}
                      {PAYMENT_LABELS[payment.method] ?? 'Other'}
                      {payment.reference ? ` · ${payment.reference}` : ''}
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-600">
                      {money(payment.amount)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {/* Notes & terms */}
        {(invoice.notes || invoice.terms) && (
          <div className="mt-8 grid gap-6 border-t border-zinc-100 pt-5 sm:grid-cols-2">
            {invoice.notes && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Notes</p>
                <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-zinc-600">
                  {invoice.notes}
                </p>
              </div>
            )}
            {invoice.terms && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Terms</p>
                <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-zinc-600">
                  {invoice.terms}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-zinc-100 px-8 py-4 text-center text-[11px] text-zinc-400">
        {settings.business.name} · Generated with InvoiceFlow
      </div>
    </div>
  )
}

function TotalRow({
  label,
  value,
  className,
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div className={cn('flex items-center justify-between py-1', className)}>
      <span className="text-zinc-500">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  )
}

const PAYMENT_LABELS: Record<string, string> = {
  bank_transfer: 'Bank Transfer',
  cash: 'Cash',
  credit_card: 'Credit Card',
  other: 'Other',
}
