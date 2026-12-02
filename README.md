# InvoiceFlow

> A modern, premium invoice management SaaS frontend — built as a complete, client-side single-page application.

**Live demo:** https://mmatinmobini.github.io/InvoiceFlow/

[![InvoiceFlow Preview](https://img.shields.io/badge/Preview-Live%20Demo-brightgreen)](https://mmatinmobini.github.io/InvoiceFlow/)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)
![React](https://img.shields.io/badge/React-18.3-61dafb)
![Vite](https://img.shields.io/badge/Vite-5.4-646cff)
![Tests](https://img.shields.io/badge/Tests-36%20passing-success)

---

## ✨ Features

### 📊 Overview Dashboard
- **Live KPI cards** with count-up animations: Total Revenue, Outstanding, Overdue, Paid Invoices
- **Revenue area chart** (12-month trailing) + **Monthly comparison** (this year vs. last)
- **Invoice status donut** (Paid / Partially Paid / Overdue / Sent / Draft / Cancelled)
- **Recent activity feeds** (invoices + payments) with one-click navigation

### 🧾 Invoice Management
- **Full CRUD**: Create, edit, duplicate, delete, view
- **Status lifecycle**: Draft → Sent → (Partially Paid) → Paid / Overdue (derived, never stale)
- **Advanced filtering**: Search by number/client, filter by 6 statuses, date-range picker
- **Smart sorting** on every column (Invoice #, Client, Issue Date, Due Date, Total, Status)
- **Pagination** with configurable page size (8/10/15/25/50)

### ✍️ Invoice Creation & Editing
- **Company & client sections** with live preview
- **Dynamic line items**: add/remove unlimited rows
- **Per-item discounts** (percentage or fixed amount)
- **Invoice-level discount** (percentage or fixed) applied after item discounts
- **Tax engine** (percentage or fixed) on the discounted subtotal
- **Live totals panel** recalculates on every keystroke (Subtotal → Item Discounts → Invoice Discount → Taxable → Tax → Grand Total → Balance Due)
- **Save as Draft** or **Save & Send** (auto-assigns next invoice number)
- **Inline new-client creation** without leaving the form

### 💰 Tax & Discount Calculation Engine
- **Single source of truth** — same functions power the form, the detail page, the preview, and the PDF
- **Documented order**: Item subtotals → Item discounts → Invoice subtotal → Invoice discount → Taxable amount → Tax → Total
- **All intermediate values rounded to 2 decimals** — no floating-point drift between UI, preview, and PDF
- **Validation**: negative quantities/prices clamped to 0; percentage discounts capped at 100%

### 📄 Professional PDF Generation
- **Brand band** with logo, business name & contact
- **Bill-to block** + invoice meta (dates, currency)
- **Auto-table** itemisation with page-break support
- **Totals block** (Subtotal, Discounts, Taxable, Tax, Total, Paid, Balance Due)
- **Payment history**, Notes, Terms
- **Footer** with page numbers and generator credit
- **One-click download** — the PDF matches the on-screen preview exactly

### 👥 Client Management
- **Full CRUD** with search, paginated cards showing revenue at a glance
- **Client profile**: contact info, invoice history, totals (Invoices / Billed / Paid / Outstanding)
- **Guard**: cannot delete a client that still has invoices attached

### 💳 Payment Tracking
- **Record full or partial payments** against any open invoice
- **Methods**: Bank Transfer, Cash, Credit Card, Other
- **Instant status sync**: invoice flips to Partially Paid → Paid when balance hits zero; reverts on payment deletion
- **Validation**: never allows payments exceeding the outstanding balance

### 📈 Reports & Analytics
- **Period presets**: 7d / 30d / 3m / 6m / This Year / Custom / All Time
- **Revenue trend**, Client concentration (horizontal bars), Payment trend, Paid vs Unpaid gauge
- **Status breakdown** + client revenue share table
- All charts and summary cards computed from live local data

### ⚙️ Settings
- **Business profile**: name, email, phone, address, logo (data-URL, < 400 KB)
- **Invoicing defaults**: currency, tax rate, payment terms, invoice number prefix, default notes & terms
- **Theme**: Light / Dark / System (persisted, respects OS changes)
- **Data tools**: Export JSON backup, Import backup, Reset demo data, Clear all data

### 🎨 Design System
- **shadcn/ui + Radix primitives** — 20+ accessible, consistently styled components
- **Tailwind CSS** with custom design tokens (colors, radii, shadows, spacing, typography)
- **Framer Motion** for page transitions, sidebar animations, chart entrances, micro-interactions
- **Light & Dark modes** with a subtle gradient brand wash
- **Responsive**: Desktop (≥1024px), Tablet (768–1023px), Mobile (<768px) — off-canvas drawer on mobile

---

## 🛠 Technology Stack

| Layer | Choice |
|-------|--------|
| **Framework** | React 18.3 (strict mode, functional components, hooks) |
| **Language** | TypeScript 5.5 (strict, no `any`) |
| **Build** | Vite 5.4 (ESM, code-split routes, fast HMR) |
| **Styling** | Tailwind CSS 3.4 + `tailwindcss-animate` |
| **Components** | shadcn/ui (Radix UI primitives) |
| **Icons** | Lucide React |
| **Routing** | React Router 6 (lazy-loaded routes) |
| **Forms** | React Hook Form 7 + Zod 3 validation |
| **State** | Zustand 4 (persisted via localStorage) |
| **Charts** | Recharts 2 (responsive, animated) |
| **PDF** | jsPDF 2 + jsPDF-AutoTable |
| **Dates** | date-fns 4 |
| **Toasts** | Sonner |
| **Testing** | Vitest 2 + React Testing Library + `@testing-library/user-event` |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js ≥ 20** (tested on 20 / 22 / 24)
- **npm ≥ 10**

### Install & Run
```bash
# 1. Clone / unzip the project
cd invoiceflow

# 2. Install dependencies
npm install

# 3. Start the dev server (http://localhost:5173)
npm run dev
```

The app seeds a realistic demo dataset on first launch (8 clients, 30 invoices, payments spanning 10 months). All data lives in your browser’s **localStorage** — no backend required.

### Available Scripts
| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run all Vitest tests once |
| `npm run test:watch` | Watch-mode test runner |

---

## 🏗 Architecture Overview

```
src/
├── app/
│   ├── layouts/        # DashboardLayout, Sidebar, Topbar, Notifications, GlobalSearch
│   ├── providers/      # ThemeProvider (light/dark/system)
│   └── router/         # Lazy-loaded routes + error boundary
├── components/
│   ├── ui/             # 20+ shadcn-style primitives (Button, Select, Dialog, Table, Calendar…)
│   ├── shared/         # PageHeader, StatCard, StatusBadge, SearchInput, Pagination, etc.
│   └── charts/         # RevenueArea, MonthlyComparison, StatusDonut, ClientRevenue, PaymentTrend
├── features/
│   ├── dashboard/      # OverviewPage
│   ├── invoices/       # InvoicesPage, InvoiceFormPage, InvoiceDetailPage, InvoicePreview, useInvoiceActions
│   ├── clients/        # ClientsPage, ClientDetailPage, ClientDialog, ClientQuickDialog, useClientStats
│   ├── payments/       # PaymentsPage, PaymentDialog
│   ├── reports/        # ReportsPage (date-range presets + charts)
│   └── settings/       # SettingsPage (business, invoicing, theme, data tools)
├── hooks/              # useMediaQuery, useDebounce, usePagination, useInvoiceRows, useAnalytics
├── store/              # Zustand stores (settings, clients, invoices, payments, ui) + bootstrap/coordination
├── services/
│   ├── storage/        # storageService (localStorage namespace), seed.ts (realistic demo data)
│   └── pdf/            # invoicePdf.ts (professional jsPDF generation)
├── lib/
│   ├── calculations.ts # Pure tax/discount engine (documented order, 2-dec rounding)
│   ├── status.ts       # Derived invoice statuses (partially_paid, overdue)
│   ├── constants.ts    # Status meta, payment methods, terms, currencies, storage keys
│   └── utils.ts        # formatCurrency, formatDate, uid, round2, cn, etc.
├── types/              # Central domain types (Client, Invoice, Payment, Settings, Totals…)
└── styles/             # globals.css (CSS variables, design tokens, scrollbars, print styles)
```

**Key architectural principles**
- **Backend-free**: all data in `localStorage` behind a `storageService` — swap for an API later without touching UI
- **Separation of concerns**: calculation engine (`lib/calculations.ts`) has zero React dependencies
- **Single source of truth**: form, detail, preview, and PDF all import the same `computeInvoiceTotals`
- **Derived, not stored**: `partially_paid` and `overdue` are computed from payments + dates, never drift
- **Feature-based folders**: each route owns its components, hooks, and types

---

## 📱 Responsive Breakpoints

| Breakpoint | Layout |
|------------|--------|
| **≥ 1440px** | Full sidebar, 4-column dashboard grid |
| **1024–1439px** | Collapsible sidebar (72 px / 256 px), 3-col grid |
| **768–1023px** | Off-canvas drawer, 2-col grid, stacked cards |
| **< 768px** | Drawer + topbar, single-column, touch-friendly controls, horizontal table scroll |

---

## 🧪 Testing

```bash
# All tests (core + UI)
npm test

# Core domain tests only (calculation engine + store coordination)
npm test -- src/lib/__tests__ src/store/__tests__

# Watch mode
npm run test:watch
```

**Coverage highlights**
- ✅ Calculation engine: 21 tests (rounding, discounts, taxes, determinism)
- ✅ Store coordination: 15 tests (sequential numbering, persistence, payment↔invoice sync, delete cascade, client guards)
- ✅ UI tests: validation, live totals, save/edit, add/remove line items

---

## 🔮 Future Development Opportunities

| Area | Ideas |
|------|-------|
| **Backend integration** | Replace `storageService` with a thin API client; Zustand stores already mirror server state |
| **Multi-user / auth** | Add Supabase Auth / Clerk; row-level security on invoices/clients |
| **Email & reminders** | SendGrid / Resend integration; scheduled jobs for overdue reminders |
| **Recurring invoices** | Schedule generator + Stripe/Paddle webhooks for auto-charge |
| **Multi-currency** | Exchange-rate API (Frankfurter / ECB) + per-invoice currency conversion |
| **Document templates** | Handlebars / React-to-PDF template editor for custom invoice layouts |
| **Audit log** | Immutable event log per invoice (created, sent, paid, viewed, PDF downloaded) |
| **Team workspaces** | Role-based access (Admin / Accountant / Viewer) with activity feed |
| **Mobile app** | Capacitor / Expo wrapper reusing the exact same React codebase |
| **Advanced analytics** | Cohort revenue, LTV by client, aging reports, cash-flow forecasting |
| **i18n** | `react-i18next` + locale-specific number/date formatting (already using `Intl`) |

---

## 📄 License

MIT — free for personal and commercial use.

---

## 🙏 Acknowledgments

- **shadcn/ui** for the component philosophy
- **Radix UI** for accessible primitives
- **Linear, Stripe, Raycast** for visual inspiration
- **jsPDF + AutoTable** for client-side PDF generation
- **Recharts** for declarative, animated charts

---

> Built as a portfolio-grade, production-quality frontend demonstrating modern React patterns, a documented calculation engine, and a polished SaaS user experience — entirely in the browser.