import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { PageTransition } from '@/components/shared/page-transition'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ClientDialog } from '@/features/clients/client-dialog'
import { useClientStats } from '@/features/clients/use-client-stats'
import { useClientStore } from '@/store/clientStore'
import { clientHasInvoices, deleteClientGuarded } from '@/store/coordination'
import { useDebounce } from '@/hooks/useDebounce'
import { formatCurrency, initials } from '@/lib/utils'
import type { Client, CurrencyCode } from '@/types'

export default function ClientsPage() {
  const navigate = useNavigate()
  const clients = useClientStore((s) => s.clients)
  const stats = useClientStats()

  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Client | null>(null)

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    return [...clients]
      .filter((c) => {
        if (!q) return true
        return (
          c.name.toLowerCase().includes(q) ||
          (c.company?.toLowerCase().includes(q) ?? false) ||
          c.email.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => (a.company ?? a.name).localeCompare(b.company ?? b.name))
  }, [clients, debouncedQuery])

  const handleDeleteConfirm = () => {
    if (!pendingDelete) return
    const result = deleteClientGuarded(pendingDelete.id)
    if (!result.ok) {
      toast.error('Cannot delete client', {
        description: result.reason,
      })
      return
    }
    toast.success(`${pendingDelete.company ?? pendingDelete.name} deleted`)
    setPendingDelete(null)
  }

  return (
    <PageTransition>
      <div className="space-y-5">
        <PageHeader
          title="Clients"
          description="People and companies you bill — with their revenue at a glance."
          actions={
            <Button
              onClick={() => {
                setEditingClient(null)
                setDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              New Client
            </Button>
          }
        />

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients…"
            aria-label="Search clients"
            className="pl-9"
          />
        </div>

        {clients.length === 0 ? (
          <Card>
            <EmptyState
              icon={Users}
              title="No clients yet"
              description="Add your first client to start creating invoices for them."
              action={
                <Button
                  onClick={() => {
                    setEditingClient(null)
                    setDialogOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add client
                </Button>
              }
            />
          </Card>
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={Search}
              illustration={false}
              title="No matching clients"
              description={`Nothing found for “${debouncedQuery}”.`}
            />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((client, index) => {
              const stat = stats.get(client.id)
              const currency: CurrencyCode = (stat?.currency as CurrencyCode) ?? 'USD'
              return (
                <motion.div
                  key={client.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.3) }}
                >
                  <Card
                    className="group cursor-pointer p-5 hover:shadow-lift"
                    onClick={() => navigate(`/clients/${client.id}`)}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                        {initials(client.company ?? client.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{client.company ?? client.name}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          {client.company ? client.name : client.email}
                        </p>
                      </div>
                      <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`${client.name} actions`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onClick={() => navigate(`/clients/${client.id}`)}>
                              <Pencil />
                              View profile
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingClient(client)
                                setDialogOpen(true)
                              }}
                            >
                              <Pencil />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setPendingDelete(client)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div
                      className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-center"
                      data-numeric
                    >
                      <div>
                        <p className="text-[11px] text-muted-foreground">Invoices</p>
                        <p className="text-sm font-semibold">{stat?.invoiceCount ?? 0}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Billed</p>
                        <p className="text-sm font-semibold">{formatCurrency(stat?.billed ?? 0, currency)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">Outstanding</p>
                        <p
                          className={
                            (stat?.outstanding ?? 0) > 0
                              ? 'text-sm font-semibold text-warning'
                              : 'text-sm font-semibold'
                          }
                        >
                          {formatCurrency(stat?.outstanding ?? 0, currency)}
                        </p>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>

      <ClientDialog open={dialogOpen} onOpenChange={setDialogOpen} client={editingClient} />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={`Delete ${pendingDelete?.company ?? pendingDelete?.name ?? 'client'}?`}
        description={
          pendingDelete && clientHasInvoices(pendingDelete.id)
            ? 'This client has invoices attached and cannot be deleted until those invoices are removed.'
            : 'This permanently removes the client. This action cannot be undone.'
        }
        confirmLabel="Delete client"
        onConfirm={handleDeleteConfirm}
      />
    </PageTransition>
  )
}
