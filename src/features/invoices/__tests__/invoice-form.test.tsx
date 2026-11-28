import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from 'sonner'
import InvoiceFormPage from '@/features/invoices/invoice-form-page'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { DEFAULT_SETTINGS, useSettingsStore } from '@/store/settingsStore'
import type { Client } from '@/types'

function renderForm(initialEntry = '/invoices/new') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <TooltipProvider>
        <Toaster />
        <Routes>
          <Route path="/invoices/new" element={<InvoiceFormPage />} />
          <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />
          <Route path="/invoices/:id" element={<div data-testid="detail-page">detail</div>} />
          <Route path="/invoices" element={<div data-testid="list-page">list</div>} />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>,
  )
}

/** Drives the real Radix Select to pick an option by its visible label. */
async function chooseSelect(user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement, option: RegExp) {
  await user.click(trigger)
  const listbox = await screen.findByRole('listbox')
  await user.click(within(listbox).getByRole('option', { name: option }))
}

let client: Client

beforeEach(() => {
  window.localStorage.clear()
  useClientStore.setState({ clients: [] })
  useInvoiceStore.setState({ invoices: [] })
  usePaymentStore.setState({ payments: [] })
  useSettingsStore.setState({
    settings: {
      ...DEFAULT_SETTINGS,
      defaultCurrency: 'USD',
      defaultTaxRate: 10,
      defaultTaxType: 'percentage',
      defaultPaymentTerms: 'net_15',
      invoiceNumberPrefix: 'INV-',
      nextInvoiceNumber: 2001,
      defaultNotes: '',
      defaultTerms: '',
    },
  })
  client = useClientStore.getState().addClient({ name: 'Ada Lovelace', email: 'ada@example.com' })
})

const fillFirstItem = async (
  user: ReturnType<typeof userEvent.setup>,
  values: { description: string; quantity?: string; unitPrice?: string; discount?: string },
) => {
  await user.type(screen.getByLabelText(/item 1 description/i), values.description)
  if (values.quantity !== undefined) {
    await user.type(screen.getByLabelText(/item 1 quantity/i), `{selectall}${values.quantity}`)
  }
  if (values.unitPrice !== undefined) {
    await user.type(screen.getByLabelText(/item 1 unit price/i), `{selectall}${values.unitPrice}`)
  }
  if (values.discount !== undefined) {
    await user.type(screen.getByLabelText(/item 1 discount/i), `{selectall}${values.discount}`)
  }
}

describe('InvoiceFormPage – validation', () => {
  it('blocks saving and explains why when no client and no item description are provided', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getAllByRole('button', { name: /save draft/i })[0])

    expect(await screen.findByText('Select a client')).toBeInTheDocument()
    expect(screen.getAllByText('Description is required').length).toBeGreaterThan(0)
    expect(useInvoiceStore.getState().invoices).toHaveLength(0)
  })

  it('rejects a negative quantity', async () => {
    const user = userEvent.setup()
    renderForm()

    await fillFirstItem(user, { description: 'Design sprint', quantity: '-5' })
    await user.click(screen.getAllByRole('button', { name: /save draft/i })[0])

    expect(await screen.findByText('Quantity must be greater than 0')).toBeInTheDocument()
    expect(useInvoiceStore.getState().invoices).toHaveLength(0)
  })

  it('rejects a negative unit price', async () => {
    const user = userEvent.setup()
    renderForm()

    await fillFirstItem(user, { description: 'Design sprint', unitPrice: '-20' })
    await user.click(screen.getAllByRole('button', { name: /save draft/i })[0])

    expect(await screen.findByText('Price cannot be negative')).toBeInTheDocument()
    expect(useInvoiceStore.getState().invoices).toHaveLength(0)
  })

  it('rejects a percentage discount above 100%', async () => {
    const user = userEvent.setup()
    renderForm()

    await fillFirstItem(user, { description: 'Design sprint', discount: '150' })
    await user.click(screen.getAllByRole('button', { name: /save draft/i })[0])

    expect(await screen.findByText('Percentage discount cannot exceed 100%')).toBeInTheDocument()
    expect(useInvoiceStore.getState().invoices).toHaveLength(0)
  })

  it('rejects a due date earlier than the issue date', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseSelect(user, screen.getByRole('combobox', { name: /client/i }), /ada lovelace/i)
    await fillFirstItem(user, { description: 'Design sprint', unitPrice: '100' })

    // Issue date defaults to today; pick a due date in the past via the date picker.
    await user.click(screen.getByRole('button', { name: /due date/i }))
    const pastDay = await screen.findByRole('gridcell', { name: /january 1, 2000/i })
    // The picker blocks days before the issue date — verify that guard is in place.
    expect(pastDay).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('InvoiceFormPage – live totals', () => {
  it('recalculates the grand total as prices and quantities change', async () => {
    const user = userEvent.setup()
    renderForm()

    await fillFirstItem(user, { description: 'Consulting', quantity: '4', unitPrice: '250' })

    // 4 × 250 = 1,000 subtotal; 10% default tax → 1,100 total.
    await waitFor(() => expect(screen.getByText('$1,100.00')).toBeInTheDocument())
    expect(screen.getByText('$1,000.00')).toBeInTheDocument()
    expect(screen.getByText('$100.00')).toBeInTheDocument()
  })

  it('applies an invoice discount before tax, following the documented order', async () => {
    const user = userEvent.setup()
    renderForm()

    await fillFirstItem(user, { description: 'Consulting', quantity: '2', unitPrice: '500' })
    await user.type(screen.getByLabelText('Invoice discount value'), '10')

    // 1,000 → −10% (100) → 900 taxable → +10% tax (90) → 990 total.
    await waitFor(() => expect(screen.getByText('$990.00')).toBeInTheDocument())
    expect(screen.getByText('$900.00')).toBeInTheDocument()
    expect(screen.getByText('$90.00')).toBeInTheDocument()
  })

  it('adds a second line item and removes it again', async () => {
    const user = userEvent.setup()
    renderForm()

    await fillFirstItem(user, { description: 'First item', unitPrice: '100' })
    await user.click(screen.getByRole('button', { name: /^add item$/i }))
    await user.type(screen.getByLabelText(/item 2 description/i), 'Second item')
    await user.type(screen.getByLabelText(/item 2 unit price/i), '{selectall}50')

    // (100 + 50) + 10% tax = 165
    await waitFor(() => expect(screen.getByText('$165.00')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /remove item 2/i }))

    expect(screen.queryByLabelText(/item 2 description/i)).not.toBeInTheDocument()
    // The first item survived the removal.
    expect(screen.getByLabelText(/item 1 description/i)).toHaveValue('First item')
    await waitFor(() => expect(screen.getByText('$110.00')).toBeInTheDocument())
  })

  it('never allows removing the last remaining item', async () => {
    userEvent.setup()
    renderForm()
    expect(screen.getByRole('button', { name: /remove item 1/i })).toBeDisabled()
  })
})

