-- FIX: de friends-tabel miste een UPDATE-policy, waardoor het accepteren van
-- een verzoek (status pending → accepted) stil werd geblokkeerd door RLS
-- (0 rijen gewijzigd, geen fout). Hierdoor bleef een verzoek hangen en werd
-- je geen vrienden. Run dit in de Supabase SQL editor.

DROP POLICY IF EXISTS "friends_update" ON friends;
CREATE POLICY "friends_update" ON friends FOR UPDATE USING (true) WITH CHECK (true);
