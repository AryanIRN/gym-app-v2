-- Vriendverzoeken: status op de friends-tabel (pending → accepted).
-- Run dit ná 20260614_friends.sql in de Supabase SQL editor.
-- Default 'accepted' zodat eventuele bestaande (eenrichtings) rijen blijven
-- werken; nieuwe verzoeken worden expliciet als 'pending' weggeschreven.

ALTER TABLE friends ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'accepted';
CREATE INDEX IF NOT EXISTS friends_addressee_idx ON friends (friend_username);
