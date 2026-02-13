'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { WeightTab } from './profile/WeightTab'
import { StrategyTab } from './profile/StrategyTab'

export function FuelProfile({ currentUser, onBack, onUpdateTargets }: any) {
  const [activeTab, setActiveTab] = useState<'weight' | 'strategy'>('weight')
  const [sharedWeight, setSharedWeight] = useState<number>(0)

  // Haal initiële data op voor de parent
  useEffect(() => {
    const fetchBio = async () => {
        const { data } = await supabase.from('user_bio').select('current_weight').eq('username', currentUser).maybeSingle()
        if (data?.current_weight) setSharedWeight(data.current_weight)
    }
    fetchBio()
  }, [currentUser])

  return (
    <div className="space-y-6">
      {/* HEADER + BACK BUTTON */}
      <div className="flex items-center gap-4 border-b border-white/5 pb-4">
        <button onClick={onBack} className="w-8 h-8 flex items-center justify-center bg-zinc-900 border border-white/10 rounded-lg text-zinc-400 hover:text-white transition-all">‹</button>
        <h2 className="text-sm font-black text-white uppercase tracking-widest">Athlete Profile</h2>
      </div>

      {/* TABS SWITCHER */}
      <div className="flex p-1 bg-zinc-900 rounded-xl border border-white/5">
        <button 
          onClick={() => setActiveTab('weight')}
          className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${activeTab === 'weight' ? 'bg-primary text-white shadow-lg' : 'text-zinc-600 hover:text-zinc-400'}`}
        >
          ⚖️ Weight Tracker
        </button>
        <button 
          onClick={() => setActiveTab('strategy')}
          className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${activeTab === 'strategy' ? 'bg-white text-black shadow-lg' : 'text-zinc-600 hover:text-zinc-400'}`}
        >
          🎯 Strategy & Macros
        </button>
      </div>

      {/* CONTENT */}
      {activeTab === 'weight' ? (
          <WeightTab 
            currentUser={currentUser} 
            onWeightUpdate={(newWeight: number) => setSharedWeight(newWeight)} 
          />
      ) : (
          <StrategyTab 
            currentUser={currentUser} 
            currentWeight={sharedWeight} 
            onUpdateTargets={onUpdateTargets} 
          />
      )}
    </div>
  )
}