import { STORAGE_KEYS } from '@/lib/constants'
import { storageService } from '@/services/storage/storageService'
import { generateSeedData } from '@/services/storage/seed'
import { useClientStore } from '@/store/clientStore'
import { useInvoiceStore } from '@/store/invoiceStore'
import { usePaymentStore } from '@/store/paymentStore'
import { DEFAULT_SETTINGS, useSettingsStore } from '@/store/settingsStore'

/**
 * First-launch experience: when no InvoiceFlow data exists yet, fill
 * the stores with a realistic demo dataset so the app (and its charts)
 * look alive immediately. Runs once per browser profile.
 */
export function ensureSeeded(): void {
  if (storageService.getItem<boolean>(STORAGE_KEYS.seeded) === true) return
  applySeed()
}

function applySeed(): void {
  const { clients, invoices, payments, settings } = generateSeedData()
  useClientStore.setState({ clients })
  useInvoiceStore.setState({ invoices })
  usePaymentStore.setState({ payments })
  useSettingsStore.setState({ settings })
  storageService.setItem(STORAGE_KEYS.seeded, true)
}

/**
 * Replace everything with a fresh demo dataset. Stores are emptied
 * first so persist writes the empty state, then re-seeded.
 * Callers should reload afterwards.
 */
export function resetDemoData(): void {
  clearStores()
  applySeed()
}

/** Wipe everything and leave a clean slate with empty defaults. */
export function clearAllData(): void {
  clearStores()
  // Mark as seeded so a reload does not re-populate the demo data.
  storageService.setItem(STORAGE_KEYS.seeded, true)
}

function clearStores(): void {
  useClientStore.setState({ clients: [] })
  useInvoiceStore.setState({ invoices: [] })
  usePaymentStore.setState({ payments: [] })
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS })
  storageService.clearAll()
}
