'use client'
import { motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Zap, Clock, Flame, XCircle } from 'lucide-react'

export const ProgressCard = ({ currentPR, goal, isBoss, isDeload }: any) => {
  const percentage = Math.max(0, Math.min(100, Math.round(((currentPR - 100) / (goal - 100)) * 100)));
  
  return (
    <div className={`mx-1 p-6 rounded-[2.5rem] border relative overflow-hidden transition-all duration-700 ${
      isBoss ? 'bg-orange-600/10 border-orange-500/20 shadow-[0_0_40px_rgba(234,88,12,0.1)]' : isDeload ? 'bg-green-600/10 border-green-500/20' : 'bg-neutral-900/50 border-white/5'
    }`}>
      <div className="flex justify-between items-end mb-4 relative z-10">
        <div>
          <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-1">Current Output</p>
          <p className="text-4xl font-black text-white italic leading-none">{currentPR}<span className="text-xs text-neutral-600 ml-1">KG</span></p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-1">Objective</p>
          <p className={`text-xl font-black italic leading-none ${isBoss ? 'text-orange-500' : 'text-neutral-400'}`}>{goal}KG</p>
        </div>
      </div>
      <div className="h-2.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 p-0.5">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          className={`h-full rounded-full ${isBoss ? 'bg-orange-500 shadow-[0_0_20px_#ea580c]' : isDeload ? 'bg-green-500 shadow-[0_0_15px_#16a34a]' : 'bg-primary shadow-[0_0_15px_var(--primary)]'}`} 
        />
      </div>
    </div>
  )
}

export const StepCard = ({ isActive, isDone, step, isBoss, note, onNoteChange, onComplete }: any) => (
  <motion.div 
    layout
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className={`p-6 rounded-[2rem] border transition-all duration-500 ${
      isActive ? (isBoss ? 'bg-orange-600/20 border-orange-500 shadow-2xl' : 'bg-neutral-900 border-primary shadow-2xl') : 
      isDone ? 'bg-neutral-950/50 border-green-500/10 opacity-50' : 'bg-neutral-950/20 border-white/5 opacity-20'
    }`}
  >
    <div className="flex justify-between items-center">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <h3 className={`text-[10px] font-black uppercase tracking-wider ${isActive ? 'text-white' : 'text-neutral-600'}`}>{step.title}</h3>
          {step.isPR && isActive && <Zap size={12} className="text-orange-500 animate-pulse" />}
        </div>
        <p className={`text-xl font-black italic leading-none ${isActive ? (isBoss ? 'text-orange-500' : 'text-primary') : 'text-neutral-700'}`}>{step.work}</p>
      </div>
      {isDone && <CheckCircle2 size={18} className="text-green-500" />}
    </div>

    {isActive && (
      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="mt-6 space-y-6">
        <p className="text-[11px] text-neutral-400 italic leading-relaxed">"{step.desc}"</p>
        
        <div className="flex gap-2">
          {[
            { id: 'easy', label: 'Easy', icon: <CheckCircle2 size={12}/> },
            { id: 'solid', label: 'Solid', icon: <Zap size={12}/> },
            { id: 'fail', label: 'Fail', icon: <Flame size={12}/> },
            { id: 'failed', label: 'Mislukt', icon: <XCircle size={12}/> }
          ].map(s => (
            <button 
              key={s.id} 
              onClick={() => onNoteChange(s.id)} 
              className={`flex-1 py-3 rounded-xl text-[8px] font-black uppercase border transition-all flex flex-col items-center gap-1.5 ${
                note === s.id 
                  ? (s.id === 'failed' ? 'bg-red-600 border-red-400 text-white' : 'bg-white text-black border-white shadow-lg') 
                  : 'bg-black/40 text-neutral-600 border-white/5 hover:border-white/10'
              }`}
            >
                {s.icon}
                {s.label}
            </button>
          ))}
        </div>

        {step.warning && (
          <div className="flex items-center gap-2 justify-center p-3 bg-red-500/5 border border-red-500/10 rounded-xl">
            <AlertTriangle size={12} className="text-red-500" />
            <span className="text-[8px] font-black text-red-500 uppercase">{step.warning}</span>
          </div>
        )}

        <button 
          onClick={onComplete} 
          className={`w-full py-4 rounded-2xl font-black text-[10px] uppercase shadow-xl transition-all active:scale-95 ${
            isBoss ? 'bg-orange-600 text-white' : 'bg-white text-black font-black'
          }`}
        >
          MARK STEP COMPLETE
        </button>
      </motion.div>
    )}
  </motion.div>
)

export const TimerPill = ({ timer, isBoss, formatTime, onCancel }: any) => (
  <motion.div 
    initial={{ y: -50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -50, opacity: 0 }}
    className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-40"
  >
    <div className={`border border-white/10 rounded-full py-3 px-5 flex items-center justify-between shadow-2xl backdrop-blur-md ${isBoss ? 'bg-orange-600/90' : 'bg-neutral-900/90'}`}>
      <Clock size={14} className={isBoss ? 'text-white' : 'text-primary'} />
      <span className="text-lg font-black text-white font-mono leading-none">{formatTime(timer)}</span>
      <button onClick={onCancel} className="text-white/40 hover:text-white transition-colors">✕</button>
    </div>
  </motion.div>
)