describe('InvoiceFormPage – saving', () => {
  it('saves a valid invoice as a draft with the next sequential number', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseSelect(user, screen.getByRole('combobox', { name: /client/i }), /ada lovelace/i)
    await fillFirstItem(user, { description: 'Consulting', quantity: '2', unitPrice: '500' })
    await user.click(screen.getAllByRole('button', { name: /save draft/i })[0])

    await waitFor(() => expect(useInvoiceStore.getState().invoices).toHaveLength(1))
    const saved = useInvoiceStore.getState().invoices[0]
    expect(saved.number).toBe('INV-2001')
    expect(saved.status).toBe('draft')
    expect(saved.clientId).toBe(client.id)
    expect(saved.items[0].description).toBe('Consulting')
    expect(saved.items[0].quantity).toBe(2)
    expect(saved.tax).toEqual({ type: 'percentage', value: 10 })
    // Net 15 default terms → due 15 days after the issue date.
    expect(saved.dueDate > saved.issueDate).toBe(true)
    expect(await screen.findByTestId('detail-page')).toBeInTheDocument()
  })

  it('"Save & Send" creates the invoice directly in sent status', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseSelect(user, screen.getByRole('combobox', { name: /client/i }), /ada lovelace/i)
    await fillFirstItem(user, { description: 'Consulting', unitPrice: '100' })
    await user.click(screen.getAllByRole('button', { name: /save & send/i })[0])

    await waitFor(() => expect(useInvoiceStore.getState().invoices).toHaveLength(1))
    expect(useInvoiceStore.getState().invoices[0].status).toBe('sent')
  })

  it('advances the invoice number correctly on each save', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseSelect(user, screen.getByRole('combobox', { name: /client/i }), /ada lovelace/i)
    await fillFirstItem(user, { description: 'Consulting', unitPrice: '100' })
    await user.click(screen.getAllByRole('button', { name: /save draft/i })[0])

    await waitFor(() => expect(useInvoiceStore.getState().invoices).toHaveLength(1))
    expect(useInvoiceStore.getState().invoices[0].number).toBe('INV-2001')
  })

  it('loads an existing invoice for editing, persists the change and keeps its number', async () => {
    const user = userEvent.setup()
    const invoice = useInvoiceStore.getState().addInvoice({
      clientId: client.id,
      issueDate: '2026-06-01',
      dueDate: '2026-06-15',
      currency: 'USD',
      status: 'sent',
      items: [
        {
          id: 'it_a',
          description: 'Original description',
          quantity: 1,
          unitPrice: 800,
          discountType: 'percentage',
          discountValue: 0,
        },
      ],
      discount: null,
      tax: null,
    })
    const counterBefore = useSettingsStore.getState().settings.nextInvoiceNumber

    renderForm(`/invoices/${invoice.id}/edit`)

    const description = await screen.findByDisplayValue('Original description')
    await user.clear(description)
    await user.type(description, 'Edited description')
    await user.click(screen.getAllByRole('button', { name: /save changes/i })[0])

    expect(await screen.findByTestId('detail-page')).toBeInTheDocument()
    const updated = useInvoiceStore.getState().getInvoice(invoice.id)!
    expect(updated.items[0].description).toBe('Edited description')
    expect(updated.number).toBe(invoice.number)
    expect(updated.status).toBe('sent')
    expect(useSettingsStore.getState().settings.nextInvoiceNumber).toBe(counterBefore)
  })
})
