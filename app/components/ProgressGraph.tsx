'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

interface ProgressGraphProps {
  oefeningNaam: string
  selectedDate: string
  currentUser: string // Interface uitgebreid
}

export default function ProgressGraph({ oefeningNaam, selectedDate, currentUser }: ProgressGraphProps) {
  const [data, setData] = useState<any[]>([])

  useEffect(() => {
    const fetchProgress = async () => {
      const { data: history } = await supabase
        .from('logs')
        .select('datum, sets_data')
        .eq('oefening_naam', oefeningNaam)
        .eq('username', currentUser) // FILTER OP USER
        .lte('datum', selectedDate)
        .order('datum', { ascending: true })

      if (history) {
        const chartData = history.map(log => {
          // Pak max gewicht van working sets (negeer warmups voor zuivere grafiek)
          const validWeights = log.sets_data
            .filter((s: any) => s.type !== 'warmup')
            .map((s: any) => parseFloat(s.gewicht) || 0);
          
          const maxWeight = validWeights.length > 0 ? Math.max(...validWeights) : 0;
          
          return {
            datum: new Date(log.datum).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }),
            gewicht: maxWeight
          }
        }).filter(d => d.gewicht > 0) // Alleen dagen met echte data tonen
        
        setData(chartData)
      }
    }

    fetchProgress()
  }, [oefeningNaam, selectedDate, currentUser]) // Refresh als user wisselt

  if (data.length < 2) return null;

  return (
    <div className="h-32 w-full mt-4 bg-zinc-50/50 dark:bg-zinc-800/30 rounded-3xl p-2 border border-zinc-100 dark:border-zinc-800">
      <p className="text-[8px] font-black text-zinc-400 uppercase tracking-widest ml-2 mb-1">Jouw Trend (kg)</p>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" opacity={0.5} />
          <XAxis dataKey="datum" hide />
          <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
          <Tooltip 
            contentStyle={{ 
              borderRadius: '16px', 
              border: 'none', 
              boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
              fontSize: '10px',
              fontWeight: 'bold',
              backgroundColor: '#18181b',
              color: '#fff'
            }}
            itemStyle={{ color: '#3b82f6' }}
            labelStyle={{ display: 'none' }}
          />
          <Line 
            type="monotone" 
            dataKey="gewicht" 
            stroke="#3b82f6" 
            strokeWidth={3} 
            dot={{ fill: '#3b82f6', r: 3, strokeWidth: 0 }}
            activeDot={{ r: 6, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}