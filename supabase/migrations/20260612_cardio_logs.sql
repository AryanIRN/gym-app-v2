-- Cardio per dag: ja/nee (rij aanwezig = ja) + incline, snelheid en duur.
-- Run this in Supabase SQL editor before using the cardio card.

CREATE TABLE IF NOT EXISTS cardio_logs (
  id         BIGSERIAL PRIMARY KEY,
  username   TEXT NOT NULL,
  datum      DATE NOT NULL,
  incline    NUMERIC,   -- helling in %
  snelheid   NUMERIC,   -- snelheid in km/u
  duur_min   INTEGER,   -- duur in minuten
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (username, datum)
);

CREATE INDEX IF NOT EXISTS cardio_logs_user_date_idx
  ON cardio_logs (username, datum DESC);

-- RLS: every user can read/write their own rows. Adjust if your auth model differs.
ALTER TABLE cardio_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cardio_logs_select_own" ON cardio_logs;
CREATE POLICY "cardio_logs_select_own"
  ON cardio_logs FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "cardio_logs_insert_own" ON cardio_logs;
CREATE POLICY "cardio_logs_insert_own"
  ON cardio_logs FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "cardio_logs_update_own" ON cardio_logs;
CREATE POLICY "cardio_logs_update_own"
  ON cardio_logs FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "cardio_logs_delete_own" ON cardio_logs;
CREATE POLICY "cardio_logs_delete_own"
  ON cardio_logs FOR DELETE
  USING (true);
