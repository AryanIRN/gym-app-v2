'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { WeightTab } from '../profile/WeightTab'
import { StrategyTab } from '../profile/StrategyTab'
import { ChevronLeft } from 'lucide-react' // Lucide icoon voor een strakkere back button

export function FuelProfile({ currentUser, onBack, onUpdateTargets }: any) {
  const [activeTab, setActiveTab] = useState<'weight' | 'strategy'>('weight')
  const [sharedWeight, setSharedWeight] = useState<number>(0)

  useEffect(() => {
    const fetchBio = async () => {
        const { data } = await supabase.from('user_bio').select('current_weight').eq('username', currentUser).maybeSingle()
        if (data?.current_weight) setSharedWeight(data.current_weight)
    }
    fetchBio()
  }, [currentUser])

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* HEADER + BACK BUTTON */}
      {onBack && (
        <div className="flex items-center gap-4 border-b border-white/5 pb-4">
          <button 
            onClick={onBack} 
            className="w-9 h-9 flex items-center justify-center bg-neutral-900/50 border border-white/5 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 transition-all active:scale-95"
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <p className="text-[8px] font-black text-neutral-500 uppercase tracking-[0.3em]">System Configuration</p>
            <h2 className="text-sm font-black text-white uppercase tracking-widest">Athlete Profile</h2>
          </div>
        </div>
      )}

      {/* TABS SWITCHER (Zonder Icons) */}
      <div className="flex p-1 bg-neutral-900/50 rounded-2xl border border-white/5 backdrop-blur-sm">
        <button 
          onClick={() => setActiveTab('weight')}
          className={`flex-1 py-3 text-[9px] font-black uppercase tracking-widest rounded-xl transition-all duration-300 ${
            activeTab === 'weight' 
            ? 'bg-primary text-white shadow-lg shadow-primary/20' 
            : 'text-neutral-600 hover:text-neutral-400'
          }`}
        >
          Weight Tracker
        </button>
        <button 
          onClick={() => setActiveTab('strategy')}
          className={`flex-1 py-3 text-[9px] font-black uppercase tracking-widest rounded-xl transition-all duration-300 ${
            activeTab === 'strategy' 
            ? 'bg-white text-black shadow-lg' 
            : 'text-neutral-600 hover:text-neutral-400'
          }`}
        >
          Strategy & Macros
        </button>
      </div>

      {/* CONTENT AREA */}
      <div className="animate-in slide-in-from-bottom-2 duration-500">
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
    </div>
  )
}