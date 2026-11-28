import { useMemo } from 'react'
import { format, isAfter, parseISO, startOfMonth, subDays, subMonths, subYears } from 'date-fns'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { useInvoiceRows } from '@/hooks/useInvoiceRows'
import type { DateRange, DisplayInvoiceStatus, Payment } from '@/types'

/* ------------------------------------------------------------------ */
/*  Derived business metrics — computed from stores, never hardcoded.  */
/* ------------------------------------------------------------------ */

export interface DashboardStats {
  totalRevenue: number
  revenueDelta: number | null
  outstandingAmount: number
  outstandingCount: number
  overdueAmount: number
  overdueCount: number
  paidCount: number
  draftCount: number
  clientCount: number
}

const ACTIVE_STATUSES: DisplayInvoiceStatus[] = ['sent', 'partially_paid', 'overdue']

export function useDashboardStats(): DashboardStats {
  const rows = useInvoiceRows()
  const payments = usePaymentStore((s) => s.payments)
  const clientCount = useClientStore((s) => s.clients.length)

  return useMemo(() => {
    const now = new Date()
    const windowStart = subDays(now, 30)
    const prevStart = subDays(now, 60)

    let totalRevenue = 0
    let recentRevenue = 0
    let previousRevenue = 0

    for (const payment of payments) {
      totalRevenue += payment.amount
      const date = parseISO(payment.date)
      if (!Number.isNaN(date.getTime())) {
        if (isAfter(date, windowStart)) recentRevenue += payment.amount
        else if (isAfter(date, prevStart)) previousRevenue += payment.amount
      }
    }

    let outstandingAmount = 0
    let outstandingCount = 0
    let overdueAmount = 0
    let overdueCount = 0
    let paidCount = 0
    let draftCount = 0

    for (const row of rows) {
      switch (row.displayStatus) {
        case 'sent':
        case 'partially_paid':
        case 'overdue':
          outstandingAmount += row.totals.balanceDue
          outstandingCount += 1
          if (row.displayStatus === 'overdue') {
            overdueAmount += row.totals.balanceDue
            overdueCount += 1
          }
          break
        case 'paid':
          paidCount += 1
          break
        case 'draft':
          draftCount += 1
          break
        default:
          break
      }
    }

    const delta =
      previousRevenue === 0
        ? recentRevenue === 0
          ? 0
          : null
        : ((recentRevenue - previousRevenue) / previousRevenue) * 100

    return {
      totalRevenue,
      revenueDelta: delta,
      outstandingAmount,
      outstandingCount,
      overdueAmount,
      overdueCount,
      paidCount,
      draftCount,
      clientCount,
    }
  }, [rows, payments, clientCount])
}

/* --------------------------- Time series -------------------------- */

export interface MonthlyPoint {
  key: string // e.g. "Nov"
  month: string // e.g. "2026-11"
  revenue: number
  previous: number
  invoiceCount: number
}

const monthKeyOf = (date: Date) => format(date, 'yyyy-MM')

/**
 * Payments grouped by month for the last `months` months, plus the
 * previous-year value for each month (for comparison bars).
 */
export function useMonthlyRevenueSeries(months = 12): MonthlyPoint[] {
  const payments = usePaymentStore((s) => s.payments)
  const invoices = useInvoiceStore((s) => s.invoices)

  return useMemo(() => {
    const now = new Date()
    const buckets: MonthlyPoint[] = []
    const index = new Map<string, number>()

    for (let i = months - 1; i >= 0; i--) {
      const monthDate = startOfMonth(subMonths(now, i))
      const key = monthKeyOf(monthDate)
      index.set(key, buckets.length)
      buckets.push({
        key: format(monthDate, 'MMM'),
        month: key,
        revenue: 0,
        previous: 0,
        invoiceCount: 0,
      })
    }

    for (const payment of payments) {
      const date = parseISO(payment.date)
      if (Number.isNaN(date.getTime())) continue
      const idx = index.get(monthKeyOf(date))
      if (idx !== undefined) buckets[idx].revenue += payment.amount
      // Same payment, one year earlier bucket (comparison series).
      const prevIdx = index.get(monthKeyOf(subYears(date, 1)))
      if (prevIdx !== undefined) buckets[prevIdx].previous += payment.amount
    }

    for (const invoice of invoices) {
      const date = parseISO(invoice.issueDate)
      if (Number.isNaN(date.getTime())) continue
      const idx = index.get(monthKeyOf(date))
      if (idx !== undefined) buckets[idx].invoiceCount += 1
    }

    return buckets.map((b) => ({
      ...b,
      revenue: Math.round(b.revenue),
      previous: Math.round(b.previous),
    }))
  }, [payments, invoices, months])
}

/* ------------------------ Status distribution --------------------- */

export interface StatusSlice {
  status: DisplayInvoiceStatus
  count: number
  amount: number
}

