'use client'
import { useState, useEffect, useCallback } from 'react'
import { Icon, ScreenTitle, SubBack, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import {
  getMyProfileMeta, setPrivacy, lookupUser, listFriends, addFriend, removeFriend, FriendInfo,
} from '@/lib/friends'

export default function Friends({
  currentUser, onViewFriend, onBack,
}: {
  currentUser: string
  onViewFriend: (username: string) => void
  onBack: () => void
}) {
  const [code, setCode] = useState<string | null>(null)
  const [isPrivate, setIsPrivate] = useState(false)
  const [friends, setFriends] = useState<FriendInfo[]>([])
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [loading, setLoading] = useState(true)
  const toast = useToast()
  const confirm = useConfirm()

  const refresh = useCallback(async () => {
    const [meta, list] = await Promise.all([getMyProfileMeta(currentUser), listFriends(currentUser)])
    setCode(meta.code)
    setIsPrivate(meta.isPrivate)
    setFriends(list)
    setLoading(false)
  }, [currentUser])

  useEffect(() => { void (async () => { await refresh() })() }, [refresh])

  const togglePrivacy = async () => {
    const next = !isPrivate
    setIsPrivate(next)
    const ok = await setPrivacy(currentUser, next)
    if (!ok) { setIsPrivate(!next); toast({ message: 'Opslaan mislukt' }); return }
    toast({ message: next ? 'Profiel staat nu op privé 🔒' : 'Profiel is weer openbaar' })
  }

  const copyCode = () => {
    if (!code) return
    navigator.clipboard?.writeText(code).then(() => toast({ message: 'Code gekopieerd!' })).catch(() => {})
  }

  const handleAdd = async () => {
    const q = query.trim()
    if (!q || adding) return
    setAdding(true)
    const found = await lookupUser(q)
    if (!found) { setAdding(false); toast({ message: 'Geen gebruiker gevonden' }); return }
    const { error } = await addFriend(currentUser, found.username)
    setAdding(false)
    if (error) { toast({ message: error }); return }
    setQuery('')
    toast({ message: `${found.username} toegevoegd!` })
    refresh()
  }

  const handleRemove = async (name: string) => {
    const ok = await confirm({ title: `${name} verwijderen?`, message: 'Je haalt deze vriend uit je lijst.', confirmLabel: 'Verwijder', destructive: true })
    if (!ok) return
    setFriends(prev => prev.filter(f => f.username !== name))
    await removeFriend(currentUser, name)
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Sociaal" title="Vrienden" />

      {/* mijn vriendcode */}
      <div className="card anim-up d1">
        <Eyebrow icon="user">Jouw vriendcode</Eyebrow>
        <button
          onClick={copyCode}
          style={{
            width: '100%', marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'var(--surface-2)', border: '1px solid var(--accent-line)', borderRadius: 12,
            padding: '12px 16px', cursor: 'pointer',
          }}
        >
          <span className="num" style={{ fontSize: 24, letterSpacing: '0.22em', color: 'var(--accent-2)' }}>{code ?? '——————'}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-3)' }}>
            <Icon name="copy" size={15} /> <span className="sub">kopiëren</span>
          </span>
        </button>
        <p className="sub" style={{ color: 'var(--text-3)', marginTop: 9 }}>Deel deze code zodat vrienden jou kunnen toevoegen.</p>
      </div>

      {/* vriend toevoegen */}
      <div className="card anim-up d2">
        <Eyebrow icon="plus">Vriend toevoegen</Eyebrow>
        <div style={{ display: 'flex', gap: 9, marginTop: 12 }}>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleAdd() }}
            placeholder="Vriendcode of gebruikersnaam"
            style={{ flex: 1, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 11, padding: '11px 13px', color: 'var(--text)', fontSize: 14.5, fontFamily: 'var(--font-ui)', outline: 'none' }}
          />
          <button className="btn btn-primary" onClick={handleAdd} disabled={adding || !query.trim()} style={{ padding: '0 18px' }}>
            {adding ? '…' : 'Voeg toe'}
          </button>
        </div>
      </div>

      {/* privacy */}
      <button
        className="card tap anim-up d3"
        onClick={togglePrivacy}
        style={{ display: 'flex', alignItems: 'center', gap: 13, textAlign: 'left' }}
      >
        <div style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: isPrivate ? 'rgba(251,94,94,0.12)' : 'var(--surface-2)', border: '1px solid ' + (isPrivate ? 'rgba(251,94,94,0.25)' : 'var(--line)'),
        }}>
          <Icon name={isPrivate ? 'logout' : 'user'} size={18} color={isPrivate ? 'var(--red)' : 'var(--text-3)'} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 14.5 }}>Privé profiel</p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
            {isPrivate ? 'Niemand kan je trainingen bekijken' : 'Vrienden kunnen je trainingen bekijken'}
          </p>
        </div>
        <span style={{ width: 44, height: 26, borderRadius: 999, background: isPrivate ? 'var(--red)' : 'var(--surface-3)', position: 'relative', transition: 'background .2s', flexShrink: 0 }}>
          <span style={{ position: 'absolute', top: 3, left: isPrivate ? 21 : 3, width: 20, height: 20, borderRadius: 999, background: '#fff', transition: 'left .2s var(--ease)' }} />
        </span>
      </button>

      {/* vriendenlijst */}
      <div className="anim-up d4">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 4px 12px' }}>
          <Eyebrow icon="layers">Je vrienden</Eyebrow>
          <span className="sub" style={{ color: 'var(--text-3)' }}>{friends.length}</span>
        </div>
        {loading ? (
          <div className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skel" style={{ height: 64 }} />)}
          </div>
        ) : friends.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 26 }}>
            <p className="sub" style={{ color: 'var(--text-3)' }}>Nog geen vrienden. Voeg er eentje toe met een code of naam.</p>
          </div>
        ) : (
          <div className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
            {friends.map(f => (
              <div key={f.username} className="card" style={{ display: 'flex', alignItems: 'center', gap: 13, padding: 14 }}>
                <button
                  onClick={() => onViewFriend(f.username)}
                  style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 13, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-ui)' }}
                >
                  <div className="avatar" style={{ width: 42, height: 42, fontSize: 18, background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)', flexShrink: 0 }}>
                    {f.username[0]?.toUpperCase() || '?'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.username}</p>
                    <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
                      {f.isPrivate ? '🔒 Privé' : 'Bekijk trainingen'}
                    </p>
                  </div>
                  {!f.isPrivate && <Icon name="chevR" size={16} color="var(--text-4)" />}
                </button>
                <button className="icon-btn" onClick={() => handleRemove(f.username)} style={{ width: 32, height: 32, color: 'var(--text-4)' }} title="Verwijderen">
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
