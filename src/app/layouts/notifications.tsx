import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  CheckCheck,
  Clock,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useInvoiceRows } from '@/hooks/useInvoiceRows'
import { useRecentPayments } from '@/hooks/useAnalytics'
import { useUiStore } from '@/store/uiStore'
import { formatDate, formatCurrency } from '@/lib/utils'
import { daysUntilDue } from '@/lib/status'
import { cn } from '@/lib/utils'
import type { CurrencyCode } from '@/types'

interface Notification {
  id: string
  icon: typeof Bell
  iconClass: string
  title: string
  description: string
  date: string
  to: string
}

/** Derived, always-current notifications — never persisted, never stale. */
export function NotificationsMenu() {
  const navigate = useNavigate()
  const rows = useInvoiceRows()
  const recentPayments = useRecentPayments(10)
  const notificationsReadAt = useUiStore((s) => s.notificationsReadAt)
  const markRead = useUiStore((s) => s.markNotificationsRead)
  const [open, setOpen] = useState(false)

  const notifications = useMemo<Notification[]>(() => {
    const items: Notification[] = []

    for (const row of rows) {
      if (row.displayStatus === 'overdue') {
        const days = Math.abs(daysUntilDue(row.invoice.dueDate))
        items.push({
          id: `overdue-${row.invoice.id}`,
          icon: AlertCircle,
          iconClass: 'text-destructive bg-destructive/10',
          title: `${row.invoice.number} is overdue`,
          description: `${row.client?.company ?? row.client?.name ?? 'Unknown client'} — ${formatCurrency(row.totals.balanceDue, row.invoice.currency)} overdue by ${days} day${days === 1 ? '' : 's'}`,
          date: row.invoice.dueDate,
          to: `/invoices/${row.invoice.id}`,
        })
      } else if (row.displayStatus === 'sent' || row.displayStatus === 'partially_paid') {
        const days = daysUntilDue(row.invoice.dueDate)
        if (days >= 0 && days <= 7) {
          items.push({
            id: `due-${row.invoice.id}`,
            icon: Clock,
            iconClass: 'text-warning bg-warning/10',
            title: `${row.invoice.number} due soon`,
            description: `${row.client?.company ?? row.client?.name ?? 'Unknown client'} — due in ${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'}`}`,
            date: row.invoice.dueDate,
            to: `/invoices/${row.invoice.id}`,
          })
        }
      }
    }

    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    const weekAgoISO = weekAgo.toISOString().slice(0, 10)
    for (const payment of recentPayments) {
      if (payment.date >= weekAgoISO) {
        const invoice = rows.find((r) => r.invoice.id === payment.invoiceId)?.invoice
        items.push({
          id: `payment-${payment.id}`,
          icon: Wallet,
          iconClass: 'text-success bg-success/10',
          title: 'Payment received',
          description: `${formatCurrency(payment.amount, (invoice?.currency ?? 'USD') as CurrencyCode)} on ${invoice?.number ?? 'invoice'}`,
          date: payment.date,
          to: invoice ? `/invoices/${invoice.id}` : '/payments',
        })
      }
    }

    return items
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 9)
  }, [rows, recentPayments])

  const unreadCount = notifications.filter((n) => n.date > (notificationsReadAt ?? '')).length

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-[18px] w-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <DropdownMenuLabel className="p-0 text-sm font-semibold">
            Notifications
          </DropdownMenuLabel>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs text-muted-foreground"
              onClick={markRead}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
        </div>
        {notifications.length === 0 ? (
          <div className="px-3 pb-6 pt-2 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <Bell className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">You're all caught up</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Overdue invoices and payments will appear here.
            </p>
          </div>
        ) : (
          <ScrollArea className="max-h-[360px]">
            <div className="divide-y">
              {notifications.map((n) => {
                const unread = n.date > (notificationsReadAt ?? '')
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      setOpen(false)
                      navigate(n.to)
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 px-3 py-3 text-left transition-colors hover:bg-accent',
                      unread && 'bg-accent/40',
                    )}
                  >
                    <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', n.iconClass)}>
                      <n.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-snug">{n.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {n.description}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted-foreground/80" data-numeric>
                        {formatDate(n.date)}
                      </span>
                    </span>
                    {unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  </button>
                )
              })}
            </div>
          </ScrollArea>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
