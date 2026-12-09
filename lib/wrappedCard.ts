/**
 * De deelbare Wrapped-kaart: een 1080×1920 PNG (story-formaat), getekend op
 * een canvas in de kleuren en lettertypes van het huidige thema.
 */
import type { WrappedStats } from '@/lib/wrapped'
import { nl, volume as fmtVolume } from '@/lib/format'

const W = 1080, H = 1920, PAD = 90

function tokens() {
  const cs = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  // next/font zet de font-variabelen op <body>, niet op :root
  const bs = getComputedStyle(document.body)
  const font = (name: string, fallback: string) => {
    const f = bs.getPropertyValue(name).trim()
    return f ? `${f}, ${fallback}` : fallback
  }
  return {
    bg: v('--bg', '#0B0B0D'),
    text: v('--text', '#F5F5F6'),
    text2: v('--text-2', '#A1A1AA'),
    text3: v('--text-3', '#8A8A93'),
    accent: v('--accent', '#4F7CFF'),
    accent2: v('--accent-2', '#6E94FF'),
    accentText: v('--accent-text', '#6E94FF'),
    glow: v('--accent-glow', 'rgba(79,124,255,0.45)'),
    soft: v('--accent-soft', 'rgba(79,124,255,0.14)'),
    line: v('--accent-line', 'rgba(79,124,255,0.30)'),
    surface: v('--surface', 'rgba(255,255,255,0.04)'),
    hair: v('--line', 'rgba(255,255,255,0.08)'),
    fontNum: font('--font-saira', 'sans-serif'),
    fontUi: font('--font-geist-sans', 'system-ui, sans-serif'),
  }
}

type Ctx = CanvasRenderingContext2D & { letterSpacing?: string }

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Zet het font en verkleint tot de tekst in maxW past. */
function fit(ctx: Ctx, text: string, maxW: number, size: number, weight: number, family: string, min = 28): number {
  let s = size
  for (;;) {
    ctx.font = `${weight} ${s}px ${family}`
    if (ctx.measureText(text).width <= maxW || s <= min) return s
    s -= 4
  }
}

