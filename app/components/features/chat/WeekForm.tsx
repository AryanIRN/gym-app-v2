'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { DAYS } from '@/lib/coachSchema'
import { weekQuestion, type Goal, GOALS, MINUTES } from '@/lib/coach/weekQuestion'
import { Eyebrow, Icon } from '@/app/components/ui/titan'

const KEY = 'titan_week_wish'
const remembered = (): { goal: Goal; minutes: number } => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (GOALS.some(g => g.id === v.goal) && MINUTES.includes(v.minutes)) return v
  } catch { /* eerste keer */ }
  return { goal: 'allebei', minutes: 60 }
}

/** Vier korte vragen; de rest weet de coach uit je logs. */
export default function WeekForm({ usual, onClose, onAsk }: { usual: number[]; onClose: () => void; onAsk: (question: string) => void }) {
  const [days, setDays] = useState<number[]>(usual)
  const [wish] = useState(remembered)
  const [goal, setGoal] = useState<Goal>(wish.goal)
  const [minutes, setMinutes] = useState(wish.minutes)
  const [extra, setExtra] = useState('')
  useBackHandler(true, onClose)

  const go = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ goal, minutes })) } catch { /* vol of geblokkeerd */ }
    onAsk(weekQuestion({ days, goal, minutes, extra }))
  }

  return createPortal(
    <>
      <div className="scrim anim-in ms-scrim" onClick={onClose} />
      <div className="sheet anim-sheet ms-sheet week-form" role="dialog" aria-modal="true" aria-label="Weekschema maken">
        <div className="sheet-grab" />
        <div className="ms-head">
          <div style={{ minWidth: 0 }}>
            <Eyebrow icon="calendar">Coach</Eyebrow>
            <p className="ms-title">Jouw week</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Sluiten"><Icon name="x" size={16} /></button>
        </div>

        <p className="form-label" id="wf-days">Op welke dagen?</p>
        <div className="wf-days" role="group" aria-labelledby="wf-days">
          {DAYS.map((d, i) => (
            <button key={d} type="button" aria-label={d} aria-pressed={days.includes(i + 1)} className={days.includes(i + 1) ? 'on' : undefined}
              onClick={() => setDays(v => (v.includes(i + 1) ? v.filter(x => x !== i + 1) : [...v, i + 1].sort()))}>{d.slice(0, 2)}</button>
          ))}
        </div>

        <p className="form-label" id="wf-goal">Wat wil je?</p>
        <div className="wf-chips" role="radiogroup" aria-labelledby="wf-goal">
          {GOALS.map(g => <button key={g.id} type="button" role="radio" aria-checked={goal === g.id} className={`chip${goal === g.id ? ' on' : ''}`} onClick={() => setGoal(g.id)}>{g.label}</button>)}
        </div>

        <p className="form-label" id="wf-min">Hoeveel minuten per training?</p>
        <div className="wf-chips five" role="radiogroup" aria-labelledby="wf-min">
          {MINUTES.map(m => <button key={m} type="button" role="radio" aria-checked={minutes === m} className={`chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m}</button>)}
        </div>

        <label className="form-label" htmlFor="wf-extra" style={{ display: 'block' }}>Nog iets? Mag leeg</label>
        <textarea id="wf-extra" className="textarea" rows={2} maxLength={300} value={extra} onChange={e => setExtra(e.target.value)} placeholder="Bijv. meer armen, geen squats" />
        <p className="sub" style={{ margin: '8px 0 14px', fontSize: 12.5 }}>Je logs en notities over pijntjes neemt de coach zelf al mee.</p>

        <button type="button" className="btn btn-primary btn-block btn-lg" disabled={!days.length} onClick={go}>
          <Icon name="sparkles" size={17} /> {days.length ? 'Maak mijn week' : 'Kies minstens één dag'}
        </button>
      </div>
    </>,
    document.body,
  )
}
