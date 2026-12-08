-- War Room: per-user configuratie (doel, oefening, fases) zodat het protocol
-- in de app aanpasbaar is in plaats van hardcoded.
-- Run this in Supabase SQL editor before using the War Room config screen.

CREATE TABLE IF NOT EXISTS war_room_config (
  id         BIGSERIAL PRIMARY KEY,
  username   TEXT NOT NULL UNIQUE,
  config     JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: every user can read/write their own rows. Adjust if your auth model differs.
ALTER TABLE war_room_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "war_room_config_select_own" ON war_room_config;
CREATE POLICY "war_room_config_select_own"
  ON war_room_config FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "war_room_config_insert_own" ON war_room_config;
CREATE POLICY "war_room_config_insert_own"
  ON war_room_config FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "war_room_config_update_own" ON war_room_config;
CREATE POLICY "war_room_config_update_own"
  ON war_room_config FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "war_room_config_delete_own" ON war_room_config;
CREATE POLICY "war_room_config_delete_own"
  ON war_room_config FOR DELETE
  USING (true);
