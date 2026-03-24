'use client'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'

interface ProgressChartProps {
  data: { date: string; value: number }[]
  color?: string
  weightPR?: number // NIEUW: Om je zwaarste gewicht te laten zien
}

export default function ProgressChart({ data, color = "var(--primary)", weightPR }: ProgressChartProps) {
  if (!data || data.length < 2) {
    return (
      <div className="h-[200px] flex items-center justify-center border border-dashed border-primary/20 rounded-xl bg-black/20">
        <p className="text-[10px] text-neutral-600 font-black uppercase tracking-widest">Insufficient data points</p>
      </div>
    )
  }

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
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
          <defs>
            <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.4}/>
              <stop offset="95%" stopColor={color} stopOpacity={0}/>
            </linearGradient>
          </defs>
          
          <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} opacity={0.3} />
          
          <XAxis 
            dataKey="date" 
            tickFormatter={formatXAxis} 
            stroke="#52525b" 
            tick={{ fontSize: 9, fontWeight: 'bold' }} 
            tickLine={false}
            axisLine={false}
            minTickGap={30}
          />
          
          <YAxis 
            stroke="#52525b" 
            tick={{ fontSize: 9, fontWeight: 'bold' }} 
            tickLine={false}
            axisLine={false}
            domain={['dataMin - 5', 'dataMax + 5']}
          />
          
          <Tooltip 
            contentStyle={{ backgroundColor: '#09090b', borderColor: 'var(--primary)', borderWidth: '1px', borderRadius: '12px', fontSize: '10px', boxShadow: '0 10px 30px rgba(0,0,0,0.8)' }}
            itemStyle={{ color: '#fff', fontWeight: 'bold' }}
            labelStyle={{ color: '#71717a', marginBottom: '4px', fontSize: '8px', textTransform: 'uppercase', fontWeight: '900' }}
            formatter={(value: any) => [`${value} kg`, 'Strength (1RM)']}
            labelFormatter={(label) => new Date(label).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}
            cursor={{ stroke: 'var(--primary)', strokeWidth: 1, strokeDasharray: '4 4' }}
          />

          {/* REFERENTIE LIJN: Je zwaarste single record ooit */}
          {weightPR && (
            <ReferenceLine 
                y={weightPR} 
                stroke="#f59e0b" 
                strokeDasharray="3 3" 
                label={{ 
                    position: 'insideBottomRight', 
                    value: `PB: ${weightPR}kg`, 
                    fill: '#f59e0b', 
                    fontSize: 8, 
                    fontWeight: 'bold' 
                }} 
            />
          )}

          <Area 
            type="monotone" 
            dataKey="value" 
            stroke={color} 
            fillOpacity={1} 
            fill="url(#colorValue)" 
            strokeWidth={4}
            animationDuration={2000}
            activeDot={{ r: 6, strokeWidth: 0, fill: '#fff' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}