/**
 * Nep-Supabase voor de eind-tot-eindtests: auth + REST op één poort, met een
 * kleine vaste dataset rond gebruiker "Demo". Zowel de middleware (server) als
 * de browser praten hiermee, dus de echte app draait zonder echte database.
 *
 * GET /__received geeft alle inserts terug, zodat tests kunnen controleren wat
 * de app opsloeg. POST /__reset zet de data terug.
 */
import http from 'node:http'

const PORT = Number(process.env.MOCK_SUPABASE_PORT || 54329)
const USER = 'Demo'
const AUTH_USER = {
  id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', role: 'authenticated',
  email: 'demo@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
}

const pad = (n) => String(n).padStart(2, '0')
/** lokale datum, net als todayLocal() in de app; off = dagen geleden */
const d = (off) => { const x = new Date(); x.setDate(x.getDate() - off); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}` }
const S = (gewicht, reps, extra = {}) => ({ gewicht, reps, ...extra })

function seed() {
  let id = 1
  const log = (off, naam, cat, sets) => ({ id: id++, username: USER, oefening_naam: naam, categorie: cat, notitie: '', sets_data: sets, datum: d(off), created_at: d(off) + 'T18:00:00Z' })
  return {
    logs: [
      log(2, 'Bench Press', 'Borst', [S(100, 5), S(100, 5)]),
      log(2, 'Squat', 'Benen', [S(130, 5), S(130, 5)]),
      log(9, 'Bench Press', 'Borst', [S(97.5, 5), S(97.5, 5)]),
    ],
    user_bio: [{ id: 1, username: USER, weekly_goal: 4, current_weight: 82.4, friend_code: 'TX-4821', is_private: false }],
    profiles: [{ username: USER }],
    oefeningen: ['Bench Press:Borst', 'Squat:Benen', 'Deadlift:Rug', 'Triceps Pushdown:Armen', 'Leg Extension (Machine):Benen']
      .map((s, i) => ({ id: i + 1, naam: s.split(':')[0], categorie: s.split(':')[1], username: null })),
    templates: [{ id: 1, naam: 'Push A', username: USER }, { id: 2, naam: 'Benen', username: USER }],
    template_oefeningen: [
      { id: 1, template_id: 1, oefening_naam: 'Bench Press', categorie: 'Borst', volgorde: 0 },
      { id: 2, template_id: 1, oefening_naam: 'Triceps Pushdown', categorie: 'Armen', volgorde: 1 },
      { id: 3, template_id: 2, oefening_naam: 'Squat', categorie: 'Benen', volgorde: 0 },
    ],
    workout_schedule: [], recurring_schedule: [], workout_sessions: [], cardio_logs: [],
    machine_settings: [],
    bodyweight_logs: [0, 7].map((o, i) => ({ id: i + 1, username: USER, datum: d(o), gewicht: 82.4 + i * 0.4 })),
    chat_messages: [], high_fives: [], war_room_config: [], friends: [],
  }
}

let DB = seed()
let received = []
let nextId = 1000

function filterRows(rows, params) {
  let out = rows
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'or', 'and', 'on_conflict', 'columns'].includes(k)) continue
    const m = /^(eq|neq|gte|lte|gt|lt|in|is|ilike|like)\.(.*)$/.exec(v)
    if (!m) continue
    const [, op, raw] = m
    out = out.filter((r) => {
      if (!(k in r)) return true
      const x = r[k]
      switch (op) {
        case 'eq': return String(x) === raw
        case 'neq': return String(x) !== raw
        case 'gte': return String(x) >= raw
        case 'lte': return String(x) <= raw
        case 'gt': return String(x) > raw
        case 'lt': return String(x) < raw
        case 'in': return raw.replace(/[()"]/g, '').split(',').includes(String(x))
        case 'is': return raw === 'null' ? x == null : String(x) === raw
        default: return String(x).toLowerCase().includes(raw.replace(/[*%]/g, '').toLowerCase())
      }
    })
  }
  const order = params.get('order')
  if (order) {
    const [col, dir] = order.split(',')[0].split('.')
    out = [...out].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'desc' ? -1 : 1))
  }
  const lim = params.get('limit')
  if (lim) out = out.slice(0, +lim)
  return out
}

const CORS = {
  'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
  'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range',
}

const readBody = (req) => new Promise((resolve) => {
  let b = ''
  req.on('data', (c) => { b += c })
  req.on('end', () => resolve(b))
})

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://mock')
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { ...CORS, 'content-type': 'application/json', ...headers })
    res.end(body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body))
  }
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }

  if (u.pathname === '/__received') return send(200, received)
  if (u.pathname === '/__reset') { DB = seed(); received = []; return send(200, { ok: true }) }

  if (u.pathname.startsWith('/auth/v1/user')) return send(200, AUTH_USER)
  if (u.pathname.startsWith('/auth/v1/token')) return send(400, { error: 'invalid_grant' })
  if (u.pathname.startsWith('/auth/v1/')) return send(200, {})
  if (u.pathname.startsWith('/rest/v1/rpc/')) return send(200, [])

  const table = u.pathname.replace('/rest/v1/', '')
  if (req.method === 'POST') {
    const parsed = JSON.parse((await readBody(req)) || '[]')
    const conflict = (req.headers.prefer || '').includes('merge-duplicates') ? (u.searchParams.get('on_conflict') || 'id').split(',') : null
    const rows = []
    for (const r of Array.isArray(parsed) ? parsed : [parsed]) {
      const t = (DB[table] = DB[table] || [])
      const hit = conflict && t.find((x) => conflict.every((c) => String(x[c]) === String(r[c])))
      if (hit) { Object.assign(hit, r); rows.push(hit) } else { const n = { ...r, id: r.id ?? nextId++ }; t.push(n); rows.push(n) }
    }
    received.push({ table, rows })
    const wantsRows = (req.headers.prefer || '').includes('return=representation')
    const single = (req.headers.accept || '').includes('vnd.pgrst.object')
    return send(201, wantsRows ? (single ? rows[0] : rows) : undefined)
  }
  if (req.method === 'PATCH' || req.method === 'DELETE') {
    const body = await readBody(req)
    const hit = filterRows(DB[table] || [], u.searchParams)
    if (req.method === 'PATCH') hit.forEach((r) => Object.assign(r, JSON.parse(body || '{}')))
    else DB[table] = (DB[table] || []).filter((r) => !hit.includes(r))
    if (!(req.headers.prefer || '').includes('return=representation')) return send(204)
    return send(200, (req.headers.accept || '').includes('vnd.pgrst.object') ? hit[0] : hit)
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { await readBody(req); return send(204) }

  const sel = u.searchParams.get('select') || ''
  let rows = filterRows(DB[table] || [], u.searchParams)
  const withEx = (t) => ({ ...t, template_oefeningen: DB.template_oefeningen.filter((e) => e.template_id === t.id) })
  if (table === 'templates' && sel.includes('template_oefeningen(')) rows = rows.map(withEx)
  if (sel.includes('templates(')) rows = rows.map((r) => { const t = DB.templates.find((x) => x.id === r.template_id); return { ...r, templates: t ? withEx(t) : null } })
  const range = { 'content-range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}` }
  if ((req.headers.accept || '').includes('vnd.pgrst.object')) {
    return rows.length ? send(200, rows[0], range) : send(406, { code: 'PGRST116', message: 'no rows' }, range)
  }
  send(200, rows, range)
}).listen(PORT, '127.0.0.1', () => console.log(`mock-supabase op http://127.0.0.1:${PORT}`))
