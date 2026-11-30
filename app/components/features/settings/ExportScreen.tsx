'use client'
import { useEffect, useMemo, useState } from 'react'
import { Icon, ScreenTitle, SubBack, SectionHead, EmptyState } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { nl } from '@/lib/format'
import {
  loadExportData, toMarkdown, toCsv, summary, AI_PROMPT,
  type ExportData, type ExportFormat, type Period,
} from '@/lib/export'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'Alles' },
  { id: '12m', label: '12 maanden' },
  { id: '3m', label: '3 maanden' },
]

/** Tekst naar het klembord, met een terugval voor oudere WebViews. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch { return false }
  }
}

export default function ExportScreen({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const [period, setPeriod] = useState<Period>('all')
  const [format, setFormat] = useState<ExportFormat>('markdown')
  const [withPrompt, setWithPrompt] = useState(true)
  const [result, setResult] = useState<{ key: Period; data: ExportData } | null>(null)
  const toast = useToast()

  useEffect(() => {
    let cancelled = false
    loadExportData(currentUser, period).then(data => { if (!cancelled) setResult({ key: period, data }) })
    return () => { cancelled = true }
  }, [currentUser, period])

  const loading = result?.key !== period
  const data = loading ? null : result!.data
  const stats = data ? summary(data) : null

  const text = useMemo(() => {
    if (!data) return ''
    if (format === 'csv') return toCsv(data)
    const md = toMarkdown(data)
    return withPrompt ? `${AI_PROMPT}\n\n---\n\n${md}` : md
  }, [data, format, withPrompt])

  const fileName = `titan-trainingen-${currentUser.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.${format === 'csv' ? 'csv' : 'md'}`
  const kb = Math.max(1, Math.round(new Blob([text]).size / 1024))
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const onCopy = async () => {
    const ok = await copyText(text)
    toast({ message: ok ? 'Gekopieerd — plak het in Gemini' : 'Kopiëren lukte niet; probeer Delen of Downloaden' })
  }

  const onShare = async () => {
    try {
      const file = new File([text], fileName, { type: format === 'csv' ? 'text/csv' : 'text/markdown' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'TITAN trainingen' })
      else await navigator.share({ title: 'TITAN trainingen', text })
    } catch { /* geannuleerd */ }
  }

  const onDownload = () => {
    const url = URL.createObjectURL(new Blob([text], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = fileName
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Beheer" title="Exporteren" />

      <p className="sub anim-up" style={{ marginTop: -8, padding: '0 4px' }}>
        Al je trainingen in één bestand, om te laten analyseren door bijvoorbeeld Gemini of om in een spreadsheet te openen.
      </p>

      {/* keuzes */}
      <div className="anim-up d1" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
        <div>
          <p className="form-label" style={{ marginTop: 0 }}>Periode</p>
          <div className="seg" role="tablist" aria-label="Periode">
            {PERIODS.map(p => (
              <button key={p.id} role="tab" aria-selected={period === p.id} className={period === p.id ? 'on' : ''} onClick={() => setPeriod(p.id)}>{p.label}</button>
            ))}
          </div>
        </div>
        <div>
          <p className="form-label" style={{ marginTop: 0 }}>Formaat</p>
          <div className="seg seg-icons" role="tablist" aria-label="Formaat">
            <button role="tab" aria-selected={format === 'markdown'} className={format === 'markdown' ? 'on' : ''} onClick={() => setFormat('markdown')}>
              <Icon name="sparkles" size={14} /> Voor AI
            </button>
            <button role="tab" aria-selected={format === 'csv'} className={format === 'csv' ? 'on' : ''} onClick={() => setFormat('csv')}>
              <Icon name="layers" size={14} /> Spreadsheet (CSV)
            </button>
          </div>
        </div>
      </div>

      {/* wat zit erin */}
      {loading && <div className="skel" style={{ height: 150 }} />}

      {!loading && stats && stats.logs === 0 && (
        <div className="card" style={{ padding: 0 }}>
          <EmptyState icon="dumbbell" title="Geen trainingen in deze periode" text="Kies een langere periode of log eerst een paar trainingen." />
        </div>
      )}

      {!loading && stats && stats.logs > 0 && (
        <>
          <div className="card anim-up d2">
            <div className="hero-stats" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
              <div><span className="num">{nl(stats.days, 0)}</span><span className="stat-label">Dagen</span></div>
              <div><span className="num">{nl(stats.exercises, 0)}</span><span className="stat-label">Oefeningen</span></div>
              <div><span className="num">{nl(stats.sets, 0)}</span><span className="stat-label">Sets</span></div>
            </div>
            {format === 'markdown' && (
              <button
                className="row"
                role="switch"
                aria-checked={withPrompt}
                onClick={() => setWithPrompt(v => !v)}
                style={{ width: '100%', marginTop: 'var(--s-4)', paddingTop: 'var(--s-4)', borderTop: '1px solid var(--line)', background: 'none', border: 'none', borderTopStyle: 'solid', borderTopWidth: 1, borderTopColor: 'var(--line)', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
              >
                <div className="row-main">
                  <p className="row-title" style={{ fontSize: 14.5 }}>Vraag voor de AI meekopiëren</p>
                  <p className="row-meta" style={{ whiteSpace: 'normal' }}>“Analyseer mijn progressie, zwakke punten en balans, en geef aanbevelingen.”</p>
                </div>
                <span className={'switch' + (withPrompt ? ' on' : '')} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* acties */}
          <div className="anim-up d3" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-2)' }}>
            <button className="btn btn-primary btn-block btn-lg" onClick={onCopy}>
              <Icon name="copy" size={17} /> Kopiëren
            </button>
            <div style={{ display: 'flex', gap: 'var(--s-2)' }}>
              {canShare && (
                <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onShare}>
                  <Icon name="send" size={15} /> Delen
                </button>
              )}
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onDownload}>
                <Icon name="arrowR" size={15} style={{ transform: 'rotate(90deg)' }} /> Downloaden
              </button>
            </div>
            <p className="row-meta" style={{ textAlign: 'center' }}>{fileName} · {nl(kb, 0)} kB</p>
          </div>

          {/* voorbeeld */}
          <div className="anim-up d4">
            <div style={{ paddingBottom: 'var(--s-2)' }}><SectionHead icon="book">Voorbeeld</SectionHead></div>
            <pre className="export-preview">{text.split('\n').slice(0, 28).join('\n')}{text.split('\n').length > 28 ? '\n…' : ''}</pre>
          </div>
        </>
      )}
    </div>
  )
}
