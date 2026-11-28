import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ChartTooltip } from '@/components/charts/chart-tooltip'
import { INVOICE_STATUS_META } from '@/lib/constants'
import type { StatusSlice } from '@/hooks/useAnalytics'

const STATUS_COLORS: Record<string, string> = {
  paid: 'hsl(var(--chart-4))',
  partially_paid: 'hsl(var(--chart-5))',
  overdue: 'hsl(var(--destructive))',
  sent: 'hsl(var(--chart-3))',
  draft: 'hsl(240 4% 60%)',
  cancelled: 'hsl(240 4% 46%)',
}

interface DonutDatum {
  name: string
  value: number
  color: string
}

/** Invoice status distribution as a labelled donut. */
export function StatusDonutChart({
  slices,
  height = 260,
}: {
  slices: StatusSlice[]
  height?: number
}) {
  const data: DonutDatum[] = slices.map((s) => ({
    name: INVOICE_STATUS_META[s.status].label,
    value: s.count,
    color: STATUS_COLORS[s.status] ?? 'hsl(var(--chart-1))',
  }))

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <ResponsiveContainer width="100%" height={height} className="max-w-[240px]">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="68%"
            outerRadius="92%"
            paddingAngle={3}
            strokeWidth={0}
            animationDuration={800}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip format={(v) => `${v} invoice${v === 1 ? '' : 's'}`} />} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-1 sm:gap-y-1.5">
        {data.map((entry) => (
          <li key={entry.name} className="flex items-center gap-2 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto font-semibold tabular-nums">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
