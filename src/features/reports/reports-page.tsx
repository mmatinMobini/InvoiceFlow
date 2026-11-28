import { useMemo, useState } from 'react'
import { subDays, subMonths, startOfYear, format } from 'date-fns'
import { CalendarRange, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { PageTransition } from '@/components/shared/page-transition'
import { AnimatedNumber } from '@/components/shared/animated-number'
import { ChartCard } from '@/components/charts/chart-card'
import { RevenueAreaChart } from '@/components/charts/revenue-area-chart'
import { ClientRevenueChart } from '@/components/charts/client-revenue-chart'
import { PaymentTrendChart } from '@/components/charts/payment-trend-chart'
import { useReportData } from '@/hooks/useAnalytics'
import { useSettingsStore } from '@/store/settingsStore'
import { formatCurrency, cn } from '@/lib/utils'
import { INVOICE_STATUS_META } from '@/lib/constants'
import type { DateRange } from '@/types'

/* ---------------------------- presets ----------------------------- */

export type RangePreset =
  | '7d'
  | '30d'
  | '3m'
  | '6m'
  | 'year'
  | 'custom'
  | 'all'

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '3m', label: 'Last 3 Months' },
  { value: '6m', label: 'Last 6 Months' },
  { value: 'year', label: 'This Year' },
  { value: 'custom', label: 'Custom Range' },
  { value: 'all', label: 'All Time' },
]

function presetToRange(preset: RangePreset, custom: DateRange): DateRange {
  const today = new Date()
  const iso = (d: Date) => format(d, 'yyyy-MM-dd')
  switch (preset) {
    case '7d':
      return { from: iso(subDays(today, 7)), to: iso(today) }
    case '30d':
      return { from: iso(subDays(today, 30)), to: iso(today) }
    case '3m':
      return { from: iso(subMonths(today, 3)), to: iso(today) }
    case '6m':
      return { from: iso(subMonths(today, 6)), to: iso(today) }
    case 'year':
      return { from: iso(startOfYear(today)), to: iso(today) }
    case 'custom':
      return custom
    case 'all':
    default:
      return {}
  }
}

/* ------------------------------ page ------------------------------ */

