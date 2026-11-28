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

interface Datum {
  name: string
  revenue: number
}

/** Horizontal bars — revenue by client, highest first. */
export function ClientRevenueChart({
  data,
  height = 320,
}: {
  data: Datum[]
  height?: number
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
        <XAxis
          type="number"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={130}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'hsl(var(--foreground))' }}
        />
        <Tooltip
          cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
          content={<ChartTooltip format={(v) => `$${v.toLocaleString('en-US')}`} />}
        />
        <Bar
          dataKey="revenue"
          name="Revenue"
          fill="hsl(var(--chart-1))"
          radius={[0, 5, 5, 0]}
          maxBarSize={18}
          animationDuration={800}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
