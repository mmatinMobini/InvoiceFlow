import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Banknote,
  FileStack,
  Hourglass,
  OctagonAlert,
  Plus,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/shared/page-header'
import { PageTransition } from '@/components/shared/page-transition'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { ChartCard } from '@/components/charts/chart-card'
import { RevenueAreaChart } from '@/components/charts/revenue-area-chart'
import { MonthlyComparisonChart } from '@/components/charts/monthly-comparison-chart'
import { StatusDonutChart } from '@/components/charts/status-donut-chart'
import {
  useDashboardStats,
  useMonthlyRevenueSeries,
  useRecentPayments,
  useStatusDistribution,
} from '@/hooks/useAnalytics'
import { useInvoiceRows } from '@/hooks/useInvoiceRows'
import { useSettingsStore } from '@/store/settingsStore'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import { PAYMENT_METHOD_META } from '@/lib/constants'

/* ------------------------------------------------------------------ */
/*  Overview dashboard                                                 */
/* ------------------------------------------------------------------ */

export default function OverviewPage() {
  const navigate = useNavigate()
  const stats = useDashboardStats()
  const monthlySeries = useMonthlyRevenueSeries(12)
  const statusDistribution = useStatusDistribution()
  const recentPayments = useRecentPayments(5)
  const rows = useInvoiceRows()
  const defaultCurrency = useSettingsStore((s) => s.settings.defaultCurrency)

  const recentInvoices = [...rows]
    .sort((a, b) => b.invoice.updatedAt.localeCompare(a.invoice.updatedAt))
    .slice(0, 5)

  const clientName = (row: (typeof rows)[number]) =>
    row.client?.company ?? row.client?.name ?? 'Unknown client'

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="A live snapshot of your revenue, invoices and payments."
          actions={
            <Button onClick={() => navigate('/invoices/new')}>
              <Plus className="h-4 w-4" />
              New Invoice
            </Button>
          }
        />

        {/* Stat cards */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            index={0}
            label="Total Revenue"
            value={stats.totalRevenue}
            format={(v) => formatCurrency(v, defaultCurrency)}
            icon={Banknote}
            iconClassName="bg-success/10 text-success"
            delta={stats.revenueDelta}
            onClick={() => navigate('/payments')}
          />
          <StatCard
            index={1}
            label="Outstanding"
            value={stats.outstandingAmount}
            format={(v) => formatCurrency(v, defaultCurrency)}
            icon={Hourglass}
            iconClassName="bg-warning/10 text-warning"
            hint={`${stats.outstandingCount} open invoice${stats.outstandingCount === 1 ? '' : 's'}`}
            onClick={() => navigate('/invoices')}
          />
          <StatCard
            index={2}
            label="Overdue"
            value={stats.overdueAmount}
            format={(v) => formatCurrency(v, defaultCurrency)}
            icon={OctagonAlert}
            iconClassName="bg-destructive/10 text-destructive"
            hint={`${stats.overdueCount} invoice${stats.overdueCount === 1 ? '' : 's'} past due`}
            onClick={() => navigate('/invoices')}
          />
          <StatCard
            index={3}
            label="Paid Invoices"
            value={stats.paidCount}
            format={(v) => `${v}`}
            icon={FileStack}
            hint={`${stats.draftCount} draft${stats.draftCount === 1 ? '' : 's'} · ${stats.clientCount} client${stats.clientCount === 1 ? '' : 's'}`}
            onClick={() => navigate('/invoices')}
          />
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-3">
          <ChartCard
            className="lg:col-span-2"
            title="Revenue Overview"
            description="Payments received per month, last 12 months"
            delay={0.1}
          >
            <RevenueAreaChart data={monthlySeries} />
          </ChartCard>
          <ChartCard
            title="Invoice Status"
            description="Distribution across all invoices"
            delay={0.15}
          >
            <StatusDonutChart slices={statusDistribution} />
          </ChartCard>
        </div>

        <ChartCard
          title="Monthly Revenue Comparison"
          description="This year vs the same month last year"
          delay={0.2}
        >
          <MonthlyComparisonChart data={monthlySeries} />
        </ChartCard>

        {/* Recent activity */}
        <div className="grid gap-4 lg:grid-cols-2">
          <RecentInvoicesCard
            rows={recentInvoices}
            clientName={clientName}
            onViewAll={() => navigate('/invoices')}
            onOpen={(id) => navigate(`/invoices/${id}`)}
          />
          <RecentPaymentsCard
            payments={recentPayments}
            onViewAll={() => navigate('/payments')}
          />
        </div>
      </div>
    </PageTransition>
  )
}

/* ------------------------- Recent invoices ------------------------ */

function RecentInvoicesCard({
  rows,
  clientName,
  onViewAll,
  onOpen,
}: {
  rows: import('@/hooks/useInvoiceRows').InvoiceRow[]
  clientName: (row: import('@/hooks/useInvoiceRows').InvoiceRow) => string
  onViewAll: () => void
  onOpen: (id: string) => void
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Recent Invoices</CardTitle>
        <Button variant="ghost" size="sm" onClick={onViewAll} className="gap-1 text-muted-foreground">
          View all
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            No invoices yet — create your first one.
          </p>
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li key={row.invoice.id}>
                <button
                  onClick={() => onOpen(row.invoice.id)}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/40"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[10px] font-semibold text-primary">
                    {initials(clientName(row))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {row.invoice.number} · {clientName(row)}
                    </span>
                    <span className="block text-xs text-muted-foreground" data-numeric>
                      Issued {formatDate(row.invoice.issueDate)}
                    </span>
                  </span>
                  <span className="hidden sm:block">
                    <StatusBadge status={row.displayStatus} />
                  </span>
                  <span className="ml-2 text-sm font-semibold tabular-nums">
                    {formatCurrency(row.totals.total, row.invoice.currency)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/* ------------------------- Recent payments ------------------------ */

function RecentPaymentsCard({
  payments,
  onViewAll,
}: {
  payments: import('@/types').Payment[]
  onViewAll: () => void
}) {
  const rows = useInvoiceRows()
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Recent Payments</CardTitle>
        <Button variant="ghost" size="sm" onClick={onViewAll} className="gap-1 text-muted-foreground">
          View all
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        {payments.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <ul className="divide-y">
            {payments.map((payment) => {
              const invoice = rows.find((r) => r.invoice.id === payment.invoiceId)?.invoice
              return (
                <li key={payment.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-success/10 text-success">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium" data-numeric>
                      {invoice?.number ?? 'Unknown invoice'}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {PAYMENT_METHOD_META[payment.method].label} · {formatDate(payment.date)}
                    </span>
                  </span>
                  <span className="ml-2 text-sm font-semibold text-success tabular-nums">
                    +{formatCurrency(payment.amount, invoice?.currency ?? 'USD')}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
