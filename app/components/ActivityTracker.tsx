'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

interface ActivityTrackerProps {
  selectedDate: string;
  refreshTrigger: number;
  weeklyGoal: number;
}

export default function ActivityTracker({ selectedDate, refreshTrigger, weeklyGoal }: ActivityTrackerProps) {
  const [activeDays, setActiveDays] = useState<string[]>([])

  useEffect(() => {
    const fetchWeekActivity = async () => {
      const curr = new Date(selectedDate);
      // Bereken de maandag van de huidige week
      const day = curr.getDay();
      const diff = curr.getDate() - day + (day === 0 ? -6 : 1); 
      const monday = new Date(curr.setDate(diff));
      
      const firstDay = monday.toISOString().split('T')[0];
      const lastDay = new Date(new Date(monday).setDate(monday.getDate() + 6)).toISOString().split('T')[0];

      const { data } = await supabase
        .from('logs')
        .select('datum')
        .gte('datum', firstDay)
        .lte('datum', lastDay);
      
      if (data) {
        const uniqueDays = Array.from(new Set(data.map(d => d.datum)));
        setActiveDays(uniqueDays);
      }
    }
    fetchWeekActivity();
  }, [selectedDate, refreshTrigger]);

  // Genereer de 7 dagen van de week (Ma t/m Zo)
  const getWeekDays = () => {
    const curr = new Date(selectedDate);
    const day = curr.getDay();
    const diff = curr.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(curr.setDate(diff));
    
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        date: d.toISOString().split('T')[0],
        label: ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'][i]
      };
    });
  };

  const weekDays = getWeekDays();
  
  // Progressie berekeningen
  const goal = weeklyGoal || 4;
  const progressPercentage = Math.min((activeDays.length / goal) * 100, 100);
  const isGoalMet = activeDays.length >= goal;

  return (
    <div className={`${THEME.surface} ${THEME.card} mb-6 overflow-hidden relative`}>
      {/* Subtiele glow als het doel is bereikt */}
      {isGoalMet && (
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-green-500/10 blur-3xl pointer-events-none" />
      )}

      <div className="flex justify-between items-center mb-2 px-1">
        <h3 className={THEME.textMuted}>Weekly Activity</h3>
        <span className={`text-[10px] font-black italic px-2 py-0.5 rounded transition-colors ${
          isGoalMet 
            ? 'text-green-500 bg-green-500/10' 
            : 'text-blue-500 bg-blue-500/10'
        }`}>
          {activeDays.length} / {goal} SESSIONS
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-[2px] w-full bg-white/5 mb-6 rounded-full overflow-hidden">
        <div 
          className={`h-full transition-all duration-1000 ease-out ${
            isGoalMet 
              ? 'bg-green-500 shadow-[0_0_8px_#10b981]' 
              : 'bg-blue-600 shadow-[0_0_8px_#2563eb]'
          }`}
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((day) => {
          const isActive = activeDays.includes(day.date);
          const isToday = day.date === new Date().toISOString().split('T')[0];
          const isSelected = day.date === selectedDate;
          
          return (
            <div key={day.date} className="flex flex-col items-center gap-2">
              <span className={`text-[8px] font-bold uppercase tracking-tighter transition-colors ${
                isSelected ? 'text-blue-500 underline decoration-2 underline-offset-4' : 'text-zinc-600'
              }`}>
                {day.label}
              </span>
              <div 
                className={`w-full h-10 rounded-lg transition-all duration-500 border ${
                  isActive 
                    ? isGoalMet 
                      ? 'bg-green-600 border-green-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                      : 'bg-blue-600 border-blue-400 shadow-[0_0_15px_rgba(37,99,235,0.3)]' 
                    : isToday 
                    ? 'bg-zinc-800/50 border-white/20' 
                    : 'bg-white/5 border-transparent'
                } ${isSelected ? 'ring-2 ring-blue-500/50 scale-105' : ''}`}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}