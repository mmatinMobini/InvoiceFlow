import { copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

// GitHub Pages serves 404.html for unknown paths. Shipping the SPA shell there
// lets React Router handle deep links (e.g. /InvoiceFlow/invoices/123) on refresh.
const index = resolve('dist', 'index.html')
const fallback = resolve('dist', '404.html')

if (!existsSync(index)) {
  throw new Error('dist/index.html not found — run the Vite build first.')
}

copyFileSync(index, fallback)
console.log('Created dist/404.html (SPA fallback).')
