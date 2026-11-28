import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
  /** Renders a soft floating 3D scene around the icon. */
  illustration?: boolean
}

/**
 * Consistent, friendly empty state with a subtle floating illustration.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  illustration = true,
}: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      {illustration && (
        <div className="perspective-800 mb-5">
          <motion.div
            initial={{ opacity: 0, y: 12, rotateX: 12 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="preserve-3d relative flex h-20 w-20 items-center justify-center"
          >
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/15 to-chart-2/15 shadow-glow" />
            <div className="absolute -inset-3 -z-10 rounded-3xl bg-gradient-to-br from-primary/5 to-chart-2/5" />
            <div className="absolute -right-2 -top-2 h-6 w-6 animate-float-slow rounded-lg border bg-card shadow-soft" />
            <div className="absolute -bottom-2 -left-2 h-4 w-4 animate-float rounded-md border bg-card shadow-soft" />
            <Icon className="relative h-8 w-8 text-primary" strokeWidth={1.75} />
          </motion.div>
        </div>
      )}
      <h3 className="text-base font-semibold">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
