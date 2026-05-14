ALTER TABLE oefeningen ADD COLUMN IF NOT EXISTS username TEXT;
CREATE INDEX IF NOT EXISTS idx_oefeningen_username ON oefeningen (username);
