'use client'
import { 
  MessageSquare, 
  BarChart3, 
  Home, 
  Library, 
  BookOpen, 
  PenLine 
} from 'lucide-react'

interface NavProps {
  currentView: string
  setCurrentView: (view: any) => void
  editingLog?: any
}

export default function TitanBottomNav({ currentView, setCurrentView, editingLog }: NavProps) {
  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 bg-black/90 backdrop-blur-xl border-t border-white/10 pb-5 pt-3 px-6 shadow-2xl safe-area-pb">
      <div className="max-w-lg mx-auto flex justify-between items-center">
        
        {/* LINKER KANT */}
        <NavButton 
          active={currentView === 'chat'} 
          onClick={() => setCurrentView('chat')} 
          icon={<MessageSquare size={20} />} 
          label="AI" 
        />
        <NavButton 
          active={currentView === 'activity'} 
          onClick={() => setCurrentView('activity')} 
          icon={<BarChart3 size={20} />} 
          label="STATS" 
        />
        
        {/* HOME / EDIT KNOP IN HET MIDDEN */}
        <button 
          onClick={() => setCurrentView('dashboard')}
          className={`-mt-8 w-14 h-14 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.5)] border-4 border-black transition-all ${
              currentView === 'dashboard' 
                ? (editingLog 
                    ? 'bg-amber-500 text-white scale-110 shadow-[0_0_25px_rgba(245,158,11,0.6)] animate-pulse' 
                    : 'bg-primary text-white scale-110 shadow-[0_0_25px_var(--primary)]') 
                : 'bg-neutral-800 text-neutral-400 hover:text-neutral-200'
          }`}
        >
          {editingLog ? <PenLine size={24} strokeWidth={2.5} /> : <Home size={24} strokeWidth={2.5} />}
        </button>

        {/* RECHTER KANT */}
        <NavButton 
          active={currentView === 'library'} 
          onClick={() => setCurrentView('library')} 
          icon={<Library size={20} />} 
          label="TEMPLATES" 
        />
        <NavButton 
          active={currentView === 'codex'} 
          onClick={() => setCurrentView('codex')} 
          icon={<BookOpen size={20} />} 
          label="DEX" 
        />
      </div>
    </nav>
  )
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
    return (
        <button 
            onClick={onClick} 
            className={`flex flex-col items-center gap-1 transition-all w-10 ${active ? 'text-primary' : 'text-neutral-600 hover:text-neutral-400'}`}
        >
            <div className={`transition-transform duration-300 ${active ? 'scale-110 drop-shadow-[0_0_8px_rgba(var(--primary),0.5)]' : ''}`}>
                {icon}
            </div>
            <span className="text-[9px] font-black uppercase tracking-wider whitespace-nowrap">{label}</span>
        </button>
    )
}