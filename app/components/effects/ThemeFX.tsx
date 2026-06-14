'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Geanimeerde thema-achtergrond op een enkel canvas, zonder externe library.
 * Alleen actief voor thema's met een effect; respecteert prefers-reduced-motion
 * en pauzeert wanneer het tabblad verborgen is. Het canvas zit achter de
 * content (z-index 0) en vangt geen tikken op (pointer-events: none).
 */
type FX = 'matrix' | 'grid' | 'pixels' | 'stars' | 'embers' | 'scan' | 'energy'

const THEME_FX: Record<string, FX> = {
  terminal: 'matrix',
  synthwave: 'grid',
  arcade: 'pixels',
  cosmos: 'stars',
  forge: 'embers',
  hud: 'scan',
  godmode: 'energy',
}

interface RGB { r: number; g: number; b: number }

function readVar(name: string, fallback: RGB): RGB {
  if (typeof window === 'undefined') return fallback
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const m = raw.match(/^#([0-9a-f]{6})$/i)
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export default function ThemeFX() {
  const [fx, setFx] = useState<FX | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // huidige thema volgen (gezet op <html>); Settings + loader sturen een event
  useEffect(() => {
    const read = () => setFx(THEME_FX[document.documentElement.getAttribute('data-theme') || ''] ?? null)
    read()
    window.addEventListener('titan-theme-change', read)
    return () => window.removeEventListener('titan-theme-change', read)
  }, [])

  useEffect(() => {
    if (!fx) return
    if (typeof window === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let W = 0, H = 0
    const resize = () => {
      W = canvas.clientWidth; H = canvas.clientHeight
      canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const accent = readVar('--accent', { r: 80, g: 124, b: 255 })
    const accent2 = readVar('--accent-2', accent)
    const gold = readVar('--gold', { r: 245, g: 180, b: 60 })
    const bg = readVar('--bg', { r: 8, g: 8, b: 10 })

    let step: () => void = () => {}

    if (fx === 'matrix') {
      const fs = 15
      let drops: number[] = []
      const init = () => { drops = new Array(Math.ceil(W / fs)).fill(0).map(() => Math.random() * -40) }
      init()
      const glyphs = 'アイウエカキクケサシ0123456789<>=*+'
      step = () => {
        ctx.fillStyle = `rgba(${bg.r},${bg.g},${bg.b},0.14)`
        ctx.fillRect(0, 0, W, H)
        ctx.font = `${fs}px monospace`
        for (let i = 0; i < drops.length; i++) {
          const ch = glyphs[(Math.random() * glyphs.length) | 0]
          const y = drops[i] * fs
          ctx.fillStyle = `rgba(${accent2.r},${accent2.g},${accent2.b},0.95)`
          ctx.fillText(ch, i * fs, y)
          ctx.fillStyle = `rgba(${accent.r},${accent.g},${accent.b},0.35)`
          ctx.fillText(glyphs[(Math.random() * glyphs.length) | 0], i * fs, y - fs)
          if (y > H && Math.random() > 0.975) drops[i] = 0
          drops[i]++
        }
      }
    } else if (fx === 'grid') {
      const horizon = () => H * 0.46
      let off = 0
      step = () => {
        ctx.clearRect(0, 0, W, H)
        const hz = horizon()
        // zon-gloed
        const g = ctx.createRadialGradient(W / 2, hz, 0, W / 2, hz, H * 0.3)
        g.addColorStop(0, `rgba(${accent2.r},${accent2.g},${accent2.b},0.35)`)
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, hz)
        ctx.lineWidth = 1
        // verticale lijnen naar verdwijnpunt
        ctx.strokeStyle = `rgba(${accent.r},${accent.g},${accent.b},0.35)`
        for (let i = -12; i <= 12; i++) {
          ctx.beginPath()
          ctx.moveTo(W / 2, hz)
          ctx.lineTo(W / 2 + i * (W / 8), H)
          ctx.stroke()
        }
        // horizontale lijnen die naar je toe rollen
        off = (off + 0.008) % 1
        for (let k = 1; k <= 18; k++) {
          const t = ((k + off) / 18)
          const y = hz + t * t * (H - hz)
          ctx.strokeStyle = `rgba(${accent.r},${accent.g},${accent.b},${0.4 * t})`
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
        }
      }
    } else if (fx === 'pixels') {
      const palette = [accent, accent2, gold, { r: 255, g: 46, b: 151 }]
      type P = { x: number; y: number; s: number; v: number; c: RGB }
      let ps: P[] = []
      const make = (): P => ({
        x: Math.random() * W, y: H + Math.random() * H, s: 3 + Math.random() * 5,
        v: 0.3 + Math.random() * 1.1, c: palette[(Math.random() * palette.length) | 0],
      })
      const init = () => { ps = new Array(Math.min(70, Math.round(W / 6))).fill(0).map(make) }
      init()
      step = () => {
        ctx.clearRect(0, 0, W, H)
        for (const p of ps) {
          p.y -= p.v
          if (p.y < -p.s) { Object.assign(p, make(), { y: H + p.s }) }
          ctx.fillStyle = `rgba(${p.c.r},${p.c.g},${p.c.b},0.9)`
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s)
        }
      }
    } else if (fx === 'stars') {
      type S = { x: number; y: number; r: number; ph: number; sp: number; d: number }
      let ss: S[] = []
      let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null
      let t = 0
      const init = () => {
        ss = new Array(Math.min(150, Math.round(W * H / 6000))).fill(0).map(() => ({
          x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.3,
          ph: Math.random() * 6.28, sp: 0.5 + Math.random() * 2, d: 0.05 + Math.random() * 0.15,
        }))
      }
      init()
      step = () => {
        t += 0.016
        ctx.clearRect(0, 0, W, H)
        for (const s of ss) {
          s.y += s.d; if (s.y > H) s.y = 0
          const a = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph))
          ctx.fillStyle = `rgba(255,255,255,${a})`
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill()
        }
        if (!shoot && Math.random() < 0.006) {
          shoot = { x: Math.random() * W * 0.6, y: Math.random() * H * 0.4, vx: 6 + Math.random() * 4, vy: 3 + Math.random() * 2, life: 1 }
        }
        if (shoot) {
          shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= 0.02
          ctx.strokeStyle = `rgba(${accent2.r},${accent2.g},${accent2.b},${Math.max(0, shoot.life)})`
          ctx.lineWidth = 2
          ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 5, shoot.y - shoot.vy * 5); ctx.stroke()
          if (shoot.life <= 0 || shoot.x > W) shoot = null
        }
      }
    } else if (fx === 'scan') {
      // HUD: een lichtgevende scan-lijn die naar beneden sweept + zwevende ticks
      let y = 0
      const ticks = new Array(Math.min(40, Math.round(W / 16))).fill(0).map(() => ({
        x: Math.random() * W, y: Math.random() * H, a: 0.2 + Math.random() * 0.5,
      }))
      step = () => {
        ctx.clearRect(0, 0, W, H)
        // zwevende meetpuntjes
        for (const t of ticks) {
          t.y -= 0.25; if (t.y < 0) t.y = H
          ctx.fillStyle = `rgba(${accent.r},${accent.g},${accent.b},${t.a * 0.5})`
          ctx.fillRect(t.x, t.y, 2, 2)
        }
        // scan-lijn met gloed
        y += 1.6; if (y > H + 60) y = -60
        const grad = ctx.createLinearGradient(0, y - 50, 0, y + 6)
        grad.addColorStop(0, 'rgba(0,0,0,0)')
        grad.addColorStop(1, `rgba(${accent.r},${accent.g},${accent.b},0.16)`)
        ctx.fillStyle = grad
        ctx.fillRect(0, y - 50, W, 56)
        ctx.fillStyle = `rgba(${accent2.r},${accent2.g},${accent2.b},0.85)`
        ctx.fillRect(0, y, W, 2)
      }
    } else if (fx === 'energy') {
      // GODMODE: opstijgende gouden vonken + inslaande bliksem + flits
      type P = { x: number; y: number; vy: number; vx: number; s: number; life: number }
      const mk = (): P => ({ x: Math.random() * W, y: H + 10, vy: 1 + Math.random() * 2.5, vx: (Math.random() - 0.5) * 0.6, s: 1 + Math.random() * 2.5, life: 1 })
      const ps: P[] = new Array(Math.min(120, Math.round(W / 4))).fill(0).map(() => Object.assign(mk(), { y: Math.random() * H, life: Math.random() }))
      let bolt: [number, number][] | null = null
      let boltLife = 0
      let flash = 0
      let nextBolt = 20 + Math.random() * 45
      const makeBolt = (): [number, number][] => {
        const pts: [number, number][] = []
        let cx = Math.random() * W
        const segs = 14
        for (let i = 0; i <= segs; i++) { pts.push([cx, (i / segs) * H]); cx += (Math.random() - 0.5) * 46 }
        return pts
      }
      step = () => {
        ctx.fillStyle = `rgba(${bg.r},${bg.g},${bg.b},0.22)`
        ctx.fillRect(0, 0, W, H)
        // vonken
        for (const p of ps) {
          p.y -= p.vy; p.x += p.vx + Math.sin(p.y * 0.03) * 0.4; p.life -= 0.006
          if (p.life <= 0 || p.y < -10) Object.assign(p, mk())
          ctx.fillStyle = `rgba(${gold.r},${gold.g},${gold.b},${Math.max(0, p.life)})`
          ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.29); ctx.fill()
        }
        // bliksem plannen (vaker + feller in beestmodus)
        if (--nextBolt <= 0) { bolt = makeBolt(); boltLife = 8; flash = 0.7; nextBolt = 28 + Math.random() * 60 }
        if (bolt && boltLife > 0) {
          ctx.shadowBlur = 18; ctx.shadowColor = `rgba(${accent.r},${accent.g},${accent.b},0.9)`
          ctx.strokeStyle = `rgba(${accent.r},${accent.g},${accent.b},${0.5})`
          ctx.lineWidth = 6; ctx.beginPath()
          bolt.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
          ctx.strokeStyle = `rgba(255,255,240,${Math.min(1, boltLife / 5)})`
          ctx.lineWidth = 2; ctx.beginPath()
          bolt.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke()
          ctx.shadowBlur = 0
          boltLife--
        }
        if (flash > 0) {
          ctx.fillStyle = `rgba(${accent2.r},${accent2.g},${accent2.b},${flash * 0.12})`
          ctx.fillRect(0, 0, W, H)
          flash -= 0.08
        }
      }
    } else { // embers
      type E = { x: number; y: number; vy: number; vx: number; s: number; life: number }
      let es: E[] = []
      const make = (): E => ({
        x: Math.random() * W, y: H + 10, vy: 0.5 + Math.random() * 1.5,
        vx: (Math.random() - 0.5) * 0.4, s: 1 + Math.random() * 2.5, life: 1,
      })
      const init = () => { es = new Array(Math.min(70, Math.round(W / 6))).fill(0).map(() => Object.assign(make(), { y: Math.random() * H, life: Math.random() })) }
      init()
      step = () => {
        ctx.fillStyle = `rgba(${bg.r},${bg.g},${bg.b},0.16)`
        ctx.fillRect(0, 0, W, H)
        for (const e of es) {
          e.y -= e.vy; e.x += e.vx + Math.sin(e.y * 0.02) * 0.3; e.life -= 0.006
          if (e.life <= 0 || e.y < -10) Object.assign(e, make())
          const mix = e.life
          const r = Math.round(gold.r * mix + accent.r * (1 - mix))
          const g = Math.round(gold.g * mix + accent.g * (1 - mix))
          const b = Math.round(gold.b * mix + accent.b * (1 - mix))
          ctx.fillStyle = `rgba(${r},${g},${b},${Math.max(0, e.life)})`
          ctx.beginPath(); ctx.arc(e.x, e.y, e.s, 0, 6.29); ctx.fill()
        }
      }
    }

    let raf = 0
    let running = true
    const loop = () => { if (!running) return; step(); raf = requestAnimationFrame(loop) }
    const onVis = () => {
      running = !document.hidden
      if (running) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop) }
    }
    document.addEventListener('visibilitychange', onVis)
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      running = false
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [fx])

  if (!fx) return null
  return <canvas ref={canvasRef} className="theme-fx" aria-hidden="true" />
}
