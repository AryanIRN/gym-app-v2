'use client'
import { motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Zap, Clock, Flame, XCircle, Swords, Target, Activity, Trophy } from 'lucide-react'

export const TacticalHeader = ({ name, weeks, dates, daysLeft, isBoss, onBack }: any) => (
  <div className="space-y-4 px-2 pt-2">
    <div className="flex justify-between items-center">
      <button onClick={onBack} className="w-10 h-10 flex items-center justify-center bg-neutral-900 border border-white/5 rounded-xl text-neutral-400 active:scale-90 transition-all shadow-lg">
        <Swords size={20} />
      </button>
      <div className="bg-neutral-900 px-4 py-2 rounded-2xl border border-white/5 flex items-center gap-3 shadow-xl">
        <div className="flex flex-col items-end">
          <span className="text-[7px] font-black text-neutral-500 uppercase tracking-[0.2em]">Deployment Timer</span>
          <span className="text-[10px] font-black text-white tracking-widest">{daysLeft} DAYS REMAINING</span>
        </div>
        <div className="w-px h-6 bg-white/10" />
        <Target size={16} className={isBoss ? 'text-orange-500' : 'text-primary'} />
      </div>
    </div>
    
    <div className="relative group">
      <div className={`absolute -inset-1 rounded-3xl blur-xl opacity-20 transition-all duration-1000 ${isBoss ? 'bg-orange-600 group-hover:opacity-40' : 'bg-primary group-hover:opacity-30'}`} />
      <div className="relative bg-black/40 border border-white/10 rounded-[2rem] p-6 backdrop-blur-md">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity size={10} className={isBoss ? 'text-orange-500' : 'text-primary'} />
              <span className="text-[8px] font-black text-neutral-500 uppercase tracking-[0.3em]">{weeks} // {dates}</span>
            </div>
            <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter leading-none">
              {name}
            </h2>
          </div>
          {isBoss && (
            <div className="px-3 py-1 bg-orange-600/20 border border-orange-500/30 rounded-full">
              <span className="text-[8px] font-black text-orange-500 uppercase tracking-widest animate-pulse">Critical Mission</span>
            </div>
          )}
        </div>
      </div>
    </div>
  </div>
)

export const ProgressCard = ({ currentPR, goal, isBoss, isDeload }: any) => {
  const percentage = Math.max(0, Math.min(100, Math.round(((currentPR - 100) / (goal - 100)) * 100)));
  
  return (
    <div className={`mx-1 p-6 rounded-[2.5rem] border relative overflow-hidden transition-all duration-700 ${
      isBoss ? 'bg-orange-600/10 border-orange-500/20 shadow-[0_0_40px_rgba(234,88,12,0.1)]' : isDeload ? 'bg-green-600/10 border-green-500/20' : 'bg-neutral-900/50 border-white/5'
    }`}>
      {/* HUD Accents */}
      <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-white/10 m-4" />
      <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-white/10 m-4" />
      
      <div className="flex justify-between items-end mb-4 relative z-10">
        <div>
          <p className="text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-1">Current Output</p>
          <div className="flex items-baseline gap-1">
            <p className="text-5xl font-black text-white italic leading-none">{currentPR}</p>
            <span className="text-xs text-neutral-600 font-bold uppercase">KG</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-1">Target</p>
          <p className={`text-xl font-black italic leading-none ${isBoss ? 'text-orange-500' : 'text-neutral-400'}`}>{goal}KG</p>
        </div>
      </div>
      
      <div className="space-y-2 relative z-10">
        <div className="flex justify-between text-[7px] font-black text-neutral-600 uppercase tracking-widest">
            <span>Base: 100KG</span>
            <span>Progress: {percentage}%</span>
        </div>
        <div className="h-3 w-full bg-black/60 rounded-full overflow-hidden border border-white/5 p-0.5">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className={`h-full rounded-full relative ${isBoss ? 'bg-orange-500 shadow-[0_0_20px_#ea580c]' : isDeload ? 'bg-green-500 shadow-[0_0_15px_#16a34a]' : 'bg-primary shadow-[0_0_15px_var(--primary)]'}`} 
          >
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-white/20 to-transparent" />
          </motion.div>
        </div>
      </div>
    </div>
  )
}

