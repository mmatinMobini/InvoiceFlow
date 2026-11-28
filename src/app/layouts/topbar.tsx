import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronRight,
  Menu,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings as SettingsIcon,
  Sun,
  UserRound,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { NotificationsMenu } from '@/app/layouts/notifications'
import { useTheme } from '@/app/providers/theme-provider'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUiStore } from '@/store/uiStore'
import { initials } from '@/lib/utils'
import type { ThemePreference } from '@/types'

/* ------------------------ breadcrumb derivation ------------------- */

function useBreadcrumbs(): string[] {
  const location = useLocation()
  const invoices = useInvoiceStore((s) => s.invoices)
  const clients = useClientStore((s) => s.clients)

  const segments = location.pathname.split('/').filter(Boolean)
  const crumbs: string[] = []

  const rootLabels: Record<string, string> = {
    invoices: 'Invoices',
    clients: 'Clients',
    payments: 'Payments',
    reports: 'Reports & Analytics',
    settings: 'Settings',
  }

  if (segments.length === 0) return ['Overview']

  crumbs.push(rootLabels[segments[0]] ?? 'Overview')

  if (segments[0] === 'invoices' && segments.length >= 2) {
    if (segments[1] === 'new') {
      crumbs.push('New Invoice')
    } else {
      const invoice = invoices.find((inv) => inv.id === segments[1])
      if (invoice) {
        crumbs.push(invoice.number)
        if (segments[2] === 'edit') crumbs.push('Edit')
        else crumbs.push('Details')
      } else {
        crumbs.push('Details')
      }
    }
  } else if (segments[0] === 'clients' && segments.length >= 2) {
    const client = clients.find((c) => c.id === segments[1])
    crumbs.push(client?.company ?? client?.name ?? 'Client Profile')
  }

  return crumbs
}

/* ------------------------------ topbar ---------------------------- */

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

interface TopbarProps {
  onOpenMobileNav: () => void
}

export function Topbar({ onOpenMobileNav }: TopbarProps) {
  const crumbs = useBreadcrumbs()
  const navigate = useNavigate()
  const setSearchOpen = useUiStore((s) => s.setSearchOpen)
  const theme = useTheme()
  const businessName = useSettingsStore((s) => s.settings.business.name)
  const businessEmail = useSettingsStore((s) => s.settings.business.email)

  // Keep the browser tab title in sync with the current page.
  useEffect(() => {
    document.title = `${crumbs[crumbs.length - 1]} — InvoiceFlow`
  }, [crumbs])

  const userName = businessName || 'Your Business'
  const userLabel = businessEmail || userName

  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 sm:px-6">
      {/* Mobile nav */}
      <Button
        variant="ghost"
        size="icon"
        className="-ml-2 lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
        {crumbs.map((crumb, i) => (
          <span key={`${crumb}-${i}`} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />}
            <span
              className={
                i === crumbs.length - 1
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground'
              }
            >
              {crumb}
            </span>
          </span>
        ))}
      </nav>
      <span className="truncate text-sm font-semibold md:hidden">
        {crumbs[crumbs.length - 1]}
      </span>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        {/* Global search trigger */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSearchOpen(true)}
          className="h-8 gap-2 text-muted-foreground sm:w-52 sm:justify-start"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search…</span>
          <kbd className="ml-auto hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium sm:block">
            ⌘K
          </kbd>
        </Button>

        <NotificationsMenu />

        {/* Theme switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Change theme">
              {theme.resolvedTheme === 'dark' ? (
                <Moon className="h-[18px] w-[18px]" />
              ) : (
                <Sun className="h-[18px] w-[18px]" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            {THEME_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onClick={() => theme.setTheme(option.value)}
                className={option.value === theme.theme ? 'bg-accent text-accent-foreground' : ''}
              >
                <option.icon className="h-4 w-4" />
                {option.label}
                {option.value === theme.theme && (
                  <span className="ml-auto text-xs text-muted-foreground">Active</span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="rounded-full ring-primary/40 transition-shadow focus-visible:outline-none focus-visible:ring-2"
              aria-label="Account menu"
            >
              <Avatar className="h-8 w-8 border">
                <AvatarFallback className="text-[11px]">
                  {initials(userName) || <UserRound className="h-4 w-4" />}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <p className="text-sm font-semibold">{userLabel}</p>
              <p className="text-xs text-muted-foreground">
                {businessEmail ? `Workspace · ${businessName}` : 'Workspace owner'}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <SettingsIcon className="h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/invoices/new" className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                New invoice
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button size="sm" className="hidden h-8 sm:inline-flex" onClick={() => navigate('/invoices/new')}>
          <Plus className="h-4 w-4" />
          New Invoice
        </Button>
      </div>
    </header>
  )
}
