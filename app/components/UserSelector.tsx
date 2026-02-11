'use client'
import { THEME } from '@/lib/theme'

export default function UserSelector({ onSelect }: { onSelect: (name: string) => void }) {
  const users = [
    { name: 'Aryan', color: 'bg-blue-600', icon: '⚡' },
    { name: 'Noa', color: 'bg-purple-600', icon: '✨' }
  ]

  return (
    <div className="fixed inset-0 z-[300] bg-zinc-950 flex items-center justify-center p-6">
      <div className="w-full max-w-xs space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-black text-white italic tracking-tighter">TITAN<span className="text-blue-500">LOG</span></h1>
          <p className={THEME.textMuted}>Wie gaat er vandaag knallen?</p>
        </div>

        <div className="grid gap-4">
          {users.map((u) => (
            <button
              key={u.name}
              onClick={() => onSelect(u.name.toLowerCase())}
              className={`${THEME.surface} ${THEME.card} p-6 flex items-center gap-6 hover:border-white/20 transition-all group active:scale-95`}
            >
              <div className={`w-12 h-12 ${u.color} rounded-full flex items-center justify-center text-xl shadow-lg`}>
                {u.icon}
              </div>
              <div className="text-left">
                <p className="text-xs font-black text-zinc-500 uppercase tracking-widest">Atleet</p>
                <p className="text-xl font-black text-white italic">{u.name}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}