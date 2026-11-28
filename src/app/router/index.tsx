import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '@/app/layouts/dashboard-layout'
import { PageTransition } from '@/components/shared/page-transition'
import { Skeleton } from '@/components/ui/skeleton'

/* Route-level code splitting keeps the initial bundle small. */
const OverviewPage = lazy(() => import('@/features/dashboard/overview-page'))
const InvoicesPage = lazy(() => import('@/features/invoices/invoices-page'))
const InvoiceFormPage = lazy(() => import('@/features/invoices/invoice-form-page'))
const InvoiceDetailPage = lazy(() => import('@/features/invoices/invoice-detail-page'))
const ClientsPage = lazy(() => import('@/features/clients/clients-page'))
const ClientDetailPage = lazy(() => import('@/features/clients/client-detail-page'))
const PaymentsPage = lazy(() => import('@/features/payments/payments-page'))
const ReportsPage = lazy(() => import('@/features/reports/reports-page'))
const SettingsPage = lazy(() => import('@/features/settings/settings-page'))

function RouteFallback() {
  return (
    <div className="space-y-6 pt-2">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  )
}

function LazyPage({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <PageTransition>{children}</PageTransition>
    </Suspense>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route
          path="/"
          element={
            <LazyPage>
              <OverviewPage />
            </LazyPage>
          }
        />
        <Route
          path="/invoices"
          element={
            <LazyPage>
              <InvoicesPage />
            </LazyPage>
          }
        />
        <Route
          path="/invoices/new"
          element={
            <LazyPage>
              <InvoiceFormPage />
            </LazyPage>
          }
        />
        <Route
          path="/invoices/:id"
          element={
            <LazyPage>
              <InvoiceDetailPage />
            </LazyPage>
          }
        />
        <Route
          path="/invoices/:id/edit"
          element={
            <LazyPage>
              <InvoiceFormPage />
            </LazyPage>
          }
        />
        <Route
          path="/clients"
          element={
            <LazyPage>
              <ClientsPage />
            </LazyPage>
          }
        />
        <Route
          path="/clients/:id"
          element={
            <LazyPage>
              <ClientDetailPage />
            </LazyPage>
          }
        />
        <Route
          path="/payments"
          element={
            <LazyPage>
              <PaymentsPage />
            </LazyPage>
          }
        />
        <Route
          path="/reports"
          element={
            <LazyPage>
              <ReportsPage />
            </LazyPage>
          }
        />
        <Route
          path="/settings"
          element={
            <LazyPage>
              <SettingsPage />
            </LazyPage>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
