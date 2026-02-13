// app/components/workout/RoadTo180/Components.tsx

export const TimerPill = ({ timer, isBoss, formatTime, onCancel }: any) => (
  <div className="sticky top-2 z-[100] mx-auto w-full max-w-[180px] animate-in slide-in-from-top-10">
    <div className={`${isBoss ? 'bg-orange-600 shadow-[0_0_20px_#ea580c]' : 'bg-primary'} border border-white/20 rounded-full py-2 px-4 flex items-center justify-between shadow-2xl`}>
      <div className="w-2 h-2 bg-white rounded-full animate-pulse shadow-[0_0_8px_white]" />
      <span className="text-xl font-black text-white font-mono leading-none">{formatTime(timer)}</span>
      <button onClick={onCancel} className="text-white/50 text-[10px]">✕</button>
    </div>
  </div>
);

export const StepCard = ({ isActive, isDone, step, isBoss, note, onNoteChange, onComplete }: any) => (
  <div className={`p-6 rounded-4xl border transition-all duration-500 ${
    isActive ? (isBoss ? 'bg-orange-600/20 border-orange-500 scale-[1.02]' : 'bg-zinc-900 border-primary shadow-[0_0_30px_rgba(var(--primary),0.1)]') : 
    isDone ? 'bg-zinc-950 border-green-500/20 opacity-60' : 'bg-zinc-950 border-white/5 opacity-20'
  }`}>
    <div className="flex justify-between items-start">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <h3 className={`text-xs font-black uppercase ${isActive ? 'text-white' : 'text-zinc-500'}`}>{step.title}</h3>
          {step.isPR && isActive && <span className="bg-amber-500 text-black text-[7px] font-black px-1.5 py-0.5 rounded italic animate-bounce">BOSS</span>}
        </div>
        <p className={`text-xl font-black italic leading-none ${isActive ? (isBoss ? 'text-orange-500' : 'text-primary') : 'text-zinc-600'}`}>{step.work}</p>
      </div>
      {isDone && <div className="text-green-500 font-black text-xs">✓</div>}
    </div>
    {isActive && (
      <div className="mt-6 animate-in slide-in-from-top-4">
        <p className="text-[11px] text-zinc-400 italic mb-6 leading-relaxed">"{step.desc}"</p>
        <div className="flex gap-2 mb-4">
          {['easy', 'solid', 'fail'].map(s => (
            <button key={s} onClick={() => onNoteChange(s)} className={`flex-1 py-2.5 rounded-xl text-[9px] font-black uppercase border transition-all ${note?.status === s ? (isBoss ? 'bg-orange-600 text-white border-orange-400 shadow-lg' : 'bg-white text-black shadow-lg') : 'bg-black/40 text-zinc-600 border-white/5'}`}>{s}</button>
          ))}
        </div>
        {step.warning && <div className={`p-3 rounded-xl text-[8px] font-black text-center uppercase mb-4 ${isBoss ? 'bg-orange-600/20 text-orange-400 border border-orange-500/30 animate-pulse' : 'bg-white/5 text-orange-500'}`}>{step.warning}</div>}
        <button onClick={onComplete} className={`w-full py-4 rounded-2xl font-black text-[10px] uppercase shadow-2xl transition-all active:scale-95 ${isBoss ? 'bg-orange-600 text-white' : 'bg-white text-black'}`}>Phase Complete</button>
      </div>
    )}
  </div>
);