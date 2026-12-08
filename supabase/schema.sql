-- ============================================================================
-- TITAN CORE — reference schema
-- ============================================================================
-- Reconstructed from the application's queries (every `supabase.from(...)`
-- call). It documents the tables and columns the app reads/writes so the
-- database can be rebuilt or onboarded by a new dev.
--
-- ⚠️  Column TYPES are inferred and may not match production exactly (e.g. a
--     primary key may be uuid instead of bigint). Verify against your live
--     Supabase project before treating this as authoritative.
--
-- ⚠️  RLS: this app filters by `username` CLIENT-SIDE and ships permissive
--     policies. The blocks below mirror that (intentionally open) model — see
--     the security note in README.md. Tighten to `auth.uid()` before any
--     public/multi-tenant use.
-- ============================================================================

-- Exercise catalogue. Seeded globally; user-created exercises carry a username.
CREATE TABLE IF NOT EXISTS oefeningen (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  naam      TEXT NOT NULL,
  categorie TEXT,
  username  TEXT            -- null = global/built-in exercise
);

-- Logged sets. `sets_data` is the per-set array (see app/types/index.ts:SetData):
--   [{ gewicht, reps, type?, status?, ... }]
-- Intensity is encoded as a [EASY]/[SOLID]/[FAIL]/[FAILED] prefix in `notitie`.
CREATE TABLE IF NOT EXISTS logs (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      TEXT NOT NULL,
  oefening_naam TEXT NOT NULL,
  categorie     TEXT,
  notitie       TEXT,
  sets_data     JSONB NOT NULL DEFAULT '[]'::jsonb,
  datum         DATE NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS logs_user_date_idx     ON logs (username, datum DESC);
CREATE INDEX IF NOT EXISTS logs_user_exercise_idx ON logs (username, oefening_naam);

-- Workout templates (reusable session blueprints).
CREATE TABLE IF NOT EXISTS templates (
  id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  naam     TEXT NOT NULL,
  username TEXT NOT NULL
);

-- Exercises that belong to a template, in order.
CREATE TABLE IF NOT EXISTS template_oefeningen (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id   BIGINT NOT NULL REFERENCES templates (id) ON DELETE CASCADE,
  oefening_naam TEXT NOT NULL,
  categorie     TEXT,
  volgorde      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS template_oefeningen_template_idx ON template_oefeningen (template_id);

-- Per-user settings / bio. One row per user.
CREATE TABLE IF NOT EXISTS user_bio (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username       TEXT NOT NULL UNIQUE,
  weekly_goal    INTEGER DEFAULT 4,
  current_weight NUMERIC
);

-- Weekly blueprint: which template runs on which weekday (0-6).
CREATE TABLE IF NOT EXISTS recurring_schedule (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username    TEXT NOT NULL,
  day_of_week INTEGER NOT NULL,        -- 0 = Sunday ... 6 = Saturday
  template_id BIGINT REFERENCES templates (id) ON DELETE CASCADE
);

-- One-off scheduled / completed sessions for a specific date.
CREATE TABLE IF NOT EXISTS workout_schedule (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username       TEXT NOT NULL,
  template_id    BIGINT REFERENCES templates (id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  is_completed   BOOLEAN NOT NULL DEFAULT false
);

-- AI chat history. role is 'user' | 'titan'.
CREATE TABLE IF NOT EXISTS chat_messages (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username   TEXT NOT NULL,
  role       TEXT NOT NULL,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_user_idx ON chat_messages (username, created_at);

-- workout_sessions (gym-time timer) is defined in
-- supabase/migrations/20260507_workout_sessions.sql — not duplicated here.

-- cardio_logs (per-day cardio: ja/nee + incline/snelheid/duur) is defined in
-- supabase/migrations/20260612_cardio_logs.sql — not duplicated here.

-- war_room_config (per-user War Room protocol: doel/oefening/fases als JSONB)
-- is defined in supabase/migrations/20260612_war_room_config.sql.

-- friends + user_bio.friend_code/is_private (vriendenlijst + privacy) zijn
-- gedefinieerd in supabase/migrations/20260614_friends.sql (+ _friend_requests,
-- _friends_update_policy).

-- bodyweight_logs (lichaamsgewicht per dag voor de grafiek) is gedefinieerd in
-- supabase/migrations/20260615_bodyweight.sql.

-- ----------------------------------------------------------------------------
-- RPC referenced by the app but not yet used in the current UI:
--   check_chat_access(input_password text) RETURNS boolean
--     -- see app/actions.ts history; gated AI access by password.
-- ----------------------------------------------------------------------------
