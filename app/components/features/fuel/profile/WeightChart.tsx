'use client'
import { useState } from 'react'
import { TrendingDown, TrendingUp, Scale, Calendar } from 'lucide-react'

export function WeightChart({ data }: { data: { date: string, weight: number }[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  if (!data || data.length === 0) return (
    <div className="h-40 flex flex-col items-center justify-center border-2 border-dashed border-white/5 bg-neutral-900/20 rounded-[2rem]">
      <Scale size={24} className="text-neutral-800 mb-2" />
      <p className="text-[10px] text-neutral-700 font-black uppercase tracking-[0.2em]">Awaiting Bio-Data...</p>
    </div>
  )
  
  const weights = data.map(d => d.weight)
  const lastW = weights[weights.length - 1]
  const firstW = weights[0]
  const diff = lastW - firstW
  
  const minW = Math.min(...weights) - 1
  const maxW = Math.max(...weights) + 1
  const height = 140
  const width = 400

  const getCoords = (i: number, val: number) => {
    const x = (i / (data.length - 1 || 1)) * width
    const range = maxW - minW || 1
    const y = height - ((val - minW) / range) * height
    return { x, y }
  }

  const points = data.map((d, i) => getCoords(i, d.weight))
  
  // Bezier Curve Path
  const pathData = points.reduce((acc, point, i, a) => {
    if (i === 0) return `M ${point.x},${point.y}`
    const p0 = a[i - 1]
    const cp1x = p0.x + (point.x - p0.x) / 2
    const cp2x = p0.x + (point.x - p0.x) / 2
    return `${acc} C ${cp1x},${p0.y} ${cp2x},${point.y} ${point.x},${point.y}`
  }, "")

  const fillPath = `${pathData} L ${width},${height} L 0,${height} Z`

  // Data voor het actieve punt (of de laatste als niks geselecteerd is)
  const displayPoint = activeIndex !== null ? data[activeIndex] : data[data.length - 1]
  const isViewingHistory = activeIndex !== null && activeIndex !== data.length - 1

  return (
    <div className="w-full space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-1000">
      
      {/* DYNAMIC DATA READOUT */}
      <div className="flex justify-between items-start px-2 h-12">
        <div className="space-y-1">
          <p className="text-[8px] font-black text-neutral-600 uppercase tracking-[0.3em]">
            {isViewingHistory ? 'Historical Record' : 'Net Progress'}
          </p>
          {isViewingHistory ? (
            <div className="flex items-center gap-2 text-blue-400">
              <Calendar size={14} />
              <span className="text-sm font-black uppercase tracking-tighter">
                {new Date(displayPoint.date).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short' })}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className={`text-2xl font-black italic tracking-tighter ${diff <= 0 ? 'text-green-500' : 'text-blue-500'}`}>
                {diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)}<span className="text-[10px] ml-1 not-italic">KG</span>
              </span>
            </div>
          )}
        </div>

        <div className="text-right">
          <p className="text-[8px] font-black text-neutral-600 uppercase tracking-[0.3em] mb-1">
             {isViewingHistory ? 'Weight at Entry' : 'Current Status'}
          </p>
          <p className={`text-2xl font-black italic transition-colors ${isViewingHistory ? 'text-blue-400' : 'text-white'}`}>
            {displayPoint.weight}<span className="text-[10px] text-neutral-500 ml-1">KG</span>
          </p>
        </div>
      </div>

      {/* CHART CONTAINER */}
      <div 
        className="relative bg-[#0a0a0a] border border-white/5 rounded-[2.5rem] p-6 shadow-2xl overflow-hidden group touch-none"
        onMouseLeave={() => setActiveIndex(null)}
      >
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" 
             style={{ backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, backgroundSize: '40px 40px' }} />

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible relative z-10">
          <defs>
            <linearGradient id="weightGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity={isViewingHistory ? "0.1" : "0.3"} />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          
          {/* Scanner Line */}
          {activeIndex !== null && (
            <line 
              x1={points[activeIndex].x} y1="0" 
              x2={points[activeIndex].x} y2={height} 
              stroke="#3b82f6" strokeWidth="1" strokeDasharray="4"
              className="animate-in fade-in duration-200"
            />
          )}

          {data.length > 1 && (
            <>
              <path d={fillPath} fill="url(#weightGradient)" className="transition-all duration-500" />
              <path 
                d={pathData} 
                fill="none" 
                stroke="#3b82f6" 
                strokeWidth="4" 
                strokeLinecap="round" 
                className="drop-shadow-[0_0_10px_rgba(59,130,246,0.5)] opacity-80"
              />
            </>
          )}

          {/* Points & Hit Areas */}
          {points.map((p, i) => {
            const isActive = activeIndex === i;
            const isLast = i === data.length - 1;

            return (
              <g key={i}>
                {/* Invisible Hit Area for better touch support */}
                <rect 
                  x={p.x - 20} y="0" width="40" height={height} 
                  fill="transparent" 
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveIndex(i)}
                  onTouchStart={() => setActiveIndex(i)}
                />

                {/* The visual point */}
                {(isActive || isLast) && (
                   <circle 
                     cx={p.x} cy={p.y} 
                     r={isActive ? "8" : "12"} 
                     fill="#3b82f6" 
                     fillOpacity={isActive ? "0.4" : "0.15"} 
                     className={isLast && !isActive ? "animate-pulse" : ""} 
                   />
                )}
                <circle 
                  cx={p.x} cy={p.y} 
                  r={isActive ? "5" : isLast ? "5" : "3"} 
                  fill={isActive ? "#3b82f6" : isLast ? "#fff" : "#000"} 
                  stroke="#3b82f6" 
                  strokeWidth="2"
                  className="transition-all duration-200"
                />
              </g>
            );
          })}
        </svg>

        <div className="flex justify-between mt-4 opacity-30">
            <span className="text-[7px] font-black text-neutral-500 uppercase tracking-[0.2em]">Launch</span>
            <span className="text-[7px] font-black text-neutral-500 uppercase tracking-[0.2em]">Latest Intel</span>
        </div>
      </div>
      
      {/* Reset view help text */}
      {activeIndex !== null && (
        <p className="text-center text-[8px] text-neutral-700 font-bold uppercase tracking-widest animate-pulse">
          Release to view current status
        </p>
      )}
    </div>
  )
}