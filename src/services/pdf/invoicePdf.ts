import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { computeInvoiceTotals } from '@/lib/calculations'
import { INVOICE_STATUS_META } from '@/lib/constants'
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'
import type { Client, Invoice, Payment, Settings } from '@/types'

/* ------------------------------------------------------------------ */
/*  Client-side PDF invoice generator                                  */
/*                                                                     */
/*  Produces a standalone business document (not a screenshot):        */
/*  brand band with logo, bill-to block, itemised autoTable with       */
/*  page breaks, totals block, payment history, notes and terms.       */
/*  All amounts come from the shared calculation engine, so the PDF    */
/*  always matches the numbers shown in the app and the preview.       */
/* ------------------------------------------------------------------ */

type RGB = [number, number, number]

const BRAND: RGB = [89, 91, 214]
const BRAND_DARK: RGB = [62, 64, 160]
const INK: RGB = [24, 24, 27]
const MUTED: RGB = [113, 113, 122]
const SOFT: RGB = [238, 240, 250]
const LINE: RGB = [228, 228, 231]
const GREEN: RGB = [21, 128, 61]
const RED: RGB = [220, 38, 38]

const STATUS_FILL: Record<string, RGB> = {
  paid: GREEN,
  sent: [37, 99, 235],
  partially_paid: [217, 119, 6],
  overdue: RED,
  draft: [113, 113, 122],
  cancelled: [113, 113, 122],
}

export interface InvoicePdfOptions {
  invoice: Invoice
  client: Client
  payments: Payment[]
  settings: Settings
}