function spacing(ctx: Ctx, em: number, size: number) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(em * size).toFixed(1)}px`
}

function mark(ctx: Ctx, x: number, y: number, size: number, color: string) {
  const k = size / 64
  ctx.fillStyle = color
  const rects: [number, number, number, number, number][] = [
    [7, 17.5, 50, 6, 3], [13, 10.5, 7.5, 20, 3.4], [43.5, 10.5, 7.5, 20, 3.4], [27.75, 23, 8.5, 30, 4.25],
  ]
  for (const [rx, ry, rw, rh, rr] of rects) {
    roundRect(ctx, x + rx * k, y + ry * k, rw * k, rh * k, rr * k)
    ctx.fill()
  }
}

export async function renderWrappedCard(stats: WrappedStats, user: string): Promise<Blob> {
  const t = tokens()
  try {
    await Promise.all([
      document.fonts?.load(`700 100px ${t.fontNum}`),
      document.fonts?.load(`600 40px ${t.fontUi}`),
    ])
  } catch { /* dan maar het terugvalfont */ }

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d') as Ctx
  if (!ctx) throw new Error('canvas')

  // achtergrond + gloed
  ctx.fillStyle = t.bg
  ctx.fillRect(0, 0, W, H)
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  glow(W - 80, 260, 900, t.glow)
  glow(60, H - 160, 820, t.soft)

  // dunne ringen rechtsboven
  ctx.strokeStyle = t.line
  ctx.lineWidth = 2
  for (const r of [260, 380, 500]) {
    ctx.globalAlpha = 0.5 - r / 1400
    ctx.beginPath()
    ctx.arc(W - 40, 220, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // kop
  mark(ctx, PAD, 96, 96, t.accent)
  ctx.fillStyle = t.text
  ctx.font = `700 64px ${t.fontNum}`
  spacing(ctx, 0.06, 64)
  ctx.textBaseline = 'middle'
  ctx.fillText('TITAN', PAD + 112, 146)
  ctx.font = `600 30px ${t.fontUi}`
  spacing(ctx, 0.28, 30)
  ctx.fillStyle = t.accentText
  ctx.textAlign = 'right'
  ctx.fillText('WRAPPED', W - PAD, 146)
  ctx.textAlign = 'left'

  // jaartal
  ctx.textBaseline = 'alphabetic'
  spacing(ctx, -0.01, 380)
  fit(ctx, String(stats.year), W - PAD * 2, 470, 700, t.fontNum)
  const yg = ctx.createLinearGradient(PAD, 300, W - PAD, 620)
  yg.addColorStop(0, t.text)
  yg.addColorStop(0.55, t.accent2)
  yg.addColorStop(1, t.accent)
  ctx.fillStyle = yg
  ctx.fillText(String(stats.year), PAD - 8, 600)

  spacing(ctx, 0, 44)
  ctx.fillStyle = t.text2
  fit(ctx, `${user} · jouw jaar onder de stang`, W - PAD * 2, 44, 500, t.fontUi)
  ctx.fillText(`${user} · jouw jaar onder de stang`, PAD, 680)

  // persona
  const py = 740, ph = 220
  roundRect(ctx, PAD, py, W - PAD * 2, ph, 44)
  ctx.fillStyle = t.soft
  ctx.fill()
  ctx.strokeStyle = t.line
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.font = `600 28px ${t.fontUi}`
  spacing(ctx, 0.22, 28)
  ctx.fillStyle = t.accentText
  ctx.fillText('JOUW TITAN-TYPE', PAD + 56, py + 74)
  spacing(ctx, 0.01, 104)
  ctx.fillStyle = t.text
  fit(ctx, stats.persona.title.toUpperCase(), W - PAD * 2 - 112, 104, 700, t.fontNum)
  ctx.fillText(stats.persona.title.toUpperCase(), PAD + 56, py + 172)

  // statistieken
  const vol = fmtVolume(stats.volume)
  const cells: { label: string; value: string; unit?: string }[] = [
    { label: 'Trainingsdagen', value: nl(stats.days, 0) },
    { label: 'Totaal getild', value: vol.value, unit: vol.unit },
    { label: 'Records', value: nl(stats.prs, 0) },
    { label: 'Zwaarste lift', value: stats.heaviest ? nl(stats.heaviest.weight) : '—', unit: stats.heaviest ? 'kg' : undefined },
    { label: 'Langste reeks', value: nl(stats.weekStreak, 0), unit: 'wk' },
    { label: 'Favoriet', value: stats.topExercise?.naam ?? '—' },
  ]
  const gx = PAD, gy = 1010, gap = 36
  const cw = (W - PAD * 2 - gap) / 2, ch = 236
  cells.forEach((c, i) => {
    const x = gx + (i % 2) * (cw + gap)
    const y = gy + Math.floor(i / 2) * (ch + gap)
    roundRect(ctx, x, y, cw, ch, 36)
    ctx.fillStyle = t.surface
    ctx.globalAlpha = 0.72
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = t.hair
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.font = `600 26px ${t.fontUi}`
    spacing(ctx, 0.16, 26)
    ctx.fillStyle = t.text3
    ctx.fillText(c.label.toUpperCase(), x + 40, y + 64)

    spacing(ctx, 0, 120)
    ctx.fillStyle = t.text
    const isText = i === 5
    const unitW = c.unit ? (ctx.font = `600 44px ${t.fontUi}`, ctx.measureText(' ' + c.unit).width) : 0
    const text = isText ? c.value.toUpperCase() : c.value
    fit(ctx, text, cw - 80 - unitW, isText ? 84 : 128, 700, t.fontNum, 40)
    ctx.fillText(text, x + 40, y + ch - 46)
    if (c.unit) {
      const w = ctx.measureText(text).width
      ctx.font = `600 44px ${t.fontUi}`
      ctx.fillStyle = t.text2
      ctx.fillText(c.unit, x + 40 + w + 12, y + ch - 46)
    }
  })

  // voet
  ctx.textAlign = 'center'
  ctx.font = `600 28px ${t.fontUi}`
  spacing(ctx, 0.3, 28)
  ctx.fillStyle = t.text3
  ctx.fillText('TITAN · GYM', W / 2, H - 70)

  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png')
  })
}
