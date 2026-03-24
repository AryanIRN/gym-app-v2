'use client'

interface FuelNavigationProps {
  currentDate: string
  onDateChange: (newDate: string) => void
}

export function FuelNavigation({ currentDate, onDateChange }: FuelNavigationProps) {
  
  const changeDate = (days: number) => {
    const d = new Date(currentDate)
    d.setDate(d.getDate() + days)
    onDateChange(d.toISOString().split('T')[0])
  }

  const displayDate = new Date(currentDate).toLocaleDateString('nl-NL', { 
    weekday: 'long', 
    day: 'numeric', 
    month: 'long' 
  })

  return (
    <div className="flex items-center justify-between py-2 border-b border-white/5 mb-4">
      <button 
        onClick={() => changeDate(-1)} 
        className="p-3 text-neutral-500 hover:text-white transition-colors text-xl bg-white/5 rounded-xl hover:bg-white/10 active:scale-95"
      >
        ‹
      </button>
      
      <div className="text-center relative group">
        <p className="text-[10px] font-black text-primary uppercase tracking-[0.3em] mb-1">
          Fuel Log
        </p>
        
        {/* CONTAINER VOOR DE DATUM + ONZICHTBARE INPUT */}
        <div className="relative flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-80">
          <p className="text-white font-mono text-sm font-bold capitalize decoration-dashed underline underline-offset-4 decoration-white/20">
            {displayDate}
          </p>
          <span className="text-[8px] text-neutral-500">▼</span>

          {/* DE TRUC: Een onzichtbare input die de hele ruimte vult */}
          <input 
            type="date" 
            value={currentDate}
            onChange={(e) => {
              if(e.target.value) onDateChange(e.target.value)
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
        </div>
      </div>

      <button 
        onClick={() => changeDate(1)} 
        className="p-3 text-neutral-500 hover:text-white transition-colors text-xl bg-white/5 rounded-xl hover:bg-white/10 active:scale-95"
      >
        ›
      </button>
    </div>
  )
}