export function useStatusDistribution(): StatusSlice[] {
  const rows = useInvoiceRows()
  return useMemo(() => {
    const map = new Map<DisplayInvoiceStatus, StatusSlice>()
    for (const row of rows) {
      const slice = map.get(row.displayStatus) ?? {
        status: row.displayStatus,
        count: 0,
        amount: 0,
      }
      slice.count += 1
      slice.amount += row.totals.total
      map.set(row.displayStatus, slice)
    }
    const order: DisplayInvoiceStatus[] = [
      'paid',
      'partially_paid',
      'overdue',
      'sent',
      'draft',
      'cancelled',
    ]
    return order.filter((s) => map.has(s)).map((s) => map.get(s)!)
  }, [rows])
}

/* ------------------------------ Reports --------------------------- */

/** Inclusive ISO-date range check (yyyy-MM-dd compares lexicographically). */
function inRange(dateISO: string, range?: DateRange): boolean {
  if (!range?.from && !range?.to) return true
  if (range.from && dateISO < range.from) return false
  if (range.to && dateISO > range.to) return false
  return true
}

export interface ReportData {
  totalRevenue: number
  paymentCount: number
  outstandingAmount: number
  overdueAmount: number
  invoiceCount: number
  paidCount: number
  unpaidCount: number
  revenueByMonth: { key: string; revenue: number }[]
  revenueByClient: { name: string; revenue: number }[]
  paymentTrend: { key: string; amount: number }[]
  statusCounts: { status: DisplayInvoiceStatus; count: number }[]
}

/** All report aggregates for a (possibly empty) date range. */
export function useReportData(range?: DateRange): ReportData {
  const rows = useInvoiceRows()
  const payments = usePaymentStore((s) => s.payments)

  return useMemo(() => {
    const filteredPayments = payments.filter((p) => inRange(p.date, range))
    const filteredRows = rows.filter((r) => inRange(r.invoice.issueDate, range))

    const totalRevenue = filteredPayments.reduce((sum, p) => sum + p.amount, 0)

    // Revenue by month within the range
    const monthMap = new Map<string, number>()
    for (const p of filteredPayments) {
      const date = parseISO(p.date)
      if (Number.isNaN(date.getTime())) continue
      const key = monthKeyOf(date)
      monthMap.set(key, (monthMap.get(key) ?? 0) + p.amount)
    }
    const revenueByMonth = [...monthMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, revenue]) => ({
        key: format(parseISO(`${month}-01`), 'MMM yy'),
        revenue: Math.round(revenue),
      }))

    // Revenue by client (payments joined through invoices)
    const invoiceClient = new Map(
      rows.map((r) => [r.invoice.id, r.client?.name ?? r.invoice.number]),
    )
    const clientMap = new Map<string, number>()
    for (const p of filteredPayments) {
      const label = invoiceClient.get(p.invoiceId) ?? 'Unknown'
      clientMap.set(label, (clientMap.get(label) ?? 0) + p.amount)
    }
    const revenueByClient = [...clientMap.entries()]
      .map(([name, revenue]) => ({ name, revenue: Math.round(revenue) }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8)

    // Payment trend over time
    const trendMap = new Map<string, number>()
    for (const p of filteredPayments) {
      const date = parseISO(p.date)
      if (Number.isNaN(date.getTime())) continue
      const key = monthKeyOf(date)
      trendMap.set(key, (trendMap.get(key) ?? 0) + p.amount)
    }
    const paymentTrend = [...trendMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, amount]) => ({
        key: format(parseISO(`${month}-01`), 'MMM yy'),
        amount: Math.round(amount),
      }))

    let outstandingAmount = 0
    let overdueAmount = 0
    let paidCount = 0
    const statusMap = new Map<DisplayInvoiceStatus, number>()
    for (const row of filteredRows) {
      statusMap.set(row.displayStatus, (statusMap.get(row.displayStatus) ?? 0) + 1)
      if (ACTIVE_STATUSES.includes(row.displayStatus)) {
        outstandingAmount += row.totals.balanceDue
      }
      if (row.displayStatus === 'overdue') overdueAmount += row.totals.balanceDue
      if (row.displayStatus === 'paid') paidCount += 1
    }

    return {
      totalRevenue,
      paymentCount: filteredPayments.length,
      outstandingAmount,
      overdueAmount,
      invoiceCount: filteredRows.length,
      paidCount,
      unpaidCount: filteredRows.length - paidCount,
      revenueByMonth,
      revenueByClient,
      paymentTrend,
      statusCounts: [...statusMap.entries()].map(([status, count]) => ({ status, count })),
    }
  }, [rows, payments, range])
}

/** Payments for the recent activity feeds. */
export function useRecentPayments(limit = 5): Payment[] {
  const payments = usePaymentStore((s) => s.payments)
  return useMemo(
    () =>
      [...payments]
        .sort(
          (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
        )
        .slice(0, limit),
    [payments, limit],
  )
}
