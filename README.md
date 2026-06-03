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
- **Road to 180** — a structured bench-press progression protocol.
- **AI coach** — streaming chat with context from your real data (owner-only).
- **Health Connect** — steps, calories, sleep, and workout sync (Android).

## Getting started

### 1. Prerequisites

- Node.js 20+
- A Supabase project
- A Google Gemini API key (only needed for the AI chat)

### 2. Environment

Create `.env.local` in the project root:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
GEMINI_API_KEY=<your-gemini-key>
```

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
  api/chat/route.ts     Gemini streaming endpoint (owner-only)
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
- **The AI is gated to the owner** for cost control (`username === 'Aryan'` in
  [`api/chat/route.ts`](app/api/chat/route.ts)), but the check trusts the
  client-supplied username.

If you ever open this up, switch to `auth.uid()`-based RLS and derive the user
server-side from the Supabase session.
