import { NavLink, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BarChart3,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  LayoutDashboard,
  Settings,
  Users,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { LogoMark } from '@/components/shared/logo'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/invoices', label: 'Invoices', icon: FileText },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/payments', label: 'Payments', icon: Wallet },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

interface SidebarNavProps {
  collapsed: boolean
  onNavigate?: () => void
}

/** Shared navigation list used by the desktop sidebar and mobile drawer. */
export function SidebarNav({ collapsed, onNavigate }: SidebarNavProps) {
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
      {!collapsed && (
        <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          Workspace
        </p>
      )}
      {NAV_ITEMS.map((item) => (
        <SidebarNavLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />
      ))}
    </nav>
  )
}

function SidebarNavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate?: () => void
}) {
  return (
    <NavLink to={item.to} end={item.to === '/'} onClick={onNavigate} className="block">
      {({ isActive }) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className={cn(
                'group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                isActive
                  ? 'text-sidebar-accent-foreground'
                  : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground',
                collapsed && 'justify-center px-0',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  className="absolute inset-0 rounded-lg bg-sidebar-accent"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                />
              )}
              <item.icon
                className={cn(
                  'relative h-[18px] w-[18px] shrink-0 transition-transform duration-150',
                  isActive && 'scale-110',
                )}
              />
              {!collapsed && <span className="relative">{item.label}</span>}
            </span>
          </TooltipTrigger>
          {collapsed && <TooltipContent side="right">{item.label}</TooltipContent>}
        </Tooltip>
      )}
    </NavLink>
  )
}

/* ------------------------------------------------------------------ */

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  onLogoClick: () => void
}

export function Sidebar({ collapsed, onToggle, onLogoClick }: SidebarProps) {
  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ease-in-out',
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      <div
        className={cn(
          'flex h-16 items-center border-b border-sidebar-border px-4',
          collapsed && 'justify-center px-0',
        )}
      >
        <button
          onClick={onLogoClick}
          className={cn(
            'flex items-center gap-2.5 rounded-lg p-1 transition-transform hover:scale-[1.03] active:scale-95',
            collapsed && 'p-0',
          )}
          aria-label="Go to overview"
        >
          <LogoMark className="h-8 w-8 drop-shadow-sm" />
          {!collapsed && (
            <span className="text-[15px] font-bold tracking-tight">
              Invoice<span className="text-primary">Flow</span>
            </span>
          )}
        </button>
      </div>

      <SidebarNav collapsed={collapsed} />

      <div className="border-t border-sidebar-border p-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              onClick={onToggle}
              className={cn(
                'h-9 w-full justify-start gap-2 text-muted-foreground hover:text-foreground',
                collapsed && 'justify-center px-0',
              )}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
              {!collapsed && <span className="text-xs">Collapse</span>}
            </Button>
          </TooltipTrigger>
          {collapsed && <TooltipContent side="right">Expand</TooltipContent>}
        </Tooltip>
      </div>
    </aside>
  )
}

/** Mobile navigation drawer shell (content provided by caller). */
export function MobileSidebarContent({ onNavigate }: { onNavigate: () => void }) {
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-sidebar-border px-4">
        <button
          className="flex items-center gap-2.5 p-1"
          onClick={() => {
            onNavigate()
            navigate('/')
          }}
        >
          <LogoMark className="h-8 w-8" />
          <span className="text-[15px] font-bold tracking-tight">
            Invoice<span className="text-primary">Flow</span>
          </span>
        </button>
      </div>
      <SidebarNav collapsed={false} onNavigate={onNavigate} />
    </div>
  )
}
