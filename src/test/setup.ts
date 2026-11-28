import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll, vi } from 'vitest'

/* --------------------------------------------------------------- */
/*  Polyfills that jsdom lacks but Radix UI depends on.            */
/* --------------------------------------------------------------- */

beforeAll(() => {
  // Element.prototype.hasPointerCapture / setPointerCapture / releasePointerCapture
  // are used by @radix-ui/react-select and friends.
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = vi.fn(() => false)
    Element.prototype.setPointerCapture = vi.fn()
    Element.prototype.releasePointerCapture = vi.fn()
  }

  // jsdom doesn't implement scrollIntoView — Radix Select uses it.
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn()
  }

  // window.matchMedia for components that depend on it (themes, sheets, etc.).
  // Framer Motion needs addListener/removeListener with a proper callback pattern.
  if (!window.matchMedia) {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    }))
  }

  // Framer Motion reduced-motion hook needs matchMedia('(prefers-reduced-motion: reduce)')
  // to work without throwing. Provide a stable mock.
  if (typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').addListener) {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes('reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    }))
  }
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  vi.restoreAllMocks()
})