export const StepCard = ({ isActive, isDone, step, isBoss, note, onNoteChange, onComplete, isPR, onIsPRChange }: any) => (
  <motion.div 
    layout
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className={`p-6 rounded-[2.5rem] border transition-all duration-500 relative overflow-hidden ${
      isActive ? (isBoss ? 'bg-orange-600/20 border-orange-500 shadow-2xl' : 'bg-neutral-900 border-primary shadow-2xl') : 
      isDone ? 'bg-neutral-950/50 border-green-500/10 opacity-40' : 'bg-neutral-950/20 border-white/5 opacity-10'
    } ${isPR && isActive ? 'ring-2 ring-amber-500 ring-offset-4 ring-offset-black' : ''}`}
  >
    {/* Corner Index */}
    <div className={`absolute top-0 right-0 p-4 text-[40px] font-black italic select-none pointer-events-none opacity-[0.03] ${isActive ? 'opacity-[0.07]' : ''}`}>
        {step.type === 'warmup' ? 'W' : (isPR ? 'PR' : 'M')}
    </div>

    <div className="flex justify-between items-start relative z-10">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-2">
          {step.type === 'warmup' ? (
            <Flame size={12} className="text-amber-500" />
          ) : isPR ? (
            <Zap size={12} className="text-amber-500 animate-pulse" />
          ) : (
            <Zap size={12} className={isBoss ? 'text-orange-500' : 'text-primary'} />
          )}
          <h3 className={`text-[9px] font-black uppercase tracking-[0.2em] ${isActive ? (isPR ? 'text-amber-500' : 'text-white') : 'text-neutral-600'}`}>
            {step.title} {isPR && ' [PR PROTOCOL]'}
          </h3>
          {step.badge && (
             <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[7px] font-black text-neutral-400 uppercase tracking-widest">
                {step.badge}
             </span>
          )}
        </div>
        <div className="flex items-baseline gap-2">
            <p className={`text-3xl font-black italic leading-none ${isActive ? (isPR ? 'text-amber-500' : 'text-white') : 'text-neutral-700'}`}>{step.work}</p>
            {step.objective && <span className="text-[8px] font-black text-neutral-500 uppercase tracking-widest italic">{step.objective}</span>}
        </div>
      </div>
      {isDone && (
        <div className="w-8 h-8 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-500">
            <CheckCircle2 size={16} />
        </div>
      )}
    </div>

    {isActive && (
      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="mt-8 space-y-8 relative z-10">
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <div className={`w-1 h-3 rounded-full ${isPR ? 'bg-amber-500' : (isBoss ? 'bg-orange-500' : 'bg-primary')}`} />
                <p className="text-[10px] text-neutral-300 font-bold tracking-wide leading-relaxed">
                    {step.desc}
                </p>
            </div>

            {/* PR ATTEMPT TOGGLE FOR MAIN STEPS */}
            {step.type !== 'warmup' && step.type !== 'acc' && (
               <button 
                 onClick={() => onIsPRChange(!isPR)}
                 className={`w-full p-4 rounded-2xl border flex items-center justify-between transition-all ${isPR ? 'bg-amber-500/20 border-amber-500 shadow-lg' : 'bg-black/40 border-white/5 text-neutral-600 hover:border-white/10'}`}
               >
                  <div className="flex items-center gap-3">
                    <Trophy size={14} className={isPR ? 'text-amber-500' : 'text-neutral-700'} />
                    <span className={`text-[9px] font-black uppercase tracking-widest ${isPR ? 'text-amber-500' : 'text-neutral-600'}`}>Official PR Attempt</span>
                  </div>
                  <div className={`w-10 h-5 rounded-full p-1 transition-colors ${isPR ? 'bg-amber-500' : 'bg-neutral-800'}`}>
                    <div className={`w-3 h-3 bg-white rounded-full transition-transform ${isPR ? 'translate-x-5' : 'translate-x-0'}`} />
                  </div>
               </button>
            )}
            
            {step.warning && (
            <div className="flex items-center gap-3 p-4 bg-red-500/5 border border-red-500/20 rounded-2xl">
                <AlertTriangle size={14} className="text-red-500" />
                <span className="text-[9px] font-black text-red-500 uppercase tracking-widest leading-none">{step.warning}</span>
            </div>
            )}
        </div>
        
        <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
                <span className="text-[8px] font-black text-neutral-500 uppercase tracking-widest">Performance Signal</span>
                <span className="text-[8px] font-black text-neutral-400 uppercase tracking-widest">{note || 'PENDING'}</span>
            </div>
            <div className="flex gap-2">
            {[
                { id: 'easy', label: 'EASY', icon: <CheckCircle2 size={12}/> },
                { id: 'solid', label: 'SOLID', icon: <Zap size={12}/> },
                { id: 'fail', label: 'FAIL', icon: <Flame size={12}/> },
                { id: 'failed', label: 'FAIL', icon: <XCircle size={12}/> }
            ].map(s => (
                <button 
                key={s.id} 
                onClick={() => onNoteChange(s.id)} 
                className={`flex-1 py-4 rounded-2xl text-[8px] font-black uppercase border transition-all flex flex-col items-center gap-2 ${
                    note === s.id 
                    ? (s.id === 'failed' ? 'bg-red-600 border-red-400 text-white shadow-lg shadow-red-900/40' : 'bg-white text-black border-white shadow-xl') 
                    : 'bg-black/40 text-neutral-600 border-white/5 hover:border-white/10'
                }`}
                >
                    {s.icon}
                    {s.label}
                </button>
            ))}
            </div>
        </div>

        <button 
          onClick={onComplete} 
          className={`w-full py-5 rounded-[2rem] font-black text-[11px] uppercase shadow-2xl transition-all active:scale-95 tracking-[0.2em] ${
            isBoss ? 'bg-orange-600 text-white shadow-orange-900/40' : 'bg-primary text-white shadow-primary/40 shadow-lg'
          }`}
        >
          CONFIRM OBJECTIVE
        </button>
      </motion.div>
    )}
  </motion.div>
)

export const TimerPill = ({ timer, isBoss, formatTime, onCancel }: any) => (
  <motion.div 
    initial={{ y: -50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -50, opacity: 0 }}
    className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-48"
  >
    <div className={`border border-white/20 rounded-2xl py-4 px-6 flex items-center justify-between shadow-2xl backdrop-blur-xl ${isBoss ? 'bg-orange-600/90' : 'bg-neutral-900/95'}`}>
      <div className="flex items-center gap-3">
        <Clock size={16} className={isBoss ? 'text-white' : 'text-primary'} />
        <span className="text-xl font-black text-white font-mono leading-none tracking-tighter">{formatTime(timer)}</span>
      </div>
      <button onClick={onCancel} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-all active:scale-90">✕</button>
    </div>
  </motion.div>
)