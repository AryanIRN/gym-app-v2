-- Workout sessions: tracks the duration of each workout (manual start/stop timer).
-- Run this in Supabase SQL editor before using the SessionTimer feature.

CREATE TABLE IF NOT EXISTS workout_sessions (
  id           BIGSERIAL PRIMARY KEY,
  username     TEXT NOT NULL,
  datum        DATE NOT NULL,
  started_at   TIMESTAMPTZ NOT NULL,
  ended_at     TIMESTAMPTZ NOT NULL,
  duration_sec INTEGER GENERATED ALWAYS AS (EXTRACT(EPOCH FROM (ended_at - started_at))::int) STORED,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS workout_sessions_user_date_idx
  ON workout_sessions (username, datum DESC);

-- RLS: every user can read/write their own rows. Adjust if your auth model differs.
ALTER TABLE workout_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workout_sessions_select_own" ON workout_sessions;
CREATE POLICY "workout_sessions_select_own"
  ON workout_sessions FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "workout_sessions_insert_own" ON workout_sessions;
CREATE POLICY "workout_sessions_insert_own"
  ON workout_sessions FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "workout_sessions_delete_own" ON workout_sessions;
CREATE POLICY "workout_sessions_delete_own"
  ON workout_sessions FOR DELETE
  USING (true);
