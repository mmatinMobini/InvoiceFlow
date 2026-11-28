import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { STORAGE_KEYS } from '@/lib/constants'
import { createZustandStorage } from '@/services/storage/storageService'
import type { CurrencyCode, PaymentTerms, Settings, TaxType, ThemePreference } from '@/types'

export const DEFAULT_SETTINGS: Settings = {
  business: {
    name: 'Your Business Name',
    email: '',
    phone: '',
    address: '',
  },
  defaultCurrency: 'USD',
  defaultTaxRate: 0,
  defaultTaxType: 'percentage',
  defaultPaymentTerms: 'net_15',
  invoiceNumberPrefix: 'INV-',
  nextInvoiceNumber: 1001,
  defaultNotes: 'Thank you for your business!',
  defaultTerms:
    'Payment due within the stated terms. Late payments may incur a 1.5% monthly interest charge.',
  theme: 'system',
}

interface SettingsStore {
  settings: Settings
  updateSettings: (patch: Partial<Settings>) => void
  updateBusiness: (patch: Partial<Settings['business']>) => void
  setTheme: (theme: ThemePreference) => void
  setDefaultTax: (rate: number, type: TaxType) => void
  /** Current invoice number without consuming it. */
  peekNextInvoiceNumber: () => string
  /** Reserve the next invoice number and advance the counter. */
  consumeNextInvoiceNumber: () => string
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,

      updateSettings: (patch) =>
        set((state) => ({ settings: { ...state.settings, ...patch } })),

      updateBusiness: (patch) =>
        set((state) => ({
          settings: { ...state.settings, business: { ...state.settings.business, ...patch } },
        })),

      setTheme: (theme) =>
        set((state) => ({ settings: { ...state.settings, theme } })),

      setDefaultTax: (rate, type) =>
        set((state) => ({
          settings: { ...state.settings, defaultTaxRate: rate, defaultTaxType: type },
        })),

      peekNextInvoiceNumber: () =>
        `${get().settings.invoiceNumberPrefix}${get().settings.nextInvoiceNumber}`,

      consumeNextInvoiceNumber: () => {
        const { settings } = get()
        const number = `${settings.invoiceNumberPrefix}${settings.nextInvoiceNumber}`
        set({ settings: { ...settings, nextInvoiceNumber: settings.nextInvoiceNumber + 1 } })
        return number
      },
    }),
    {
      name: STORAGE_KEYS.settings,
      storage: createJSONStorage(() => createZustandStorage()),
    },
  ),
)

/** Convenience typed setters used by the settings form. */
export const settingsActions = {
  setCurrency: (currency: CurrencyCode) =>
    useSettingsStore.getState().updateSettings({ defaultCurrency: currency }),
  setPaymentTerms: (terms: PaymentTerms) =>
    useSettingsStore.getState().updateSettings({ defaultPaymentTerms: terms }),
}
