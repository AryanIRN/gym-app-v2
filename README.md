# TITAN CORE

A workout & recovery tracker built as a Next.js PWA, also packaged as an Android
app via Capacitor. Log sessions, build templates, track PRs, follow guided
workouts, and chat with an AI personal trainer ("Titan").

> Private app — built for me and a few friends. The data model trusts the
> client (see [Security notes](#security-notes)); it is **not** hardened for
> public/multi-tenant use.

## Stack

| Layer        | Tech                                                            |
| ------------ | -------------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, React 19)                              |
| Styling      | Tailwind CSS v4, theme tokens in [`lib/theme.ts`](lib/theme.ts)|
| Backend      | Supabase (Postgres + Auth)                                     |
| AI           | Google Gemini via `@google/generative-ai`                     |
| Mobile       | Capacitor 8 (Android), Health Connect via `@capgo/capacitor-health` |
| Charts / FX  | Recharts, Framer Motion, canvas-confetti                       |

## Features

- **Workout logging** — sets with weight/reps, set types (warm-up, work,
  back-off, drop set, PR attempt), drag-to-reorder, intensity tags, notes.
- **Ghost overlay & history** — shows your previous session for an exercise.
- **Templates** — build, schedule (one-off + weekly blueprint), and run guided
  sessions.
- **PRs & analytics** — Hall of Fame, exercise codex, 1RM oracle, progress
  charts, weekly recap, "mass moved" visualizer.
- **War Room** — a configurable peaking protocol per user (goal, phases, dates),
  with an AI generator that builds a realistic program from your logged progression.
- **AI coach** — streaming chat with context from your real data. Open to all
  users on the free Gemini tier with a per-user daily limit; the owner can
  switch to a paid key ("Pro").
- **Health Connect** — steps, calories, sleep, and workout sync (Android).

## Getting started

### 1. Prerequisites

- Node.js 20+
- A Supabase project
- A Google Gemini API key (only needed for the AI chat)

### 2. Environment

Create `.env.local` in the project root (see [`.env.example`](.env.example)):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>

# Gratis AI Studio key (zonder billing) — gebruikt voor alle gebruikers
GEMINI_API_KEY=<your-gemini-key>

# Optioneel: betaalde key voor het Pro-spoor (alleen de eigenaar kan dit kiezen)
# GEMINI_API_KEY_PAID=<your-paid-gemini-key>

# Optioneel: model-overrides (default: gemini-3.1-flash-lite-preview)
# GEMINI_MODEL=gemini-3.1-flash-lite-preview
# GEMINI_MODEL_PAID=gemini-3.1-flash-lite-preview

# Optioneel: chatberichten per gebruiker per dag (eigenaar onbeperkt; default 15)
# CHAT_DAILY_LIMIT=15
```

> Production runs on Vercel: set the same variables in the Vercel dashboard
> (Project → Settings → Environment Variables) and redeploy.

### 3. Database

Apply the SQL in [`supabase/`](supabase):

- [`supabase/schema.sql`](supabase/schema.sql) — full reference schema
  (reconstructed from the app; verify column types against your project).
- [`supabase/migrations/`](supabase/migrations) — incremental changes.

Run them in the Supabase SQL editor.

### 4. Run

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Android (Capacitor)

The native shell loads the deployed site (`server.url` in
[`capacitor.config.ts`](capacitor.config.ts)), so a deploy updates the app
without a rebuild. To work on the native project:

```bash
npx cap sync android
npx cap open android
```

> The app currently points at the production URL and does **not** ship an
> offline service worker. (`next-pwa` was removed — it was unused and
> incompatible with Next 16. If you want true offline support, wire up
> [Serwist](https://serwist.pages.dev/), the maintained successor.)

## Architecture

```
app/
  page.tsx              Root: auth + data hooks → ViewSwitcher
  hooks/                useTitanAuth (identity), useTitanData (UI/view state),
                        useWorkoutData (log queries), useHealthData
  components/
    layout/             Header, bottom nav, ViewSwitcher (the view router)
    features/           workout · codex · profile · chat · settings
    views/dashboard/    UnifiedCalendar
    ui/                 Toast, ConfirmDialog, Skeleton, ...
  api/chat/route.ts     Gemini streaming endpoint (daily limit per user)
  api/war-room-plan/    Gemini JSON endpoint: AI-generated War Room program
  actions.ts            Server actions (DB utilities)
lib/
  supabase.ts           Browser Supabase client
  stats.ts              Canonical 1RM / volume / warm-up maths — import from here
  exercises.ts          Barbell detection (drives the plate calculator)
  date.ts               Timezone-safe local date helpers
  theme.ts              Shared Tailwind class tokens
```

`ViewSwitcher` is a `currentView` state machine; profile sub-views are
code-split with `next/dynamic`.

## Security notes

This is a friends-only app and the data layer reflects that:

- **Identity is client-derived.** `username` comes from the e-mail address in
  [`useTitanAuth.ts`](app/hooks/useTitanAuth.ts) and is used as the data key.
- **Row Level Security is permissive.** Policies are `USING (true)`, so per-user
  filtering happens client-side only. Any authenticated user could read/modify
  other rows with the anon key.
- **The AI runs on a free-tier key with a daily limit per user** (see
  [`api/chat/route.ts`](app/api/chat/route.ts)); the paid "Pro" tier is gated
  to the owner. Both checks trust the client-supplied username.

If you ever open this up, switch to `auth.uid()`-based RLS and derive the user
server-side from the Supabase session.
