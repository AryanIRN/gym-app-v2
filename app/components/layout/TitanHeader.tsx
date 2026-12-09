'use client'
import { useState, useEffect, useRef } from 'react'
import { Icon, TitanMark } from '@/app/components/ui/titan'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import SyncStatus from './SyncStatus'
import { useBackHandler } from '@/app/hooks/useBackHandler'

interface HeaderProps {
  currentUser: string
  onSettings: () => void
  onLogout?: () => void
  wordmark?: string
}

/**
 * Slim v2 header — centered wordmark with an accent bar, and an avatar that
 * opens a small popover (Instellingen / Uitloggen). Today-jump lives in the
 * calendar strip now, so the left zone is an intentional spacer.
 */
export default function TitanHeader({ currentUser, onSettings, onLogout, wordmark = 'TITAN' }: HeaderProps) {
  const [open, setOpen] = useState(false)
  useBackHandler(open, () => setOpen(false))
  const menuRef = useRef<HTMLDivElement | null>(null)
  const confirm = useConfirm()

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handleLogout = async () => {
    setOpen(false)
    if (!onLogout) return
    const ok = await confirm({ title: 'Uitloggen uit TITAN?', confirmLabel: 'Uitloggen', destructive: true })
    if (ok) onLogout()
  }

  return (
    <header className="hdr">
      <div style={{ flex: 1, display: 'flex' }}><SyncStatus /></div>
      <div className="wordmark"><TitanMark size={21} />{wordmark}</div>
      <div style={{ position: 'relative', flex: 1, display: 'flex', justifyContent: 'flex-end' }} ref={menuRef}>
        <button className="avatar" onClick={() => setOpen(o => !o)} title={currentUser}>{currentUser[0]}</button>
        {open && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 18 }} onClick={() => setOpen(false)} />
            <div className="anim-pop" style={{
              position: 'absolute', right: 0, top: 46, zIndex: 19, minWidth: 190,
              background: 'var(--surface)', border: '1px solid var(--line-strong)', borderRadius: 16,
              boxShadow: 'var(--shadow-pop)', overflow: 'hidden', padding: 6,
            }}>
              <div style={{ padding: '8px 10px 10px' }}>
                <p className="eyebrow">Ingelogd als</p>
                <p style={{ fontWeight: 700, fontSize: 15, marginTop: 2 }}>{currentUser}</p>
              </div>
              <div className="hr" style={{ margin: '0 -6px 6px' }} />
              <button className="menu-row" onClick={() => { setOpen(false); onSettings() }}>
                <Icon name="settings" size={17} color="var(--text-2)" /> <span>Instellingen</span>
              </button>
              <button className="menu-row" onClick={handleLogout} style={{ color: 'var(--red)' }}>
                <Icon name="logout" size={17} color="var(--red)" /> <span>Uitloggen</span>
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  )
}
