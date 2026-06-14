'use client'
import { useState, useEffect, useCallback } from 'react'
import { Icon, ScreenTitle, SubBack, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import {
  getMyProfileMeta, setPrivacy, searchUsers, listFriends, listIncomingRequests, listOutgoingRequests,
  requestFriend, acceptRequest, declineRequest, removeFriend, FriendInfo,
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
  const [requests, setRequests] = useState<string[]>([])
  const [outgoing, setOutgoing] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FriendInfo[]>([])
  const [searching, setSearching] = useState(false)
  const [loading, setLoading] = useState(true)
  const toast = useToast()
  const confirm = useConfirm()

  const refresh = useCallback(async () => {
    const [meta, list, reqs, out] = await Promise.all([
      getMyProfileMeta(currentUser), listFriends(currentUser),
      listIncomingRequests(currentUser), listOutgoingRequests(currentUser),
    ])
    setCode(meta.code)
    setIsPrivate(meta.isPrivate)
    setFriends(list)
    setRequests(reqs)
    setOutgoing(out)
    setLoading(false)
  }, [currentUser])

  useEffect(() => { void (async () => { await refresh() })() }, [refresh])

  // live zoeken (debounced) terwijl je typt
  useEffect(() => {
    const q = query.trim()
    let active = true
    const id = setTimeout(async () => {
      if (!q) { if (active) { setResults([]); setSearching(false) }; return }
      if (active) setSearching(true)
      const found = await searchUsers(currentUser, q)
      if (active) { setResults(found); setSearching(false) }
    }, 220)
    return () => { active = false; clearTimeout(id) }
  }, [query, currentUser])

  // relatie met een gezochte persoon
  const relation = (name: string): 'friend' | 'incoming' | 'outgoing' | 'none' => {
    const l = name.toLowerCase()
    if (friends.some(f => f.username.toLowerCase() === l)) return 'friend'
    if (requests.some(r => r.toLowerCase() === l)) return 'incoming'
    if (outgoing.some(o => o.toLowerCase() === l)) return 'outgoing'
    return 'none'
  }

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

  const handleSend = async (name: string) => {
    setOutgoing(prev => [...prev, name]) // direct als 'verzonden' tonen
    const { message, accepted } = await requestFriend(currentUser, name)
    toast({ message })
    refresh()
    return accepted
  }

  const handleAccept = async (name: string) => {
    setRequests(prev => prev.filter(r => r !== name))
    const ok = await acceptRequest(currentUser, name)
    if (ok) { toast({ message: `Je bent nu vrienden met ${name}! 🎉` }); refresh() }
    else { toast({ message: 'Mislukt' }); refresh() }
  }

  const handleDecline = async (name: string) => {
    setRequests(prev => prev.filter(r => r !== name))
    await declineRequest(currentUser, name)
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

      {/* mensen zoeken (live) */}
      <div className="card anim-up d2">
        <Eyebrow icon="plus">Mensen zoeken</Eyebrow>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 11, padding: '10px 13px' }}>
          <Icon name="book" size={16} color="var(--text-3)" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Zoek op naam of vriendcode…"
            autoCapitalize="none"
            style={{ flex: 1, background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 14.5, fontFamily: 'var(--font-ui)', outline: 'none' }}
          />
          {query && (
            <button onClick={() => setQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-4)', display: 'flex' }}>
              <Icon name="x" size={15} />
            </button>
          )}
        </div>

        {query.trim() && (
          <div className="stack" style={{ '--stack': '8px', marginTop: 12 } as React.CSSProperties}>
            {searching && results.length === 0 ? (
              <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '10px 0' }}>Zoeken…</p>
            ) : results.length === 0 ? (
              <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '10px 0' }}>Niemand gevonden voor &ldquo;{query.trim()}&rdquo;.</p>
            ) : (
              results.map(p => {
                const rel = relation(p.username)
                return (
                  <div key={p.username} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                    <button
                      onClick={() => { if (!p.isPrivate) onViewFriend(p.username) }}
                      style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 11, background: 'none', border: 'none', cursor: p.isPrivate ? 'default' : 'pointer', textAlign: 'left', fontFamily: 'var(--font-ui)' }}
                    >
                      <div className="avatar" style={{ width: 36, height: 36, fontSize: 15, background: 'var(--surface-3)', borderColor: 'var(--line)', color: 'var(--text-2)', flexShrink: 0 }}>
                        {p.username[0]?.toUpperCase() || '?'}
                      </div>
                      <span style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.username}{p.isPrivate && <span className="sub" style={{ color: 'var(--text-4)', fontWeight: 400 }}> · 🔒</span>}
                      </span>
                    </button>
                    {rel === 'friend' ? (
                      <span className="sub" style={{ color: 'var(--green)', fontWeight: 600, flexShrink: 0 }}>✓ Vrienden</span>
                    ) : rel === 'incoming' ? (
                      <button className="btn btn-primary" onClick={() => handleAccept(p.username)} style={{ padding: '7px 13px', fontSize: 12.5 }}>Accepteer</button>
                    ) : rel === 'outgoing' ? (
                      <span className="sub" style={{ color: 'var(--text-3)', flexShrink: 0 }}>Verzonden</span>
                    ) : (
                      <button className="btn btn-primary" onClick={() => handleSend(p.username)} style={{ padding: '7px 13px', fontSize: 12.5 }}>Verstuur</button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}
        {!query.trim() && (
          <p className="sub" style={{ color: 'var(--text-4)', fontSize: 11, marginTop: 8 }}>Typ een naam of plak een vriendcode. De ander moet je verzoek accepteren.</p>
        )}
      </div>

      {/* binnenkomende verzoeken */}
      {requests.length > 0 && (
        <div className="card anim-up" style={{ borderColor: 'var(--accent-line)' }}>
          <Eyebrow icon="user" color="var(--accent-2)">Verzoeken · {requests.length}</Eyebrow>
          <div className="stack" style={{ '--stack': '9px', marginTop: 12 } as React.CSSProperties}>
            {requests.map(name => (
              <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <div className="avatar" style={{ width: 38, height: 38, fontSize: 16, background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)', flexShrink: 0 }}>
                  {name[0]?.toUpperCase() || '?'}
                </div>
                <span style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                <button className="btn btn-primary" onClick={() => handleAccept(name)} style={{ padding: '8px 14px', fontSize: 13 }}>Accepteer</button>
                <button className="icon-btn" onClick={() => handleDecline(name)} style={{ width: 34, height: 34, color: 'var(--text-3)' }} title="Weigeren">
                  <Icon name="x" size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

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
