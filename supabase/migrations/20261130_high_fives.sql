-- ============================================================================
-- High-fives op trainingen en PR's in de vriendenfeed.
--
-- event_key identificeert één feed-kaart: "<username>:<datum>", bv. "Noor:2026-11-30".
-- Iedereen kan één high-five per kaart geven (unique from_user + event_key).
--
-- ⚠️  Net als de andere tabellen van deze app staan de policies open: de app
--     filtert op gebruikersnaam aan de client-kant. Zie README / schema.sql.
-- ============================================================================

CREATE TABLE IF NOT EXISTS high_fives (
  id         BIGSERIAL PRIMARY KEY,
  from_user  TEXT NOT NULL,
  to_user    TEXT NOT NULL,
  event_key  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (from_user, event_key)
);

CREATE INDEX IF NOT EXISTS high_fives_event_idx ON high_fives (event_key);
CREATE INDEX IF NOT EXISTS high_fives_to_user_idx ON high_fives (to_user, created_at DESC);

ALTER TABLE high_fives ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "high_fives_select" ON high_fives;
CREATE POLICY "high_fives_select" ON high_fives FOR SELECT USING (true);
DROP POLICY IF EXISTS "high_fives_insert" ON high_fives;
CREATE POLICY "high_fives_insert" ON high_fives FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "high_fives_delete" ON high_fives;
CREATE POLICY "high_fives_delete" ON high_fives FOR DELETE USING (true);
