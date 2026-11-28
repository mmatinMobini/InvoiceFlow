import { format } from 'date-fns'
import { addDaysISO, round2, uid } from '@/lib/utils'
import { computeInvoiceTotals } from '@/lib/calculations'
import type {
  Client,
  CurrencyCode,
  Discount,
  Invoice,
  InvoiceStatus,
  Payment,
  PaymentMethod,
  Settings,
  TaxType,
} from '@/types'

/* ------------------------------------------------------------------ */
/*  Demo data — generated relative to "today" so charts, statuses      */
/*  and date filters always look alive, no matter when it launches.    */
/* ------------------------------------------------------------------ */

function monthISO(monthOffset: number, day: number): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() + monthOffset)
  d.setDate(Math.min(day, 28))
  return format(d, 'yyyy-MM-dd')
}

interface SeedItem {
  description: string
  quantity: number
  unitPrice: number
  discountType?: Discount['type']
  discountValue?: number
}

interface SeedInvoice {
  number: string
  clientIndex: number
  issueDate: string
  dueDate: string
  status: InvoiceStatus
  items: SeedItem[]
  discount?: Discount
  tax?: Discount
  /** fraction of the total to record as payments ('full' | 0–1) */
  paymentPlan?: 'full' | number
  paymentDates?: string[]
}

const SEED_CLIENTS: Omit<Client, 'id' | 'createdAt'>[] = [
  {
    name: 'Emily Chen',
    company: 'Acme Corporation',
    email: 'accounts@acmecorp.com',
    phone: '+1 (415) 555-0123',
    address: '1200 Market Street, Suite 500',
    city: 'San Francisco, CA 94102',
    country: 'United States',
    taxId: 'US-8420-551',
    notes: 'Enterprise client — net 30 terms, PO required on every invoice.',
  },
  {
    name: 'Marcus Webb',
    company: 'Blue Harbor Design',
    email: 'hello@blueharbordesign.com',
    phone: '+1 (206) 555-0184',
    address: '88 Harbor Lane',
    city: 'Seattle, WA 98101',
    country: 'United States',
    notes: 'Studio retainer — monthly brand & web design work.',
  },
  {
    name: 'Priya Sharma',
    company: 'Cedar & Pine Interiors',
    email: 'ap@cedarandpine.com',
    phone: '+1 (503) 555-0177',
    address: '456 NW Flanders St',
    city: 'Portland, OR 97209',
    country: 'United States',
    taxId: 'US-3107-882',
  },
  {
    name: 'Daniel Kovacs',
    company: 'Nimbus Software',
    email: 'ap@nimbussoftware.io',
    phone: '+36 1 555 0192',
    address: 'Váci utca 22.',
    city: 'Budapest 1051',
    country: 'Hungary',
    taxId: 'HU-2293-110',
    notes: 'Prefers EUR invoices — currently billed in USD by agreement.',
  },
  {
    name: 'Alicia Gomez',
    company: 'Orbit Media Group',
    email: 'finance@orbitmedia.com',
    phone: '+1 (312) 555-0148',
    address: '233 S Wacker Drive, Floor 41',
    city: 'Chicago, IL 60606',
    country: 'United States',
  },
  {
    name: 'Tom Beckett',
    company: 'Falcon Logistics',
    email: 'ap@falconlogistics.com',
    phone: '+44 20 7555 0166',
    address: '14 Cargo Way, Docklands',
    city: 'London E16 2AE',
    country: 'United Kingdom',
  },
  {
    name: 'Rachel Nguyen',
    company: 'Meridian Health Partners',
    email: 'billing@meridianhealth.org',
    phone: '+1 (617) 555-0139',
    address: '700 Beacon Street',
    city: 'Boston, MA 02215',
    country: 'United States',
    taxId: 'US-5510-204',
    notes: 'Healthcare compliance — include tax ID on all documents.',
  },
  {
    name: 'Owen Reid',
    company: 'Summit Outfitters',
    email: 'accounts@summitoutfitters.com',
    phone: '+1 (720) 555-0111',
    address: '9100 Peak View Road',
    city: 'Denver, CO 80202',
    country: 'United States',
  },
]

