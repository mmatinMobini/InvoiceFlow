import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/globals.css'
import { ensureSeeded } from '@/store/bootstrap'

// Populate the demo dataset on first launch (before first render so the
// dashboard never flashes empty).
try {
  ensureSeeded()
} catch (error) {
  // Storage may be unavailable (private mode) — the app still runs in memory.
  console.warn('InvoiceFlow: seeding skipped', error)
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
