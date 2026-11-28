import { cn } from '@/lib/utils'

/** InvoiceFlow brand mark — layered "invoice + paid" motif. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8', className)} aria-hidden="true">
      <defs>
        <linearGradient id="if-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#if-logo-g)" />
      <path
        d="M22 18h20a2 2 0 0 1 2 2v24a2 2 0 0 1-2 2H22a2 2 0 0 1-2-2V20a2 2 0 0 1 2-2z"
        fill="rgba(255,255,255,0.92)"
      />
      <rect x="25" y="24" width="14" height="3" rx="1.5" fill="#6366f1" />
      <rect x="25" y="31" width="14" height="3" rx="1.5" fill="#c7d2fe" />
      <rect x="25" y="38" width="9" height="3" rx="1.5" fill="#c7d2fe" />
      <circle cx="41" cy="44" r="7" fill="#8b5cf6" />
      <path
        d="M38.5 44l1.8 1.8 3.4-3.6"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
