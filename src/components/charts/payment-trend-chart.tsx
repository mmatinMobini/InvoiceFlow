import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartTooltip } from '@/components/charts/chart-tooltip'

interface Datum {
  key: string
  amount: number
}

/** Payment volume trend line. */
export function PaymentTrendChart({
  data,
  height = 280,
}: {
  data: Datum[]
  height?: number
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
          tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
        />
        <Tooltip
          cursor={{ stroke: 'hsl(var(--primary))', strokeDasharray: '4 4' }}
          content={<ChartTooltip format={(v) => `$${v.toLocaleString('en-US')}`} />}
        />
        <Line
          type="monotone"
          dataKey="amount"
          name="Payments"
          stroke="hsl(var(--chart-3))"
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 5 }}
          animationDuration={900}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
