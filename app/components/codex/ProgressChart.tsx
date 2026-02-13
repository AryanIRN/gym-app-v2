'use client'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'

interface ProgressChartProps {
  data: { date: string; value: number }[]
  color?: string
}

// DEFAULT KLEUR IS NU JOUW CSS THEMA VARIABELE
export default function ProgressChart({ data, color = "var(--primary)" }: ProgressChartProps) {
  if (!data || data.length < 2) {
    return (
      // Border is nu Theme Aware
      <div className="h-[200px] flex items-center justify-center border border-dashed border-primary/20 rounded-xl bg-black/20">
        <p className="text-[10px] text-zinc-600 font-bold uppercase">Nog niet genoeg data voor grafiek</p>
      </div>
    )
  }

  // Formatteer datum voor X-as (bijv 2024-02-12 -> 12/02)
  const formatXAxis = (tickItem: string) => {
    try {
      const date = new Date(tickItem)
      return `${date.getDate()}/${date.getMonth() + 1}`
    } catch (e) {
      return tickItem
    }
  }

  return (
    <div className="h-[250px] w-full mt-4 select-none">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            {/* GRADIENT GEBRUIKT NU OOK VAR(--PRIMARY) */}
            <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
              <stop offset="95%" stopColor={color} stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} opacity={0.5} />
          <XAxis 
            dataKey="date" 
            tickFormatter={formatXAxis} 
            stroke="#52525b" 
            tick={{ fontSize: 10 }} 
            tickLine={false}
            axisLine={false}
            minTickGap={30}
          />
          <YAxis 
            stroke="#52525b" 
            tick={{ fontSize: 10 }} 
            tickLine={false}
            axisLine={false}
            domain={['auto', 'auto']} // Zoom automatisch in op de range
          />
          <Tooltip 
            // TOOLTIP BORDER IS NU THEME AWARE
            contentStyle={{ backgroundColor: '#09090b', borderColor: 'var(--primary)', borderWidth: '1px', borderRadius: '12px', fontSize: '12px', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.5)' }}
            itemStyle={{ color: '#fff', fontWeight: 'bold' }}
            labelStyle={{ color: '#71717a', marginBottom: '0.25rem', fontSize: '10px', textTransform: 'uppercase', fontWeight: '900', letterSpacing: '0.1em' }}
            formatter={(value: any) => [`${value} kg`, 'Max']}
            labelFormatter={(label) => new Date(label).toLocaleDateString('nl-NL')}
            cursor={{ stroke: 'var(--primary)', strokeWidth: 1, strokeDasharray: '4 4' }}
          />
          <Area 
            type="monotone" 
            dataKey="value" 
            stroke={color} 
            fillOpacity={1} 
            fill="url(#colorValue)" 
            strokeWidth={3}
            activeDot={{ r: 6, strokeWidth: 0, fill: '#fff' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}