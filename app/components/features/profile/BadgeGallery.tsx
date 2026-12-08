'use client'
import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { celebrate } from '@/lib/celebrate'
import { haptic } from '@/lib/haptics'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs } from '@/lib/logs'
import { computeBadgeStats, computeBadges, BadgeLog, BadgeStatus } from '@/lib/badges'
import { Icon, Ring, ScreenTitle, SubBack, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { compact } from '@/lib/format'
import CountUp from '@/app/components/ui/CountUp'
import { useBackHandler } from '@/app/hooks/useBackHandler'

function fmtValue(b: BadgeStatus): string {
  return `${compact(Math.min(b.value, b.target))} / ${compact(b.target)}`
}

export default function BadgeGallery({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const [badges, setBadges] = useState<BadgeStatus[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  useBackHandler(selected !== null, () => setSelected(null))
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
            void celebrate(0.6, 160)
            haptic('pr')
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
        <Ring pct={total ? (unlockedCount / total) * 100 : 0} size={62} stroke={7} color="var(--gold-text)">
          <Icon name="trophy" size={20} color="var(--gold-text)" />
        </Ring>
        <div style={{ flex: 1 }}>
          <p className="num" style={{ fontSize: 26 }}>
            <CountUp value={unlockedCount} /><span style={{ fontSize: 14, color: 'var(--text-3)' }}> / {total}</span>
          </p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
            {unlockedCount === total ? 'Alles ontgrendeld. Legende.' : 'badges ontgrendeld — tik op een badge voor details'}
          </p>
        </div>
      </div>

      {/* badge-detail als bottom sheet. Via een portal naar <body>: de
          .anim-in transform-wrapper om de views maakt anders een containing
          block waardoor position:fixed aan de pagina blijft plakken i.p.v.
          aan het scherm. */}
      {selectedBadge && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 120 }}>
          <div className="scrim anim-in" onClick={() => setSelected(null)} style={{ position: 'absolute' }} />
          <div className="sheet anim-sheet">
            <div className="sheet-grab" />
            <div style={{ textAlign: 'center', padding: '8px 0 22px' }}>
              <div style={{
                width: 74, height: 74, borderRadius: 22, margin: '0 auto 14px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: selectedBadge.unlocked ? 'var(--gold-soft)' : 'var(--surface-2)',
                border: '1px solid ' + (selectedBadge.unlocked ? 'var(--gold-line)' : 'var(--line)'),
                boxShadow: selectedBadge.unlocked ? '0 0 32px var(--gold-glow)' : 'none',
              }}>
                <Icon name={selectedBadge.icon} size={32} color={selectedBadge.unlocked ? selectedBadge.color : 'var(--text-4)'} />
              </div>
              <p className="eyebrow" style={{ color: selectedBadge.unlocked ? 'var(--gold-text)' : 'var(--text-3)' }}>
                {selectedBadge.group}
              </p>
              <h2 className="h1" style={{ marginTop: 6 }}>{selectedBadge.naam}</h2>
              <p className="sub" style={{ color: 'var(--text-2)', marginTop: 8, maxWidth: 280, marginInline: 'auto' }}>
                {selectedBadge.desc}
              </p>

              {selectedBadge.unlocked ? (
                <p className="sub" style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7, marginTop: 16,
                  color: 'var(--green)', fontWeight: 700,
                }}>
                  <Icon name="check" size={15} color="var(--green)" stroke={2.8} /> Ontgrendeld
                </p>
              ) : (
                <div style={{ marginTop: 18, maxWidth: 300, marginInline: 'auto' }}>
                  <div className="bar" style={{ height: 7 }}>
                    <i style={{ width: `${Math.min(100, (selectedBadge.value / selectedBadge.target) * 100)}%` }} />
                  </div>
                  <p className="sub num" style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 8 }}>{fmtValue(selectedBadge)}</p>
                </div>
              )}
            </div>
            <button
              className="btn btn-ghost btn-block"
              style={{ background: 'var(--surface-2)', color: 'var(--text-2)' }}
              onClick={() => setSelected(null)}
            >
              Sluiten
            </button>
          </div>
        </div>,
        document.body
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
                      borderColor: isSelected ? 'var(--accent-line)' : on ? 'var(--gold-line)' : 'var(--line)',
                      fontFamily: 'var(--font-ui)',
                    }}
                  >
                    <div style={{
                      width: 40, height: 40, borderRadius: 12,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: on ? 'var(--gold-soft)' : 'var(--surface-2)',
                      border: '1px solid ' + (on ? 'var(--gold-line)' : 'var(--line)'),
                      boxShadow: on ? '0 0 14px var(--gold-glow)' : 'none',
                    }}>
                      <Icon name={b.icon} size={18} color={on ? b.color : 'var(--text-3)'} />
                    </div>
                    <p style={{ fontSize: 11.5, fontWeight: 600, lineHeight: 1.2, color: on ? 'var(--text)' : 'var(--text-2)' }}>
                      {b.naam}
                    </p>
                    {!on && (
                      <>
                        {/* voortgang i.p.v. alleen een vervaagde tegel */}
                        <div className="badge-bar" aria-hidden="true">
                          <i style={{ width: `${Math.min(100, (b.value / b.target) * 100)}%` }} />
                        </div>
                        <p className="num" style={{ fontSize: 10.5, color: 'var(--text-3)' }}>{fmtValue(b)}</p>
                      </>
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