const T = {
  percentage: 'percentage',
  fixed: 'fixed',
} as const

const SEED_INVOICES: SeedInvoice[] = [
  // ---- Month −9 -----------------------------------------------------
  {
    number: 'INV-1001', clientIndex: 0,
    issueDate: monthISO(-9, 3), dueDate: monthISO(-9, 18), status: 'paid',
    items: [
      { description: 'Brand identity design — logo, palette, typography', quantity: 1, unitPrice: 4800 },
      { description: 'Brand guidelines document (PDF, 24 pages)', quantity: 1, unitPrice: 1200 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1002', clientIndex: 3,
    issueDate: monthISO(-9, 12), dueDate: monthISO(-9, 27), status: 'paid',
    items: [
      { description: 'Frontend development sprint — design system components', quantity: 80, unitPrice: 95, discountType: T.percentage, discountValue: 5 },
    ],
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },

  // ---- Month −8 -----------------------------------------------------
  {
    number: 'INV-1003', clientIndex: 4,
    issueDate: monthISO(-8, 5), dueDate: monthISO(-8, 20), status: 'paid',
    items: [
      { description: 'Marketing website redesign — 6 responsive pages', quantity: 1, unitPrice: 6500 },
      { description: 'CMS integration and content migration', quantity: 12, unitPrice: 110 },
    ],
    paymentPlan: 'full',
  },
  {
    number: 'INV-1004', clientIndex: 1,
    issueDate: monthISO(-8, 14), dueDate: monthISO(-8, 29), status: 'paid',
    items: [
      { description: 'Monthly design retainer — September', quantity: 1, unitPrice: 3200 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1005', clientIndex: 6,
    issueDate: monthISO(-8, 20), dueDate: monthISO(-8, 25), status: 'cancelled',
    items: [
      { description: 'Patient portal UX audit', quantity: 1, unitPrice: 2800 },
    ],
  },

  // ---- Month −7 -----------------------------------------------------
  {
    number: 'INV-1006', clientIndex: 2,
    issueDate: monthISO(-7, 2), dueDate: monthISO(-7, 17), status: 'paid',
    items: [
      { description: 'Interior showroom photography retouching', quantity: 45, unitPrice: 35 },
      { description: 'Lookbook layout design — 32 pages', quantity: 1, unitPrice: 2100 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1007', clientIndex: 0,
    issueDate: monthISO(-7, 9), dueDate: monthISO(-7, 24), status: 'paid',
    items: [
      { description: 'Product configurator — React & TypeScript development', quantity: 110, unitPrice: 105 },
      { description: 'QA and cross-browser testing', quantity: 8, unitPrice: 95 },
    ],
    discount: { type: T.percentage, value: 5 },
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1008', clientIndex: 5,
    issueDate: monthISO(-7, 18), dueDate: monthISO(-7, 33), status: 'paid',
    items: [
      { description: 'Fleet tracking dashboard — data visualisation module', quantity: 1, unitPrice: 5400 },
    ],
    paymentPlan: 'full',
  },

  // ---- Month −6 -----------------------------------------------------
  {
    number: 'INV-1009', clientIndex: 3,
    issueDate: monthISO(-6, 4), dueDate: monthISO(-6, 19), status: 'paid',
    items: [
      { description: 'Design system maintenance retainer — Q2', quantity: 3, unitPrice: 1600 },
    ],
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1010', clientIndex: 7,
    issueDate: monthISO(-6, 11), dueDate: monthISO(-6, 26), status: 'paid',
    items: [
      { description: 'E-commerce store setup — Shopify theme build', quantity: 1, unitPrice: 3900 },
      { description: 'Product photography processing (per batch)', quantity: 6, unitPrice: 140 },
    ],
    paymentPlan: 0.4,
  },
  {
    number: 'INV-1011', clientIndex: 6,
    issueDate: monthISO(-6, 22), dueDate: monthISO(-6, 37), status: 'paid',
    items: [
      { description: 'Accessibility audit — WCAG 2.2 AA compliance report', quantity: 1, unitPrice: 2400, discountType: T.percentage, discountValue: 10 },
      { description: 'Remediation consultation (hours)', quantity: 10, unitPrice: 120 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },

  // ---- Month −5 -----------------------------------------------------
  {
    number: 'INV-1012', clientIndex: 4,
    issueDate: monthISO(-5, 6), dueDate: monthISO(-5, 21), status: 'paid',
    items: [
      { description: 'Campaign landing pages — 3 variants with A/B setup', quantity: 1, unitPrice: 4200 },
      { description: 'Analytics instrumentation and reporting', quantity: 6, unitPrice: 115 },
    ],
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1013', clientIndex: 1,
    issueDate: monthISO(-5, 13), dueDate: monthISO(-5, 28), status: 'paid',
    items: [
      { description: 'Monthly design retainer — November', quantity: 1, unitPrice: 3200 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1014', clientIndex: 2,
    issueDate: monthISO(-5, 19), dueDate: monthISO(-5, 34), status: 'paid',
    items: [
      { description: 'Seasonal collection microsite — design & build', quantity: 1, unitPrice: 5600 },
    ],
    discount: { type: T.fixed, value: 300 },
    paymentPlan: 'full',
  },

  // ---- Month −4 -----------------------------------------------------
  {
    number: 'INV-1015', clientIndex: 0,
    issueDate: monthISO(-4, 3), dueDate: monthISO(-4, 18), status: 'paid',
    items: [
      { description: 'Internal admin tool — full-stack frontend build', quantity: 140, unitPrice: 105 },
      { description: 'Component documentation & handover', quantity: 10, unitPrice: 95 },
    ],
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1016', clientIndex: 5,
    issueDate: monthISO(-4, 12), dueDate: monthISO(-4, 27), status: 'paid',
    items: [
      { description: 'Driver mobile app — React Native UI implementation', quantity: 1, unitPrice: 7800 },
    ],
    paymentPlan: 0.35,
  },
  {
    number: 'INV-1017', clientIndex: 7,
    issueDate: monthISO(-4, 21), dueDate: monthISO(-4, 36), status: 'paid',
    items: [
      { description: 'Checkout flow optimisation — UX research & prototyping', quantity: 24, unitPrice: 110 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },

  // ---- Month −3 -----------------------------------------------------
  {
    number: 'INV-1018', clientIndex: 3,
    issueDate: monthISO(-3, 5), dueDate: monthISO(-3, 20), status: 'paid',
    items: [
      { description: 'Design system maintenance retainer — Q3', quantity: 3, unitPrice: 1600 },
    ],
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1019', clientIndex: 6,
    issueDate: monthISO(-3, 10), dueDate: monthISO(-3, 25), status: 'paid',
    items: [
      { description: 'Telehealth dashboard — patient scheduling module', quantity: 96, unitPrice: 105 },
      { description: 'HIPAA compliance review of UI flows', quantity: 8, unitPrice: 140 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1020', clientIndex: 4,
    issueDate: monthISO(-3, 16), dueDate: monthISO(-3, 31), status: 'sent',
    items: [
      { description: 'Video production microsite — editorial design', quantity: 1, unitPrice: 4800 },
      { description: 'Motion design — 12 animated segments', quantity: 12, unitPrice: 220 },
    ],
    tax: { type: T.percentage, value: 10 },
  },

  // ---- Month −2 -----------------------------------------------------
  {
    number: 'INV-1021', clientIndex: 2,
    issueDate: monthISO(-2, 4), dueDate: monthISO(-2, 19), status: 'paid',
    items: [
      { description: 'Trade show booth materials — print & digital assets', quantity: 1, unitPrice: 3400 },
      { description: 'Product catalogue updates (per page)', quantity: 18, unitPrice: 65 },
    ],
    paymentPlan: 'full',
  },
  {
    number: 'INV-1022', clientIndex: 0,
    issueDate: monthISO(-2, 12), dueDate: monthISO(-2, 27), status: 'paid',
    items: [
      { description: 'Analytics dashboard revamp — charts & reporting', quantity: 120, unitPrice: 105 },
    ],
    discount: { type: T.percentage, value: 4 },
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1023', clientIndex: 7,
    issueDate: monthISO(-2, 18), dueDate: monthISO(-2, 33), status: 'sent',
    items: [
      { description: 'Spring campaign — email design templates ×8', quantity: 8, unitPrice: 380 },
      { description: 'Landing page build & QA', quantity: 16, unitPrice: 95 },
    ],
    tax: { type: T.percentage, value: 8.5 },
  },

  // ---- Month −1 -----------------------------------------------------
  {
    number: 'INV-1024', clientIndex: 1,
    issueDate: monthISO(-1, 7), dueDate: monthISO(-1, 22), status: 'paid',
    items: [
      { description: 'Monthly design retainer — December', quantity: 1, unitPrice: 3200 },
      { description: 'Extra illustration work (per asset)', quantity: 4, unitPrice: 240 },
    ],
    tax: { type: T.percentage, value: 8.5 },
    paymentPlan: 'full',
  },
  {
    number: 'INV-1025', clientIndex: 6,
    issueDate: monthISO(-1, 10), dueDate: monthISO(0, 8), status: 'paid',
    items: [
      { description: 'Patient onboarding flow — UX & prototyping', quantity: 40, unitPrice: 115 },
    ],
    paymentPlan: 0.5,
  },
  {
    number: 'INV-1026', clientIndex: 3,
    issueDate: monthISO(-1, 15), dueDate: monthISO(0, 3), status: 'paid',
    items: [
      { description: 'Feature development — billing module UI', quantity: 88, unitPrice: 105 },
      { description: 'Sprint planning & demos', quantity: 6, unitPrice: 120 },
    ],
    tax: { type: T.percentage, value: 10 },
    paymentPlan: 'full',
  },

  // ---- Current month -------------------------------------------------
  {
    number: 'INV-1027', clientIndex: 4,
    issueDate: monthISO(0, 2), dueDate: monthISO(0, 17), status: 'sent',
    items: [
      { description: 'Annual media planning & creative support', quantity: 1, unitPrice: 8600 },
      { description: 'Reporting & insights workshops (per session)', quantity: 4, unitPrice: 350 },
    ],
    tax: { type: T.percentage, value: 10 },
  },
  {
    number: 'INV-1028', clientIndex: 2,
    issueDate: monthISO(0, 3), dueDate: monthISO(0, 18), status: 'draft',
    items: [
      { description: 'Spring lookbook — concept & layout design', quantity: 1, unitPrice: 4100 },
    ],
    tax: { type: T.percentage, value: 8.5 },
  },
  {
    number: 'INV-1029', clientIndex: 5,
    issueDate: monthISO(0, 5), dueDate: monthISO(0, 20), status: 'draft',
    items: [
      { description: 'Logistics portal — notification center build', quantity: 56, unitPrice: 105 },
    ],
  },
  {
    number: 'INV-1030', clientIndex: 7,
    issueDate: monthISO(0, 8), dueDate: monthISO(0, 23), status: 'sent',
    items: [
      { description: 'Conversion rate audit — checkout funnel', quantity: 1, unitPrice: 2200 },
      { description: 'Implementation sprint (per day)', quantity: 5, unitPrice: 640 },
    ],
    discount: { type: T.percentage, value: 10 },
    tax: { type: T.percentage, value: 8.5 },
  },
]

const DEFAULT_NOTES =
  'Thank you for your business! Please transfer payment to the account below and quote the invoice number as reference.'
const DEFAULT_TERMS = 'Payment due within the stated terms. Late payments may incur a 1.5% monthly interest charge.'

export interface SeedResult {
  clients: Client[]
  invoices: Invoice[]
  payments: Payment[]
  settings: Settings
}

/** Build the complete demo dataset. Dates are relative to today. */
export function generateSeedData(): SeedResult {
  const nowISO = new Date().toISOString()

  const clients: Client[] = SEED_CLIENTS.map((c, i) => ({
    ...c,
    id: `cli_seed_${i + 1}`,
    createdAt: monthISO(-9, 1 + i),
  }))

  const invoices: Invoice[] = []
  const payments: Payment[] = []

  for (const seed of SEED_INVOICES) {
    const invoiceId = uid('inv')
    const items = seed.items.map((item, idx) => ({
      id: `it_${invoiceId}_${idx}`,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountType: item.discountType ?? 'percentage',
      discountValue: item.discountValue ?? 0,
    }))

    const invoice: Invoice = {
      id: invoiceId,
      number: seed.number,
      clientId: clients[seed.clientIndex].id,
      issueDate: seed.issueDate,
      dueDate: seed.dueDate,
      currency: 'USD' satisfies CurrencyCode,
      status: seed.status,
      items,
      discount: seed.discount ?? null,
      tax: seed.tax ?? null,
      notes: DEFAULT_NOTES,
      terms: DEFAULT_TERMS,
      createdAt: new Date(seed.issueDate).toISOString(),
      updatedAt: nowISO,
    }
    invoices.push(invoice)

    if (seed.paymentPlan === undefined || seed.status === 'draft' || seed.status === 'cancelled') {
      continue
    }

    const { total } = computeInvoiceTotals(invoice, [])
    const target =
      seed.paymentPlan === 'full'
        ? total
        : round2(total * (seed.paymentPlan as number))

    // Split full payments into 1–2 instalments for realism.
    const split = seed.paymentPlan === 'full' && seed.items.length > 1 && total > 6000
    const firstAmount = split ? round2(target * 0.55) : target
    const dates = seed.paymentDates ?? []
    const firstDate =
      dates[0] ?? addDaysISO(seed.issueDate, 5 + Math.floor(seed.number.length * 0.5))

    payments.push({
      id: uid('pay'),
      invoiceId,
      amount: firstAmount,
      date: firstDate,
      method: 'bank_transfer',
      reference: `TRX-${seed.number.slice(-4)}-${Math.abs(hash(seed.number)) % 900 + 100}`,
      createdAt: new Date(firstDate).toISOString(),
    })

    const remaining = round2(target - firstAmount)
    if (remaining > 0) {
      const secondDate = dates[1] ?? addDaysISO(firstDate, 9)
      payments.push({
        id: uid('pay'),
        invoiceId,
        amount: remaining,
        date: secondDate,
        method: total > 4000 ? 'bank_transfer' : 'credit_card',
        reference: `TRX-${seed.number.slice(-4)}-${Math.abs(hash(seed.number)) % 900 + 400}`,
        createdAt: new Date(secondDate).toISOString(),
      })
    }
  }

  const settings: Settings = {
    business: {
      name: 'Northwind Studio',
      email: 'billing@northwindstudio.co',
      phone: '+1 (415) 555-0132',
      address: '221 Market Street, Suite 400\nSan Francisco, CA 94105\nUnited States',
    },
    defaultCurrency: 'USD',
    defaultTaxRate: 10,
    defaultTaxType: 'percentage' satisfies TaxType,
    defaultPaymentTerms: 'net_15',
    invoiceNumberPrefix: 'INV-',
    nextInvoiceNumber: 1031,
    defaultNotes: DEFAULT_NOTES,
    defaultTerms: DEFAULT_TERMS,
    theme: 'system',
  }

  return { clients, invoices, payments, settings }
}

/** Tiny deterministic string hash so seed references are stable. */
function hash(value: string): number {
  let h = 0
  for (let i = 0; i < value.length; i++) {
    h = (h << 5) - h + value.charCodeAt(i)
    h |= 0
  }
  return h
}

export const SEED_PAYMENT_METHOD_CYCLE: PaymentMethod[] = [
  'bank_transfer',
  'credit_card',
  'cash',
]
