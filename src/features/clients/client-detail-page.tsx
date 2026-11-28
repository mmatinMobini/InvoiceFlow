import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Banknote,
  Building2,
  Hourglass,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageTransition } from '@/components/shared/page-transition'
import { StatusBadge } from '@/components/shared/status-badge'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ClientDialog } from '@/features/clients/client-dialog'
import { useClientStats } from '@/features/clients/use-client-stats'
import { useInvoiceRows } from '@/hooks/useInvoiceRows'
import { useClientStore } from '@/store/clientStore'
import { deleteClientGuarded } from '@/store/coordination'
import { toast } from 'sonner'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import type { CurrencyCode } from '@/types'

export default function ClientDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const clients = useClientStore((s) => s.clients)
  const client = clients.find((c) => c.id === id)
  const rows = useInvoiceRows()
  const stats = useClientStats()

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (!client) {
    return (
      <PageTransition>
        <EmptyState
          icon={Building2}
          title="Client not found"
          description="This client may have been removed."
          action={<Button onClick={() => navigate('/clients')}>Back to clients</Button>}
        />
      </PageTransition>
    )
  }

  const clientRows = rows
    .filter((r) => r.invoice.clientId === client.id)
    .sort((a, b) => b.invoice.issueDate.localeCompare(a.invoice.issueDate))

  const stat = stats.get(client.id)
  const currency: CurrencyCode = stat?.currency ?? 'USD'
  const displayName = client.company ?? client.name

  return (
    <PageTransition>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/clients')}
            aria-label="Back to clients"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-lg font-bold text-primary">
            {initials(displayName)}
          </span>
          <div className="mr-auto min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{displayName}</h1>
            <p className="text-sm text-muted-foreground">
              {client.company ? client.name : client.email} · client since {formatDate(client.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate(`/invoices/new`)}>
              <Plus className="h-4 w-4" />
              New Invoice
            </Button>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            <Button
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Invoices</p>
              <ReceiptText className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums">{stat?.invoiceCount ?? 0}</p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Total Billed</p>
              <Banknote className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatCurrency(stat?.billed ?? 0, currency)}
            </p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Paid</p>
              <Banknote className="h-4 w-4 text-success" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-success">
              {formatCurrency(stat?.paid ?? 0, currency)}
            </p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Outstanding</p>
              <Hourglass className="h-4 w-4 text-warning" />
            </div>
            <p
              className={
                (stat?.outstanding ?? 0) > 0
                  ? 'mt-1 text-2xl font-bold tabular-nums text-warning'
                  : 'mt-1 text-2xl font-bold tabular-nums'
              }
            >
              {formatCurrency(stat?.outstanding ?? 0, currency)}
            </p>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Contact card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <a href={`mailto:${client.email}`} className="text-primary hover:underline">
                  {client.email}
                </a>
              </div>
              {client.phone && (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>{client.phone}</span>
                </div>
              )}
              {(client.address || client.city || client.country) && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="whitespace-pre-line">
                    {[client.address, client.city, client.country].filter(Boolean).join('\n')}
                  </span>
                </div>
              )}
              {client.taxId && (
                <p className="text-xs text-muted-foreground">Tax ID: {client.taxId}</p>
              )}
              {client.notes && (
                <p className="whitespace-pre-line rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                  {client.notes}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Invoice history */}
          <Card className="lg:col-span-2 overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">Invoice history</CardTitle>
            </CardHeader>
            {clientRows.length === 0 ? (
              <CardContent>
                <EmptyState
                  icon={ReceiptText}
                  illustration={false}
                  className="py-10"
                  title="No invoices yet"
                  description={`Create the first invoice for ${displayName}.`}
                  action={
                    <Button onClick={() => navigate('/invoices/new')}>
                      <Plus className="h-4 w-4" />
                      New Invoice
                    </Button>
                  }
                />
              </CardContent>
            ) : (
              <ul className="divide-y">
                {clientRows.map((row) => (
                  <li key={row.invoice.id}>
                    <button
                      onClick={() => navigate(`/invoices/${row.invoice.id}`)}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium tabular-nums">{row.invoice.number}</p>
                        <p className="text-xs text-muted-foreground" data-numeric>
                          Issued {formatDate(row.invoice.issueDate)} · Due {formatDate(row.invoice.dueDate)}
                        </p>
                      </div>
                      <StatusBadge status={row.displayStatus} />
                      <div className="w-28 text-right" data-numeric>
                        <p className="font-semibold tabular-nums">
                          {formatCurrency(row.totals.total, row.invoice.currency)}
                        </p>
                        {row.totals.balanceDue > 0 && row.displayStatus !== 'draft' && row.displayStatus !== 'cancelled' && (
                          <p className="text-xs text-warning tabular-nums">
                            {formatCurrency(row.totals.balanceDue, row.invoice.currency)} due
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <ClientDialog open={editOpen} onOpenChange={setEditOpen} client={client} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${displayName}?`}
        description={
          clientRows.length > 0
            ? 'This client has invoices attached and cannot be deleted until those invoices are removed.'
            : 'This permanently removes the client. This action cannot be undone.'
        }
        confirmLabel="Delete client"
        onConfirm={() => {
          const result = deleteClientGuarded(client.id)
          if (!result.ok) {
            toast.error('Cannot delete client', { description: result.reason })
            return
          }
          toast.success(`${displayName} deleted`)
          navigate('/clients')
        }}
      />
    </PageTransition>
  )
}
