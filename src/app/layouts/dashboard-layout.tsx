import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { GlobalSearch } from '@/app/layouts/global-search'
import { Sidebar, MobileSidebarContent } from '@/app/layouts/sidebar'
import { Topbar } from '@/app/layouts/topbar'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/lib/utils'

/**
 * Responsive application shell:
 *  - Desktop: fixed collapsible sidebar + sticky topbar
 *  - Mobile/tablet: off-canvas drawer + sticky topbar
 */
export function DashboardLayout() {
  const navigate = useNavigate()
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop sidebar */}
      {isDesktop && (
        <div
          className={cn(
            'fixed inset-y-0 left-0 z-40 transition-[width] duration-300',
            collapsed ? 'w-[72px]' : 'w-64',
          )}
        >
          <Sidebar
            collapsed={collapsed}
            onToggle={toggleSidebar}
            onLogoClick={() => navigate('/')}
          />
        </div>
      )}

      {/* Mobile drawer */}
      {!isDesktop && (
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-72 bg-sidebar p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <MobileSidebarContent onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
      )}

      {/* Main column */}
      <div
        className={cn(
          'flex min-h-screen w-full flex-col transition-[padding] duration-300',
          isDesktop && (collapsed ? 'pl-[72px]' : 'pl-64'),
        )}
      >
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>
        <footer className="px-4 pb-6 text-center text-xs text-muted-foreground/70 sm:px-6">
          InvoiceFlow — local-first demo · all data stays in your browser
        </footer>
      </div>

      <GlobalSearch />
    </div>
  )
}
