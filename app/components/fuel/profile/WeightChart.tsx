'use client'

export function WeightChart({ data }: { data: { date: string, weight: number }[] }) {
  if (!data || data.length === 0) return (
    <div className="h-32 flex items-center justify-center border border-white/5 bg-black/20 rounded-xl border-dashed">
      <p className="text-[9px] text-zinc-500 uppercase">Nog geen data beschikbaar</p>
    </div>
  )
  
  const weights = data.map(d => d.weight)
  const minW = Math.min(...weights) - 0.5
  const maxW = Math.max(...weights) + 0.5
  const height = 120
  const width = 300

  const points = data.map((d, i) => {
    let x;
    if (data.length === 1) x = width / 2;
    else x = (i / (data.length - 1)) * width;

    const range = maxW - minW || 1
    const y = height - ((d.weight - minW) / range) * height
    return `${x},${y}`
  }).join(' ')

  return (
    <div className="w-full mb-6">
      <div className="flex justify-between items-end mb-2 px-1">
         <span className="text-[9px] font-black text-zinc-500 uppercase">Start: {data[0].weight}kg</span>
         <span className="text-[9px] font-black text-primary uppercase">Nu: {data[data.length-1].weight}kg</span>
      </div>
      <div className="bg-gradient-to-b from-zinc-900 to-black rounded-xl p-4 border border-white/5 shadow-inner">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-24 overflow-visible">
          <defs>
              <linearGradient id="chartGradient" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#f97316" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
              </linearGradient>
          </defs>
          
          {data.length > 1 && (
            <>
                <path d={`${points} L ${width},${height} L 0,${height} Z`} fill="url(#chartGradient)" stroke="none" />
                <polyline fill="none" stroke="#f97316" strokeWidth="3" points={points} strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}

          {data.map((d, i) => {
               let x;
               if (data.length === 1) x = width / 2;
               else x = (i / (data.length - 1)) * width;

               const range = maxW - minW || 1
               const y = height - ((d.weight - minW) / range) * height
               
               const isLast = i === data.length - 1
               return <circle key={i} cx={x} cy={y} r={isLast ? "5" : "3"} fill={isLast ? "#fff" : "#18181b"} stroke="#f97316" strokeWidth="2" />
          })}
        </svg>
      </div>
    </div>
  )
}