import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

interface Point {
  date: string
  balance: number
}

function ChartTooltip({ active, payload, label }: {
  active?: boolean
  payload?: { value: number }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <p>{label}</p>
      <strong>{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(payload[0].value)}</strong>
    </div>
  )
}

export default function EquityChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 18, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d2f36b" stopOpacity={0.2} />
            <stop offset="100%" stopColor="#d2f36b" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#292b27" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(5)} stroke="#6c7068" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} dy={10} />
        <YAxis tickFormatter={(value: number) => `$${Math.round(value / 1000)}k`} stroke="#6c7068" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={42} />
        <Tooltip content={<ChartTooltip />} />
        <Area type="monotone" dataKey="balance" stroke="#d2f36b" strokeWidth={2.5} fill="url(#equity-fill)" activeDot={{ r: 5, fill: '#d2f36b', stroke: '#171816', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
