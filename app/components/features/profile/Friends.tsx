'use client'
import { useState, useEffect, useCallback } from 'react'
import { Icon, ScreenTitle, SubBack, SectionHead, EmptyState, IconBadge } from '@/app/components/ui/titan'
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

  const Avatar = ({ name, size = 38, tone = 'neutral' }: { name: string; size?: number; tone?: 'neutral' | 'accent' }) => (
    <div className="avatar" style={{
      width: size, height: size, fontSize: Math.round(size * 0.42),
      ...(tone === 'accent'
        ? { background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)' }
        : { background: 'var(--surface-2)', borderColor: 'var(--line)', color: 'var(--text-2)' }),
    }}>
      {name[0]?.toUpperCase() || '?'}
    </div>
  )

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Sociaal" title="Vrienden" />

      {/* binnenkomende verzoeken — bovenaan, want ze vragen om actie */}
      {requests.length > 0 && (
        <div className="anim-up d1">
          <div style={{ paddingBottom: 'var(--s-2)' }}>
            <SectionHead icon="userPlus" meta={requests.length}>Verzoeken</SectionHead>
          </div>
          <div className="card list" style={{ borderColor: 'var(--accent-line)' }}>
            {requests.map(name => (
              <div key={name} className="list-row" style={{ cursor: 'default' }}>
                <Avatar name={name} tone="accent" />
                <div className="row-main">
                  <p className="row-title">{name}</p>
                  <p className="row-meta">Vriendverzoek</p>
                </div>
                <button className="icon-btn" onClick={() => handleDecline(name)} style={{ width: 34, height: 34 }} aria-label={`Verzoek van ${name} weigeren`}>
                  <Icon name="x" size={16} />
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => handleAccept(name)}>Accepteer</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* vriendenlijst */}
      <div className="anim-up d2">
        <div style={{ paddingBottom: 'var(--s-2)' }}>
          <SectionHead icon="user" meta={loading ? undefined : friends.length}>Je vrienden</SectionHead>
        </div>
        {loading ? (
          <div className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skel" style={{ height: 64 }} />)}
          </div>
        ) : friends.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            <EmptyState icon="user" title="Nog geen vrienden" text="Zoek iemand op naam of deel je vriendcode hieronder." />
          </div>
        ) : (
          <div className="card list">
            {friends.map(f => (
              <div key={f.username} className="list-row" style={{ cursor: 'default', paddingRight: 12 }}>
                <button
                  onClick={() => { if (!f.isPrivate) onViewFriend(f.username) }}
                  className="row"
                  style={{ flex: 1, background: 'none', border: 'none', padding: 0, textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)', cursor: f.isPrivate ? 'default' : 'pointer' }}
                >
                  <Avatar name={f.username} size={40} tone="accent" />
                  <div className="row-main">
                    <p className="row-title">{f.username}</p>
                    <p className="row-meta" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {f.isPrivate ? <><Icon name="lock" size={11} /> Privé profiel</> : 'Bekijk trainingen'}
                    </p>
                  </div>
                  {!f.isPrivate && <Icon name="chevR" size={16} color="var(--text-3)" />}
                </button>
                <button className="icon-btn" onClick={() => handleRemove(f.username)} style={{ width: 32, height: 32, background: 'transparent', borderColor: 'transparent', color: 'var(--text-3)' }} aria-label={`${f.username} verwijderen`}>
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* vrienden toevoegen: zoeken + eigen code */}
      <div className="anim-up d3">
        <div style={{ paddingBottom: 'var(--s-2)' }}>
          <SectionHead icon="userPlus">Vrienden toevoegen</SectionHead>
        </div>
        <div className="card">
          <label className="search-field">
            <Icon name="search" size={16} color="var(--text-3)" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Zoek op naam of vriendcode"
              autoCapitalize="none"
              aria-label="Zoek op naam of vriendcode"
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Zoekveld leegmaken" className="search-clear">
                <Icon name="x" size={15} />
              </button>
            )}
          </label>

          {query.trim() && (
            <div style={{ marginTop: 'var(--s-3)', display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
              {searching && results.length === 0 ? (
                <p className="row-meta" style={{ textAlign: 'center', padding: '6px 0' }}>Zoeken…</p>
              ) : results.length === 0 ? (
                <p className="row-meta" style={{ textAlign: 'center', padding: '6px 0' }}>Niemand gevonden voor &ldquo;{query.trim()}&rdquo;.</p>
              ) : (
                results.map(p => {
                  const rel = relation(p.username)
                  return (
                    <div key={p.username} className="row">
                      <button
                        onClick={() => { if (!p.isPrivate) onViewFriend(p.username) }}
                        className="row"
                        style={{ flex: 1, background: 'none', border: 'none', padding: 0, textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)', cursor: p.isPrivate ? 'default' : 'pointer' }}
                      >
                        <Avatar name={p.username} size={36} />
                        <div className="row-main">
                          <p className="row-title" style={{ fontSize: 14.5 }}>{p.username}</p>
                          {p.isPrivate && <p className="row-meta" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icon name="lock" size={11} /> Privé</p>}
                        </div>
                      </button>
                      {rel === 'friend' ? (
                        <span className="tag" style={{ color: 'var(--green)' }}><Icon name="check" size={11} stroke={2.4} />&nbsp;Vrienden</span>
                      ) : rel === 'incoming' ? (
                        <button className="btn btn-primary btn-sm" onClick={() => handleAccept(p.username)}>Accepteer</button>
                      ) : rel === 'outgoing' ? (
                        <span className="tag">Verzonden</span>
                      ) : (
                        <button className="btn btn-soft btn-sm" onClick={() => handleSend(p.username)}><Icon name="plus" size={13} stroke={2.2} /> Toevoegen</button>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          )}

          <div className="hr" style={{ margin: 'var(--s-4) 0' }} />

          {/* mijn vriendcode */}
          <div className="row">
            <div className="row-main">
              <p className="eyebrow">Jouw vriendcode</p>
              <p className="num" style={{ fontSize: 22, letterSpacing: '0.18em', marginTop: 4, color: 'var(--text)' }}>{code ?? '······'}</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={copyCode} disabled={!code}>
              <Icon name="copy" size={14} /> Kopieer
            </button>
          </div>
          <p className="row-meta" style={{ marginTop: 'var(--s-2)' }}>Deel je code; de ander moet je verzoek accepteren.</p>
        </div>
      </div>

      {/* privacy */}
      <div className="anim-up d4">
        <div style={{ paddingBottom: 'var(--s-2)' }}>
          <SectionHead icon="lock">Privacy</SectionHead>
        </div>
        <button
          className="card tap row"
          onClick={togglePrivacy}
          role="switch"
          aria-checked={isPrivate}
          style={{ width: '100%', textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
        >
          <IconBadge icon="lock" tone={isPrivate ? 'red' : 'neutral'} size="sm" />
          <div className="row-main">
            <p className="row-title" style={{ fontSize: 14.5 }}>Privé profiel</p>
            <p className="row-meta">{isPrivate ? 'Niemand ziet je trainingen' : 'Vrienden zien je trainingen'}</p>
          </div>
          <span className={'switch' + (isPrivate ? ' on' : '')} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