export default function ReportsPage() {
  const defaultCurrency = useSettingsStore((s) => s.settings.defaultCurrency)
  const [preset, setPreset] = useState<RangePreset>('30d')
  const [custom, setCustom] = useState<DateRange>({})

  const range = useMemo(() => presetToRange(preset, custom), [preset, custom])
  const report = useReportData(range)

  const money = (v: number) => formatCurrency(v, defaultCurrency)
  const hasData =
    report.totalRevenue > 0 || report.invoiceCount > 0 || report.paymentCount > 0

  const maxClientRevenue = Math.max(1, ...report.revenueByClient.map((c) => c.revenue))

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          title="Reports & Analytics"
          description="Understand revenue, payment trends and client concentration — computed live from your data."
        />

        {/* Range controls */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 self-start">
            {PRESETS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPreset(p.value)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-all',
                  preset === p.value
                    ? 'bg-background text-foreground shadow-soft'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                aria-pressed={preset === p.value}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-end gap-3 lg:ml-auto">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">From</Label>
                <DatePicker
                  value={custom.from}
                  onChange={(v) => setCustom((c) => ({ ...c, from: v || undefined }))}
                  placeholder="Start date"
                  disabledBefore={undefined}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">To</Label>
                <DatePicker
                  value={custom.to}
                  onChange={(v) => setCustom((c) => ({ ...c, to: v || undefined }))}
                  placeholder="End date"
                  disabledBefore={custom.from}
                />
              </div>
              {(custom.from || custom.to) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCustom({})}
                  className="text-muted-foreground"
                >
                  Clear
                </Button>
              )}
            </div>
          )}
        </div>

        {!hasData ? (
          <Card>
            <EmptyState
              icon={TrendingUp}
              title="No activity in this period"
              description="There are no payments or invoices in the selected date range. Try a wider range."
              action={
                <Button variant="outline" onClick={() => setPreset('all')}>
                  View all time
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard label="Total Revenue" value={report.totalRevenue} format={money} accent="text-success" />
              <SummaryCard label="Outstanding" value={report.outstandingAmount} format={money} accent="text-warning" />
              <SummaryCard label="Overdue Amount" value={report.overdueAmount} format={money} accent="text-destructive" />
              <SummaryCard
                label="Avg. Payment"
                value={report.paymentCount > 0 ? report.totalRevenue / report.paymentCount : 0}
                format={money}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <ChartCard className="lg:col-span-2" title="Revenue by Month" description="Payments received in the selected period">
                {report.revenueByMonth.length >= 2 ? (
                  <RevenueAreaChart
                    data={report.revenueByMonth.map((m) => ({
                      key: m.key,
                      month: m.key,
                      revenue: m.revenue,
                      previous: 0,
                      invoiceCount: 0,
                    }))}
                  />
                ) : (
                  <EmptyChart label="Not enough months in range for a trend" />
                )}
              </ChartCard>

              <ChartCard title="Paid vs Unpaid" description="Invoices issued in this period">
                <PaidVsUnpaid paid={report.paidCount} unpaid={report.unpaidCount} />
              </ChartCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Revenue by Client" description="Top clients by payments received">
                {report.revenueByClient.length > 0 ? (
                  <ClientRevenueChart data={report.revenueByClient} height={Math.max(220, report.revenueByClient.length * 44)} />
                ) : (
                  <EmptyChart label="No payments in this period" />
                )}
              </ChartCard>

              <ChartCard title="Payment Trends" description="Payment volume over time">
                {report.paymentTrend.length > 0 ? (
                  <PaymentTrendChart data={report.paymentTrend} />
                ) : (
                  <EmptyChart label="No payments in this period" />
                )}
              </ChartCard>
            </div>

            {/* Client breakdown table */}
            {report.revenueByClient.length > 0 && (
              <ChartCard title="Client Breakdown" description="Share of revenue per client">
                <ul className="space-y-3">
                  {report.revenueByClient.map((client) => {
                    const share = report.totalRevenue > 0 ? (client.revenue / report.totalRevenue) * 100 : 0
                    return (
                      <li key={client.name} className="flex items-center gap-4 text-sm">
                        <span className="w-44 shrink-0 truncate font-medium">{client.name}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary/80 transition-[width] duration-700"
                            style={{ width: `${(client.revenue / maxClientRevenue) * 100}%` }}
                          />
                        </div>
                        <span className="w-24 text-right font-semibold tabular-nums">
                          {formatCurrency(client.revenue, defaultCurrency)}
                        </span>
                        <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                          {share.toFixed(1)}%
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </ChartCard>
            )}

            {/* Invoice statuses in range */}
            {report.statusCounts.length > 0 && (
              <ChartCard title="Invoice Status" description="Invoices issued in this period, by status">
                <div className="flex flex-wrap gap-2">
                  {report.statusCounts.map(({ status, count }) => (
                    <span
                      key={status}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium',
                        INVOICE_STATUS_META[status].badgeClass,
                      )}
                    >
                      <span className={cn('h-2 w-2 rounded-full', INVOICE_STATUS_META[status].dot)} />
                      {INVOICE_STATUS_META[status].label}
                      <span className="tabular-nums opacity-70">· {count}</span>
                    </span>
                  ))}
                </div>
              </ChartCard>
            )}
          </>
        )}

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarRange className="h-3.5 w-3.5" />
          {range.from || range.to
            ? `Showing ${range.from ?? '…'} to ${range.to ?? '…'}`
            : 'Showing all time'}
        </div>
      </div>
    </PageTransition>
  )
}

/* --------------------------- sub-components ------------------------ */

function SummaryCard({
  label,
  value,
  format,
  accent,
}: {
  label: string
  value: number
  format: (v: number) => string
  accent?: string
}) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className={cn('mt-1.5 text-2xl font-bold tracking-tight tabular-nums', accent)}>
        <AnimatedNumber value={value} format={format} />
      </p>
    </Card>
  )
}

function PaidVsUnpaid({ paid, unpaid }: { paid: number; unpaid: number }) {
  const total = paid + unpaid
  const paidPct = total > 0 ? (paid / total) * 100 : 0
  return (
    <div className="flex h-full flex-col justify-center gap-4">
      <div className="flex items-end justify-center gap-10 py-2">
        <div className="text-center">
          <p className="text-3xl font-bold tabular-nums text-success">{paid}</p>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Paid</p>
        </div>
        <div className="text-3xl font-light text-muted-foreground/40">vs</div>
        <div className="text-center">
          <p className="text-3xl font-bold tabular-nums text-warning">{unpaid}</p>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Unpaid</p>
        </div>
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
          <span>Collection rate</span>
          <span className="font-semibold text-foreground tabular-nums">{paidPct.toFixed(0)}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-warning/30">
          <div
            className="h-full rounded-full bg-success transition-[width] duration-700"
            style={{ width: `${paidPct}%` }}
          />
        </div>
      </div>
    </div>
  )
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
      {label}
    </div>
  )
}
