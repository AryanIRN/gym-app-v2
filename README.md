# TITAN CORE

A workout & recovery tracker built as a Next.js PWA, also packaged as an Android
app via Capacitor. Log sessions, build templates, track PRs, follow guided
workouts, and chat with an AI personal trainer ("Titan").

> Private app — built for me and a few friends. Data access is enforced in the
> database with per-user Row Level Security (see [Security notes](#security-notes)).

## Stack

| Layer        | Tech                                                            |
| ------------ | -------------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, React 19)                              |
| Styling      | Tailwind CSS v4, theme tokens in [`lib/theme.ts`](lib/theme.ts)|
| Backend      | Supabase (Postgres + Auth)                                     |
| AI           | Google Gemini via `@google/genai`                             |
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

# Optioneel: eigen rijtje modellen voor de coach, van slim naar snel, met komma's.
# Is het eerste vol of te traag, dan neemt het volgende het over. Zonder deze
# regels geldt het rijtje in lib/coach/engine.ts.
# COACH_MODELS=gemini-3.8-flash,gemini-3-flash-preview
# COACH_MODELS_PAID=gemini-helium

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

Data is protected in the database, not in the app. Migration
[`20261208_security_rls.sql`](supabase/migrations/20261208_security_rls.sql)
sets this up:

- **Identity comes from the login.** Every account gets a row in `profiles`
  (`user_id` → unique `username`), filled by a trigger on `auth.users`. The
  app and the API routes read your name from there; nobody can pick a name.
  Reserved names (`Aryan`, `Noa`) only go to their own e-mail addresses.
- **Per-user RLS on every table.** You read and write your own rows. Logs and
  bios of friends (accepted, non-private) are readable; nothing else is. The
  `anon` role has no access at all. Friend requests can only be accepted by the
  receiver, and only the `status` column can change.
- **User search runs through RPCs** (`titan_search_users`, `titan_lookup_user`)
  that return names only.
- **API routes verify the Bearer token** with Supabase
  ([`lib/server-auth.ts`](lib/server-auth.ts)) and ignore any username in the
  body. AI usage has a daily quota per account, counted in the database
  (`titan_chat_quota`); the paid tier is for the owner (`TITAN_OWNER_USERNAME`).
- **Headers:** a strict Content-Security-Policy (only this site + Supabase),
  HSTS, `X-Frame-Options: DENY`, no-store on `/api`
  ([`next.config.ts`](next.config.ts)).
- **On the device:** logout clears the offline cache and outbox; queued writes
  are replayed with the current login, tokens are never stored in IndexedDB.
  Android backups are disabled and cleartext traffic is off.

### Rolling out the migration

1. Deploy the app first (it sends the user's login with every request and
   still works on the old database).
2. Run `supabase/migrations/20261208_security_rls.sql` in the Supabase SQL
   Editor. It is idempotent.
3. Emergency button: `20261208_security_rls_rollback.sql` restores the old,
   open policies.

Tests: `supabase/tests/run_rls_tests.sh` runs the migration and ~60
access checks against a local Postgres 16.
