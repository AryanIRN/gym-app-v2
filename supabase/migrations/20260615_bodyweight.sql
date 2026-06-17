-- Lichaamsgewicht-log (één invoer per dag) voor de gewicht-grafiek.
-- Run dit in de Supabase SQL editor.

CREATE TABLE IF NOT EXISTS bodyweight_logs (
  id         BIGSERIAL PRIMARY KEY,
  username   TEXT NOT NULL,
  datum      DATE NOT NULL,
  gewicht    NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (username, datum)
);
CREATE INDEX IF NOT EXISTS bodyweight_user_date_idx ON bodyweight_logs (username, datum);

ALTER TABLE bodyweight_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bodyweight_select" ON bodyweight_logs;
CREATE POLICY "bodyweight_select" ON bodyweight_logs FOR SELECT USING (true);
DROP POLICY IF EXISTS "bodyweight_insert" ON bodyweight_logs;
CREATE POLICY "bodyweight_insert" ON bodyweight_logs FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "bodyweight_update" ON bodyweight_logs;
CREATE POLICY "bodyweight_update" ON bodyweight_logs FOR UPDATE USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "bodyweight_delete" ON bodyweight_logs;
CREATE POLICY "bodyweight_delete" ON bodyweight_logs FOR DELETE USING (true);
