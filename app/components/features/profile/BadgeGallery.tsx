'use client'
import { useState, useEffect, useMemo } from 'react'
import confetti from 'canvas-confetti'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs } from '@/lib/logs'
import { computeBadgeStats, computeBadges, BadgeLog, BadgeStatus } from '@/lib/badges'
import { Icon, Ring, ScreenTitle, SubBack, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'

function fmtValue(b: BadgeStatus): string {
  const fmt = (n: number) => (b.big ? n.toLocaleString('nl-NL') : String(n))
  return `${fmt(Math.min(b.value, b.target))} / ${fmt(b.target)}`
}

export default function BadgeGallery({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const [badges, setBadges] = useState<BadgeStatus[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const toast = useToast()

  useEffect(() => {
    const load = async () => {
      // cardio_logs / war_room_config kunnen ontbreken (migratie niet gedraaid)
      // — fouten tellen dan gewoon als "geen data".
      const [logs, sessionsRes, cardioRes, bioRes, warRes] = await Promise.all([
        fetchAllLogs<BadgeLog>(currentUser, 'oefening_naam, categorie, datum, created_at, sets_data'),
        supabase.from('workout_sessions').select('duration_sec').eq('username', currentUser),
        supabase.from('cardio_logs').select('datum').eq('username', currentUser),
        supabase.from('user_bio').select('weekly_goal').eq('username', currentUser).maybeSingle(),
        supabase.from('war_room_config').select('id').eq('username', currentUser).maybeSingle(),
      ])

      const stats = computeBadgeStats(
        logs,
        sessionsRes.data || [],
        new Set((cardioRes.data || []).map(c => c.datum)).size,
        bioRes.data?.weekly_goal || 4,
        !!warRes.data,
      )
      const computed = computeBadges(stats)
      setBadges(computed)

      // nieuwe unlocks sinds vorig bezoek → confetti + toast (per device)
      const storageKey = `titan_badges_seen_${currentUser}`
      const unlockedIds = computed.filter(b => b.unlocked).map(b => b.id)
      try {
        const raw = localStorage.getItem(storageKey)
        if (raw) {
          const seen = new Set<string>(JSON.parse(raw))
          const fresh = computed.filter(b => b.unlocked && !seen.has(b.id))
          if (fresh.length > 0) {
            confetti({ particleCount: 160, spread: 75, origin: { y: 0.6 }, colors: ['#F5B43C', '#4F7CFF', '#51E08B'] })
            toast({ message: fresh.length === 1 ? `Nieuwe badge: ${fresh[0].naam}! 🏆` : `${fresh.length} nieuwe badges! 🏆` })
          }
        }
        localStorage.setItem(storageKey, JSON.stringify(unlockedIds))
      } catch { /* localStorage niet beschikbaar — geen unlock-detectie */ }
    }
    load()
  }, [currentUser, toast])

  const groups = useMemo(() => {
    if (!badges) return []
    const order: string[] = []
    const map = new Map<string, BadgeStatus[]>()
    for (const b of badges) {
      if (!map.has(b.group)) { map.set(b.group, []); order.push(b.group) }
      map.get(b.group)!.push(b)
    }
    return order.map(g => ({ name: g, items: map.get(g)! }))
  }, [badges])

  const unlockedCount = badges?.filter(b => b.unlocked).length ?? 0
  const total = badges?.length ?? 0
  const selectedBadge = badges?.find(b => b.id === selected) || null

  if (!badges) {
    return (
      <div className="page stack">
        <SubBack onBack={onBack} />
        <ScreenTitle eyebrow="Prestaties" title="Badges" />
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skel" style={{ height: 110 }} />)}
      </div>
    )
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Prestaties" title="Badges" />

      {/* voortgang totaal */}
      <div className="card anim-up" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Ring pct={total ? (unlockedCount / total) * 100 : 0} size={62} stroke={7} color="var(--gold)">
          <Icon name="trophy" size={20} color="var(--gold)" />
        </Ring>
        <div style={{ flex: 1 }}>
          <p className="num" style={{ fontSize: 26 }}>
            {unlockedCount}<span style={{ fontSize: 14, color: 'var(--text-3)' }}> / {total}</span>
          </p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
            {unlockedCount === total ? 'Alles ontgrendeld. Legende. 🏆' : 'badges ontgrendeld — tik op een badge voor details'}
          </p>
        </div>
      </div>

      {/* detail van de aangetikte badge */}
      {selectedBadge && (
        <div
          className={'card anim-up' + (selectedBadge.unlocked ? ' pr-card' : '')}
          style={{ display: 'flex', alignItems: 'center', gap: 13 }}
          onClick={() => setSelected(null)}
        >
          <div style={{
            width: 44, height: 44, borderRadius: 13, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: selectedBadge.unlocked ? 'var(--gold-soft)' : 'var(--surface-2)',
            border: '1px solid ' + (selectedBadge.unlocked ? 'rgba(245,180,60,0.3)' : 'var(--line)'),
          }}>
            <Icon name={selectedBadge.icon} size={20} color={selectedBadge.unlocked ? selectedBadge.color : 'var(--text-4)'} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontWeight: 700, fontSize: 15 }}>{selectedBadge.naam}</p>
            <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{selectedBadge.desc}</p>
            {!selectedBadge.unlocked && (
              <div style={{ marginTop: 8 }}>
                <div className="bar" style={{ height: 6 }}>
                  <i style={{ width: `${Math.min(100, (selectedBadge.value / selectedBadge.target) * 100)}%` }} />
                </div>
                <p className="sub num" style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 5 }}>{fmtValue(selectedBadge)}</p>
              </div>
            )}
          </div>
          {selectedBadge.unlocked && <Icon name="check" size={18} color="var(--green)" stroke={2.6} style={{ flexShrink: 0 }} />}
        </div>
      )}

      {/* groepen */}
      {groups.map((group, gi) => {
        const got = group.items.filter(b => b.unlocked).length
        return (
          <div key={group.name} className={`anim-up d${Math.min(gi + 1, 6)}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px 10px' }}>
              <Eyebrow>{group.name}</Eyebrow>
              <span className="sub num" style={{ color: 'var(--text-3)', fontSize: 11 }}>{got}/{group.items.length}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 9 }}>
              {group.items.map(b => {
                const on = b.unlocked
                const isSelected = selected === b.id
                return (
                  <button
                    key={b.id}
                    onClick={() => setSelected(isSelected ? null : b.id)}
                    className="card"
                    style={{
                      padding: '13px 8px', textAlign: 'center', cursor: 'pointer',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                      borderColor: isSelected ? 'var(--accent-line)' : on ? 'rgba(245,180,60,0.22)' : 'var(--line)',
                      opacity: on ? 1 : 0.55,
                      fontFamily: 'var(--font-ui)',
                    }}
                  >
                    <div style={{
                      width: 40, height: 40, borderRadius: 12,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: on ? 'var(--gold-soft)' : 'var(--surface-2)',
                      border: '1px solid ' + (on ? 'rgba(245,180,60,0.3)' : 'var(--line)'),
                      boxShadow: on ? '0 0 14px var(--gold-glow)' : 'none',
                    }}>
                      <Icon name={b.icon} size={18} color={on ? b.color : 'var(--text-4)'} />
                    </div>
                    <p style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.2, color: on ? 'var(--text)' : 'var(--text-3)' }}>
                      {b.naam}
                    </p>
                    {!on && (
                      <p className="num" style={{ fontSize: 9, color: 'var(--text-4)' }}>{fmtValue(b)}</p>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
