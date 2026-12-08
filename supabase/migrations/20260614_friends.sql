-- Vrienden + privacy. Run dit in de Supabase SQL editor.
-- friend_code: unieke deelbare code per gebruiker. is_private: profiel verbergen.

ALTER TABLE user_bio ADD COLUMN IF NOT EXISTS friend_code TEXT;
ALTER TABLE user_bio ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS user_bio_friend_code_idx
  ON user_bio (friend_code) WHERE friend_code IS NOT NULL;

-- Wie iemand heeft toegevoegd (directioneel: één rij per toevoeging).
CREATE TABLE IF NOT EXISTS friends (
  id              BIGSERIAL PRIMARY KEY,
  username        TEXT NOT NULL,
  friend_username TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (username, friend_username)
);
CREATE INDEX IF NOT EXISTS friends_username_idx ON friends (username);

-- RLS: zelfde (permissieve) model als de rest van de app.
ALTER TABLE friends ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "friends_select" ON friends;
CREATE POLICY "friends_select" ON friends FOR SELECT USING (true);
DROP POLICY IF EXISTS "friends_insert" ON friends;
CREATE POLICY "friends_insert" ON friends FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "friends_update" ON friends;
CREATE POLICY "friends_update" ON friends FOR UPDATE USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "friends_delete" ON friends;
CREATE POLICY "friends_delete" ON friends FOR DELETE USING (true);
