import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartTooltip } from '@/components/charts/chart-tooltip'
import type { MonthlyPoint } from '@/hooks/useAnalytics'

/** Grouped bars: revenue this year vs the same month last year. */
export function MonthlyComparisonChart({
  data,
  height = 280,
}: {
  data: MonthlyPoint[]
  height?: number
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
        <XAxis
          dataKey="key"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          dy={6}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          width={48}
          tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
        />
        <Tooltip
          cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
          content={<ChartTooltip format={(v) => `$${v.toLocaleString('en-US')}`} />}
        />
        <Bar
          dataKey="revenue"
          name="This year"
          fill="hsl(var(--chart-1))"
          radius={[5, 5, 0, 0]}
          maxBarSize={26}
          animationDuration={900}
        />
        <Bar
          dataKey="previous"
          name="Last year"
          fill="hsl(var(--chart-2) / 0.35)"
          radius={[5, 5, 0, 0]}
          maxBarSize={26}
          animationDuration={900}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
