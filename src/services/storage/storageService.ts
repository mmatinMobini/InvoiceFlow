import { STORAGE_KEYS, STORAGE_VERSION } from '@/lib/constants'

/* ------------------------------------------------------------------ */
/*  Local storage service                                              */
/* ------------------------------------------------------------------ */
/*
 *  The single place where persistence happens. Zustand stores never
 *  touch `window.localStorage` directly — they depend on this module.
 *  Swapping this file for an HTTP-backed implementation later keeps
 *  every store, hook and component unchanged.
 */

export class StorageUnavailableError extends Error {
  constructor() {
    super('Local storage is not available in this environment.')
    this.name = 'StorageUnavailableError'
  }
}

const NAMESPACE = 'invoiceflow'
const fullKey = (key: string) => `${NAMESPACE}:${key}`

function assertAvailable(): void {
  try {
    const probe = `${NAMESPACE}:__probe__`
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
  } catch {
    throw new StorageUnavailableError()
  }
}

function safeParse<T>(raw: string | null): T | null {
  if (raw === null) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export const storageService = {
  isAvailable(): boolean {
    try {
      assertAvailable()
      return true
    } catch {
      return false
    }
  },

  /** Read a JSON value, or null when missing/corrupt. */
  getItem<T>(key: string): T | null {
    try {
      return safeParse<T>(window.localStorage.getItem(fullKey(key)))
    } catch {
      return null
    }
  },

  /** Write a JSON value. Returns false when storage failed (quota, etc.). */
  setItem<T>(key: string, value: T): boolean {
    try {
      window.localStorage.setItem(fullKey(key), JSON.stringify(value))
      return true
    } catch {
      return false
    }
  },

  removeItem(key: string): void {
    try {
      window.localStorage.removeItem(fullKey(key))
    } catch {
      /* ignore */
    }
  },

  /** Remove every InvoiceFlow key (keeps other apps' data untouched). */
  clearAll(): void {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith(`${NAMESPACE}:`))
        .forEach((k) => window.localStorage.removeItem(k))
    } catch {
      /* ignore */
    }
  },

  /** Serialised snapshot of all app data — used by Settings → Export. */
  exportAll(): string {
    const snapshot: Record<string, unknown> = {
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
    }
    for (const key of Object.values(STORAGE_KEYS)) {
      const value = storageService.getItem(key)
      if (value !== null) snapshot[key] = value
    }
    return JSON.stringify(snapshot, null, 2)
  },

  /** Restore a snapshot produced by `exportAll`. */
  importAll(json: string): boolean {
    const data = safeParse<Record<string, unknown>>(json)
    if (!data) return false
    let ok = true
    for (const key of Object.values(STORAGE_KEYS)) {
      if (key in data) {
        ok = storageService.setItem(key, data[key]) && ok
      }
    }
    return ok
  },
}

/**
 * Zustand `PersistStorage` adapter built on top of the service, so
 * store hydration/persistence flows through the same layer.
 */
export function createZustandStorage(): {
  getItem: (name: string) => string | null
  setItem: (name: string, value: string) => void
  removeItem: (name: string) => void
} {
  return {
    getItem: (name) => {
      const raw = window.localStorage.getItem(fullKey(name))
      return raw
    },
    setItem: (name, value) => {
      try {
        window.localStorage.setItem(fullKey(name), value)
      } catch {
        /* quota exceeded — data stays in memory for the session */
      }
    },
    removeItem: (name) => {
      window.localStorage.removeItem(fullKey(name))
    },
  }
}
