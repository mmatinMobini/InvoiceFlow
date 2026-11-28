import { cn, formatNumber } from '@/lib/utils'

export interface ChartTooltipEntry {
  name?: string
  value?: number | string
  color?: string
  dataKey?: string | number
}

interface ChartTooltipProps {
  active?: boolean
  label?: string | number
  entries?: ChartTooltipEntry[]
  /** Formatter applied to numeric values. */
  format?: (value: number) => string
  labelFormatter?: (label: string | number) => string
}

/**
 * Consistent, theme-aware tooltip for all Recharts visualisations.
 */
export function ChartTooltip({
  active,
  label,
  entries,
  format = (v) => formatNumber(v),
  labelFormatter,
}: ChartTooltipProps) {
  if (!active || !entries || entries.length === 0) return null

  return (
    <div className="rounded-lg border bg-popover px-3 py-2 shadow-pop">
      {label !== undefined && (
        <p className="mb-1 text-xs font-medium text-muted-foreground">
          {labelFormatter ? labelFormatter(label) : label}
        </p>
      )}
      <div className="space-y-1">
        {entries.map((entry, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto font-semibold tabular-nums">
              {typeof entry.value === 'number' ? format(entry.value) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export { cn }
