import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CornerDownLeft,
  FileText,
  Search,
  Users,
  Wallet,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { useUiStore } from '@/store/uiStore'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import { cn } from '@/lib/utils'
import type { CurrencyCode } from '@/types'

interface SearchResult {
  id: string
  type: 'invoice' | 'client' | 'payment'
  title: string
  subtitle: string
  to: string
}

const TYPE_META = {
  invoice: { label: 'Invoices', icon: FileText },
  client: { label: 'Clients', icon: Users },
  payment: { label: 'Payments', icon: Wallet },
} as const

/**
 * Global search (⌘K / Ctrl+K) across invoices, clients and payments
 * with full keyboard navigation.
 */
export function GlobalSearch() {
  const open = useUiStore((s) => s.searchOpen)
  const setOpen = useUiStore((s) => s.setSearchOpen)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const invoices = useInvoiceStore((s) => s.invoices)
  const clients = useClientStore((s) => s.clients)
  const payments = usePaymentStore((s) => s.payments)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!useUiStore.getState().searchOpen)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setOpen])

  useEffect(() => {
    if (open) {
      setQuery('')
      setCursor(0)
      // Focus after the dialog mounts.
      window.setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase()
    const limit = q ? 6 : 4
    const out: SearchResult[] = []

    const clientNameOf = (clientId: string) =>
      clients.find((c) => c.id === clientId)?.company ??
      clients.find((c) => c.id === clientId)?.name ??
      'Unknown client'

    const filteredInvoices = invoices
      .filter((inv) => {
        if (!q) return true
        return (
          inv.number.toLowerCase().includes(q) ||
          clientNameOf(inv.clientId).toLowerCase().includes(q)
        )
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)

    for (const inv of filteredInvoices) {
      out.push({
        id: inv.id,
        type: 'invoice',
        title: inv.number,
        subtitle: `${clientNameOf(inv.clientId)} · ${formatDate(inv.issueDate)}`,
        to: `/invoices/${inv.id}`,
      })
    }

    const filteredClients = clients
      .filter((c) => {
        if (!q) return true
        return (
          c.name.toLowerCase().includes(q) ||
          (c.company?.toLowerCase().includes(q) ?? false) ||
          c.email.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, limit)

    for (const c of filteredClients) {
      out.push({
        id: c.id,
        type: 'client',
        title: c.company ?? c.name,
        subtitle: c.company ? c.name : c.email,
        to: `/clients/${c.id}`,
      })
    }

    if (q) {
      const filteredPayments = payments
        .filter((p) => {
          const invoice = invoices.find((inv) => inv.id === p.invoiceId)
          return (
            (invoice?.number.toLowerCase().includes(q) ?? false) ||
            String(p.amount).includes(q) ||
            (p.reference?.toLowerCase().includes(q) ?? false)
          )
        })
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, limit)

      for (const p of filteredPayments) {
        const invoice = invoices.find((inv) => inv.id === p.invoiceId)
        out.push({
          id: p.id,
          type: 'payment',
          title: `${formatCurrency(p.amount, (invoice?.currency ?? 'USD') as CurrencyCode)}`,
          subtitle: `${invoice?.number ?? 'Invoice'} · ${formatDate(p.date)}`,
          to: invoice ? `/invoices/${invoice.id}` : '/payments',
        })
      }
    }

    return out
  }, [query, invoices, clients, payments])

  useEffect(() => setCursor(0), [results.length])

  const grouped = useMemo(() => {
    const groups: SearchResult['type'][] = ['invoice', 'client', 'payment']
    return groups
      .map((type) => ({
        type,
        items: results.filter((r) => r.type === type),
      }))
      .filter((g) => g.items.length > 0)
  }, [results])

  const flat = useMemo(() => grouped.flatMap((g) => g.items), [grouped])

  const openResult = (result: SearchResult) => {
    setOpen(false)
    navigate(result.to)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, flat.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(c - 1, 0))
    } else if (e.key === 'Enter' && flat[cursor]) {
      e.preventDefault()
      openResult(flat[cursor])
    }
  }

  useEffect(() => {
    const node = listRef.current?.querySelector('[data-active="true"]')
    node?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  let runningIndex = -1

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search InvoiceFlow</DialogTitle>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search invoices, clients, payments…"
            className="h-12 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:border-0"
          />
          <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:block">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[360px] overflow-y-auto p-2">
          {flat.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <p className="text-sm font-medium">No results for “{query}”</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try an invoice number, client name or payment reference.
              </p>
            </div>
          ) : (
            grouped.map((group) => {
              const Icon = TYPE_META[group.type].icon
              return (
                <div key={group.type} className="mb-1">
                  <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                    {TYPE_META[group.type].label}
                  </p>
                  {group.items.map((result) => {
                    runningIndex += 1
                    const index = runningIndex
                    const active = index === cursor
                    return (
                      <button
                        key={result.id}
                        data-active={active}
                        onClick={() => openResult(result)}
                        onMouseEnter={() => setCursor(index)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors',
                          active && 'bg-accent text-accent-foreground',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold',
                            result.type === 'client'
                              ? 'bg-chart-2/10 text-chart-2'
                              : result.type === 'payment'
                                ? 'bg-success/10 text-success'
                                : 'bg-primary/10 text-primary',
                          )}
                        >
                          {result.type === 'client' ? (
                            initials(result.title)
                          ) : (
                            <Icon className="h-4 w-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{result.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {result.subtitle}
                          </span>
                        </span>
                        {active ? (
                          <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-40" />
                        )}
                      </button>
                    )
                  })}
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t px-4 py-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border bg-muted px-1 py-0.5 font-medium">↑↓</kbd> navigate
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border bg-muted px-1 py-0.5 font-medium">↵</kbd> open
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <kbd className="rounded border bg-muted px-1 py-0.5 font-medium">⌘K</kbd> toggle
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
