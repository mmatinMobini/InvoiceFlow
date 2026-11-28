import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, isValid, parseISO, differenceInCalendarDays } from 'date-fns'
import type { CurrencyCode } from '@/types'
import { ZERO_DECIMAL_CURRENCIES } from '@/lib/constants'

/* ------------------------------ CSS ------------------------------ */

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/* ------------------------------ IDs ------------------------------ */

let idCounter = 0

/** Collision-safe, environment-independent unique id. */
export function uid(prefix = 'id'): string {
  idCounter += 1
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

/* ---------------------------- Numbers ---------------------------- */

/** Round to 2 decimals without float drift. */
export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Clamp a number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/* --------------------------- Currency ---------------------------- */

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const decimals = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(amount)
  } catch {
    return `$${round2(amount).toFixed(decimals)}`
  }
}

/* ----------------------------- Dates ----------------------------- */

/**
 * Parse an ISO date string (yyyy-MM-dd or full ISO) into a Date.
 * Returns null when the value is missing or invalid.
 */
export function parseDate(value?: string | null): Date | null {
  if (!value) return null
  const parsed = parseISO(value)
  return isValid(parsed) ? parsed : null
}

export function formatDate(value?: string | null, pattern = 'MMM d, yyyy'): string {
  const date = parseDate(value)
  return date ? format(date, pattern) : '—'
}

/** Today's date as an ISO yyyy-MM-dd string (local timezone). */
export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

/** Add days to an ISO date string, returning an ISO date string. */
export function addDaysISO(iso: string, days: number): string {
  const date = parseDate(iso) ?? new Date()
  date.setDate(date.getDate() + days)
  return format(date, 'yyyy-MM-dd')
}

/** Signed day difference: dueDate − reference (positive = due later). */
export function daysBetween(fromISO: string, toISO: string): number {
  const from = parseDate(fromISO)
  const to = parseDate(toISO)
  if (!from || !to) return 0
  return differenceInCalendarDays(to, from)
}

/* ---------------------------- Strings ---------------------------- */

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

/* ---------------------------- Numbers ---------------------------- */

export function formatNumber(value: number, maxFraction = 2): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: maxFraction }).format(value)
}

/** Percentage change between two non-negative values; null when undefined. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}
