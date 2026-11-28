import { motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { AnimatedNumber } from '@/components/shared/animated-number'
import { cn } from '@/lib/utils'

export interface StatCardProps {
  label: string
  value: number
  format: (value: number) => string
  icon: LucideIcon
  iconClassName?: string
  delta?: number | null
  deltaLabel?: string
  hint?: string
  onClick?: () => void
  index?: number
}

/**
 * Dashboard metric card with count-up animation, icon chip and an
 * optional period-over-period delta. Lifts slightly on hover.
 */
export function StatCard({
  label,
  value,
  format,
  icon: Icon,
  iconClassName,
  delta,
  deltaLabel = 'vs last 30 days',
  hint,
  onClick,
  index = 0,
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06, ease: 'easeOut' }}
      whileHover={{ y: -3 }}
      className="perspective-800"
    >
      <Card
        onClick={onClick}
        className={cn(
          'group relative overflow-hidden p-5',
          onClick && 'cursor-pointer hover:shadow-lift',
        )}
      >
        {/* soft accent wash */}
        <div className="pointer-events-none absolute inset-x-0 -top-16 h-24 bg-gradient-to-b from-primary/[0.07] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
              <AnimatedNumber value={value} format={format} />
            </div>
            {delta !== undefined && (
              <div className="mt-2 flex items-center gap-1.5 text-xs">
                {delta === null ? (
                  <span className="text-muted-foreground">No prior data</span>
                ) : (
                  <>
                    <span
                      className={cn(
                        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold',
                        delta >= 0
                          ? 'bg-success/10 text-success'
                          : 'bg-destructive/10 text-destructive',
                      )}
                    >
                      {delta >= 0 ? (
                        <ArrowUpRight className="h-3 w-3" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3" />
                      )}
                      {Math.abs(delta).toFixed(1)}%
                    </span>
                    <span className="text-muted-foreground">{deltaLabel}</span>
                  </>
                )}
              </div>
            )}
            {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
          </div>
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105',
              iconClassName ?? 'bg-primary/10 text-primary',
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </Card>
    </motion.div>
  )
}