export function generateInvoicePdf({ invoice, client, payments, settings }: InvoicePdfOptions): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = 210
  const pageHeight = 297
  const margin = 14
  const rightEdge = pageWidth - margin

  const totals = computeInvoiceTotals(invoice, payments)
  const currency = invoice.currency
  const money = (v: number) => formatCurrency(v, currency)
  const business = settings.business

  /* -------------------------- header band -------------------------- */

  doc.setFillColor(...BRAND)
  doc.rect(0, 0, pageWidth, 42, 'F')
  doc.setFillColor(...BRAND_DARK)
  doc.rect(0, 42, pageWidth, 1.6, 'F')

  // Logo (top-right, on a white chip for contrast)
  if (business.logo?.startsWith('data:image')) {
    try {
      const props = doc.getImageProperties(business.logo)
      const maxW = 26
      const maxH = 18
      const scale = Math.min(maxW / props.width, maxH / props.height)
      const w = props.width * scale
      const h = props.height * scale
      const x = rightEdge - w - 3
      doc.setFillColor(255, 255, 255)
      doc.roundedRect(x - 3, 8 - 3, w + 6, h + 6, 3, 3, 'F')
      doc.addImage(business.logo, x, 5, w, h)
    } catch {
      /* invalid image — render text-only header */
    }
  }

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(business.name || 'Your Business', margin, 17)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(235, 235, 245)
  let contactY = 23
  const contactLines: string[] = []
  if (business.email) contactLines.push(business.email)
  if (business.phone) contactLines.push(business.phone)
  if (business.address) contactLines.push(...business.address.split('\n'))
  for (const line of contactLines.slice(0, 4)) {
    doc.text(line, margin, contactY)
    contactY += 4.2
  }

  // "INVOICE" title (offset from the logo chip when present)
  const titleX = business.logo?.startsWith('data:image') ? 150 : rightEdge
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.setTextColor(255, 255, 255)
  doc.text('INVOICE', titleX, 20, { align: 'right' })

  doc.setFontSize(10)
  doc.text(invoice.number, titleX, 27, { align: 'right' })

  /* ------------------------- status pill --------------------------- */

  const statusLabel = INVOICE_STATUS_META[invoice.status].label.toUpperCase()
  const pillW = doc.getTextWidth(statusLabel) * 0.35 + 12
  doc.setFillColor(...(STATUS_FILL[invoice.status] ?? MUTED))
  doc.roundedRect(rightEdge - pillW, 31.5, pillW, 7, 3.5, 3.5, 'F')
  doc.setFontSize(8)
  doc.setTextColor(255, 255, 255)
  doc.text(statusLabel, rightEdge - pillW / 2, 36.2, { align: 'center' })

  /* ------------------------ bill-to + meta ------------------------- */

  let y = 56

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text('B I L L   T O', margin, y)

  doc.setFontSize(11.5)
  doc.setTextColor(...INK)
  doc.text(client.company ?? client.name, margin, y + 6.5)
  if (client.company && client.name) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text(`Attn: ${client.name}`, margin, y + 11.5)
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  let clientY = y + (client.company && client.name ? 17 : 12.5)
  const clientLines = [client.email, client.phone, client.address, client.city, client.taxId ? `Tax ID: ${client.taxId}` : '']
    .filter(Boolean) as string[]
  for (const line of clientLines) {
    doc.text(line, margin, clientY)
    clientY += 4.6
  }

  // Meta (right column)
  const metaRows: [string, string][] = [
    ['Issue Date', formatDate(invoice.issueDate)],
    ['Due Date', formatDate(invoice.dueDate)],
    ['Currency', currency],
  ]
  let metaY = y
  for (const [label, value] of metaRows) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...MUTED)
    doc.text(label, rightEdge - 34, metaY, { align: 'left' })
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(...INK)
    doc.text(value, rightEdge, metaY, { align: 'right' })
    metaY += 6
  }

  /* --------------------------- items ------------------------------- */

  const tableStart = Math.max(y + 34, clientY + 8)

  const body = invoice.items.map((item) => {
    const discount =
      item.discountValue > 0
        ? item.discountType === 'percentage'
          ? `${formatNumber(item.discountValue)}%`
          : money(Math.min(item.discountValue, item.quantity * item.unitPrice))
        : '—'
    return [
      item.description,
      formatNumber(item.quantity),
      money(item.unitPrice),
      discount,
      money(lineAmount(item)),
    ]
  })

  autoTable(doc, {
    startY: tableStart,
    head: [['Description', 'Qty', 'Unit Price', 'Discount', 'Amount']],
    body,
    theme: 'grid',
    margin: { left: margin, right: margin },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.2,
      cellPadding: 3,
    },
    headStyles: {
      fillColor: SOFT,
      textColor: INK,
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: { fillColor: [250, 250, 252] },
    columnStyles: {
      0: { cellWidth: 82, valign: 'middle' },
      1: { cellWidth: 14, halign: 'right' },
      2: { cellWidth: 30, halign: 'right' },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 36, halign: 'right' },
    },
  })

  /* --------------------------- totals ------------------------------ */

  let ty = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? tableStart
  ty += 10

  const totalRows: { label: string; value: string; bold?: boolean; color?: RGB; size?: number }[] = []
  totalRows.push({ label: 'Subtotal', value: money(totals.subtotal) })
  if (totals.itemDiscounts > 0) {
    totalRows.push({ label: 'Item discounts', value: `− ${money(totals.itemDiscounts)}` })
  }
  if (totals.invoiceDiscount > 0) {
    totalRows.push({
      label:
        invoice.discount?.type === 'percentage'
          ? `Discount (${formatNumber(invoice.discount.value)}%)`
          : 'Discount',
      value: `− ${money(totals.invoiceDiscount)}`,
    })
  }
  if (totals.invoiceDiscount > 0) {
    totalRows.push({ label: 'Taxable amount', value: money(totals.taxableAmount) })
  }
  if (totals.taxAmount > 0) {
    totalRows.push({
      label:
        invoice.tax?.type === 'percentage'
          ? `Tax (${formatNumber(invoice.tax.value)}%)`
          : 'Tax',
      value: money(totals.taxAmount),
    })
  }
  totalRows.push({ label: 'Total', value: money(totals.total), bold: true, size: 12, color: BRAND_DARK })
  if (totals.paidAmount > 0) {
    totalRows.push({ label: 'Amount Paid', value: money(totals.paidAmount), color: GREEN })
  }
  totalRows.push({
    label: 'Balance Due',
    value: money(totals.balanceDue),
    bold: true,
    size: 11,
    color: totals.balanceDue > 0 ? RED : GREEN,
  })

  const blockHeight = totalRows.length * 6 + 8
  if (ty + blockHeight > pageHeight - 40) {
    doc.addPage()
    ty = 20
  }

  doc.setFillColor(250, 250, 252)
  doc.setDrawColor(...LINE)
  doc.roundedRect(rightEdge - 84, ty - 5, 84, blockHeight, 3, 3, 'FD')

  let ry = ty + 2
  for (const row of totalRows) {
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal')
    doc.setFontSize(row.size ?? 9.5)
    doc.setTextColor(...(row.color ?? (row.bold ? INK : MUTED)))
    doc.text(row.label, rightEdge - 78, ry, { align: 'left' })
    doc.text(row.value, rightEdge - 6, ry, { align: 'right' })
    ry += 6
  }

  /* --------------------- payments + notes/terms -------------------- */

  let py = Math.max(ry + 4, tableStart + 10)
  const ensureSpace = (need: number) => {
    if (py + need > pageHeight - 24) {
      doc.addPage()
      py = 20
    }
  }

  if (payments.length > 0) {
    ensureSpace(14 + payments.length * 5)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text('P A Y M E N T S   R E C E I V E D', margin, py)
    py += 5.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...INK)
    const shown = [...payments]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6)
    for (const payment of shown) {
      const method = paymentMethodLabel(payment.method)
      const ref = payment.reference ? ` · Ref ${payment.reference}` : ''
      doc.text(`${formatDate(payment.date)} — ${method}${ref}`, margin, py)
      doc.text(money(payment.amount), margin + 110, py, { align: 'right' })
      py += 5
    }
    py += 3
  }

  if (invoice.notes) {
    ensureSpace(16)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text('N O T E S', margin, py)
    py += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...INK)
    const lines = doc.splitTextToSize(invoice.notes, 120)
    doc.text(lines, margin, py)
    py += lines.length * 4.6 + 3
  }

  if (invoice.terms) {
    ensureSpace(16)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text('T E R M S', margin, py)
    py += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...INK)
    const lines = doc.splitTextToSize(invoice.terms, 120)
    doc.text(lines, margin, py)
    py += lines.length * 4.6
  }

  /* ---------------------------- footer ----------------------------- */

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.2)
    doc.line(margin, pageHeight - 14, rightEdge, pageHeight - 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(`${business.name} · ${business.email || 'invoiceflow.local'}`, margin, pageHeight - 9)
    doc.text(`Page ${page} of ${pageCount}`, rightEdge, pageHeight - 9, { align: 'right' })
    doc.setFontSize(7.5)
    doc.setTextColor(150, 150, 160)
    doc.text('Generated with InvoiceFlow', pageWidth / 2, pageHeight - 9, { align: 'center' })
  }

  return doc
}

/** Save the PDF with a clean filename. */
export function downloadInvoicePdf(options: InvoicePdfOptions): void {
  const doc = generateInvoicePdf(options)
  doc.save(`${options.invoice.number.replace(/\s+/g, '-')}.pdf`)
}

/* ---------------------------- helpers ----------------------------- */

function lineAmount(item: Invoice['items'][number]): number {
  const lineSubtotal = item.quantity * item.unitPrice
  const discount =
    item.discountType === 'percentage'
      ? (lineSubtotal * Math.min(100, Math.max(0, item.discountValue))) / 100
      : Math.min(Math.max(0, item.discountValue), lineSubtotal)
  return Math.round((lineSubtotal - discount) * 100) / 100
}

function paymentMethodLabel(method: Payment['method']): string {
  switch (method) {
    case 'bank_transfer':
      return 'Bank Transfer'
    case 'cash':
      return 'Cash'
    case 'credit_card':
      return 'Credit Card'
    default:
      return 'Other'
  }
}
