-- RLS-tests. Elke controle die faalt stopt het script met een duidelijke melding.
-- Gebruikers (zie seed.sql): Aryan (a) – vriend van Noa (b) en Jan (c, privé);
-- Piet (d) heeft een openstaand verzoek naar Aryan; jan@example.org (e) botst met Jan.

CREATE OR REPLACE FUNCTION pg_temp.ok(cond BOOLEAN, msg TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF cond IS NOT TRUE THEN RAISE EXCEPTION 'MISLUKT: %', msg; END IF;
END $$;

-- Verwacht dat een statement geweigerd wordt (rechten of RLS-check).
CREATE OR REPLACE FUNCTION pg_temp.denied(stmt TEXT, msg TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RAISE EXCEPTION 'MISLUKT (had geweigerd moeten worden): %', msg;
EXCEPTION
  WHEN insufficient_privilege THEN NULL;           -- 42501: geen recht / RLS-check
  WHEN check_violation THEN NULL;
END $$;

-- Aantal rijen dat een UPDATE/DELETE raakt.
CREATE OR REPLACE FUNCTION pg_temp.affected(stmt TEXT) RETURNS INT LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
  EXECUTE stmt; GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;


-- ── profielen na de migratie ────────────────────────────────────────────────
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-00000000000a') = 'Aryan', 'Aryan houdt zijn naam');
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-00000000000b') = 'Noa', 'Noa houdt haar naam');
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-00000000000c') = 'Jan', 'eerste Jan houdt de naam');
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-00000000000e') = 'Jan2', 'tweede jan@ krijgt Jan2');

-- Nieuwe aanmeldingen die zich als Aryan/Noa proberen voor te doen
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000000f1', 'aryan@evil.test'),
  ('00000000-0000-0000-0000-0000000000f2', 'Noa@evil.test'),
  ('00000000-0000-0000-0000-0000000000f3', 'kees+gym@example.com');
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-0000000000f1') = 'Aryan2', 'aryan@evil wordt NIET Aryan');
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-0000000000f2') = 'Noa2', 'noa@evil wordt NIET Noa');
SELECT pg_temp.ok((SELECT username FROM profiles WHERE user_id = '00000000-0000-0000-0000-0000000000f3') = 'Keesgym', 'rare tekens worden weggefilterd');

-- ── zonder account (anon key) ───────────────────────────────────────────────
SET ROLE anon;
SELECT pg_temp.denied('SELECT count(*) FROM logs', 'anon leest logs');
SELECT pg_temp.denied('SELECT count(*) FROM user_bio', 'anon leest user_bio');
SELECT pg_temp.denied('SELECT count(*) FROM chat_messages', 'anon leest chats');
SELECT pg_temp.denied($$INSERT INTO logs (username, oefening_naam, datum) VALUES ('Aryan','x','2026-12-02')$$, 'anon schrijft logs');
SELECT pg_temp.denied('DELETE FROM logs', 'anon wist logs');
SELECT pg_temp.denied($$SELECT * FROM titan_search_users('a')$$, 'anon zoekt gebruikers');
SELECT pg_temp.denied('SELECT titan_chat_quota(10)', 'anon gebruikt chat-quota');
RESET ROLE;

-- ── als Aryan ───────────────────────────────────────────────────────────────
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SET ROLE authenticated;

SELECT pg_temp.ok(titan_me() = 'Aryan', 'titan_me() = Aryan');
SELECT pg_temp.ok((SELECT count(*) FROM profiles) = 1, 'alleen eigen profiel zichtbaar');

-- logs: eigen + Noa (vriend, openbaar); niet Jan (privé), niet Piet (geen vriend)
SELECT pg_temp.ok((SELECT array_agg(DISTINCT username ORDER BY username) FROM logs) = ARRAY['Aryan','Noa'], 'logs: Aryan + Noa zichtbaar');
SELECT pg_temp.ok((SELECT pg_temp.affected($$INSERT INTO logs (username, oefening_naam, datum) VALUES ('Aryan','Squat','2026-12-02')$$)) = 1, 'eigen log toevoegen');
SELECT pg_temp.denied($$INSERT INTO logs (username, oefening_naam, datum) VALUES ('Noa','Squat','2026-12-02')$$, 'log namens Noa toevoegen');
SELECT pg_temp.ok(pg_temp.affected($$UPDATE logs SET notitie = 'hack' WHERE username = 'Noa'$$) = 0, 'log van Noa aanpassen raakt niets');
SELECT pg_temp.ok(pg_temp.affected($$DELETE FROM logs WHERE username <> 'Aryan'$$) = 0, 'logs van anderen wissen raakt niets');
SELECT pg_temp.denied($$UPDATE logs SET username = 'Noa' WHERE username = 'Aryan'$$, 'eigen log aan Noa geven');

-- user_bio: eigen + vrienden (ook Jan, om te zien dat hij privé staat); Piet niet
SELECT pg_temp.ok((SELECT array_agg(username ORDER BY username) FROM user_bio) = ARRAY['Aryan','Jan','Noa'], 'user_bio: eigen + vrienden');
SELECT pg_temp.ok(pg_temp.affected($$UPDATE user_bio SET is_private = false WHERE username = 'Jan'$$) = 0, 'privacy van Jan aanpassen raakt niets');
SELECT pg_temp.denied($$INSERT INTO user_bio (username, weekly_goal) VALUES ('Nieuw', 3)$$, 'bio voor een ander aanmaken');

-- alleen eigen: chats, gewicht, schema's
SELECT pg_temp.ok((SELECT count(*) FROM chat_messages WHERE username <> 'Aryan') = 0, 'chats van anderen onzichtbaar');
SELECT pg_temp.ok((SELECT count(*) FROM bodyweight_logs) = 1, 'alleen eigen lichaamsgewicht');
SELECT pg_temp.ok((SELECT array_agg(naam) FROM templates) = ARRAY['Push A'], 'alleen eigen schema');
SELECT pg_temp.ok((SELECT count(*) FROM template_oefeningen) = 1, 'alleen oefeningen van eigen schema');
DO $$
DECLARE legs BIGINT;
BEGIN
  RESET ROLE;
  SELECT id INTO legs FROM templates WHERE naam = 'Legs';
  SET ROLE authenticated;
  PERFORM pg_temp.denied(format('INSERT INTO template_oefeningen (template_id, oefening_naam) VALUES (%s, %L)', legs, 'Hack'), 'oefening in schema van Noa zetten');
END $$;

-- oefeningen: ingebouwd + eigen
SELECT pg_temp.ok((SELECT array_agg(naam ORDER BY naam) FROM oefeningen) = ARRAY['Bench Press','Cable Fly','Squat'], 'oefeningen: ingebouwd + eigen');
SELECT pg_temp.ok(pg_temp.affected($$UPDATE oefeningen SET naam = 'X' WHERE username IS NULL$$) = 0, 'ingebouwde oefening aanpassen raakt niets');

-- vrienden
SELECT pg_temp.ok((SELECT count(*) FROM friends) = 3, 'drie relaties met Aryan');
SELECT pg_temp.denied($$INSERT INTO friends (username, friend_username, status) VALUES ('Aryan','Kees','accepted')$$, 'jezelf meteen als vriend accepteren');
SELECT pg_temp.denied($$INSERT INTO friends (username, friend_username, status) VALUES ('Noa','Piet','pending')$$, 'verzoek namens Noa');
SELECT pg_temp.denied($$UPDATE friends SET username = 'Kees' WHERE username = 'Piet'$$, 'namen in een relatie veranderen');
SELECT pg_temp.ok(pg_temp.affected($$UPDATE friends SET status = 'accepted' WHERE username = 'Piet' AND friend_username = 'Aryan'$$) = 1, 'verzoek van Piet accepteren');

-- high-fives
SELECT pg_temp.ok(pg_temp.affected($$INSERT INTO high_fives (from_user, to_user, event_key) VALUES ('Aryan','Noa','Noa:2026-12-01')$$) = 1, 'high-five aan vriend');
SELECT pg_temp.denied($$INSERT INTO high_fives (from_user, to_user, event_key) VALUES ('Aryan','Jan','Jan:2026-12-01')$$, 'high-five aan privé-vriend');
SELECT pg_temp.denied($$INSERT INTO high_fives (from_user, to_user, event_key) VALUES ('Noa','Aryan','x')$$, 'high-five namens Noa');

-- zoeken
SELECT pg_temp.ok((SELECT array_agg(username) FROM titan_search_users('pie')) = ARRAY['Piet'], 'zoeken op naam');
SELECT pg_temp.ok((SELECT username FROM titan_lookup_user('pppppp')) = 'Piet', 'zoeken op vriendcode');
SELECT pg_temp.ok(NOT EXISTS (SELECT 1 FROM titan_search_users('ary') WHERE username = 'Aryan'), 'jezelf niet in zoekresultaten');
SELECT pg_temp.ok((SELECT count(*) FROM titan_search_users('%')) = 0, 'joker-tekens doen niets');

-- chat-limiet
SELECT pg_temp.ok(titan_chat_quota(2), 'chat 1 van 2');
SELECT pg_temp.ok(titan_chat_quota(2), 'chat 2 van 2');
SELECT pg_temp.ok(NOT titan_chat_quota(2), 'chat 3 van 2 geweigerd');
SELECT pg_temp.denied('SELECT * FROM chat_usage', 'chat-teller direct lezen');
SELECT pg_temp.denied('DELETE FROM chat_usage', 'chat-teller wissen');
RESET ROLE;

-- ── als Piet (nu vriend van Aryan) ──────────────────────────────────────────
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
SET ROLE authenticated;
SELECT pg_temp.ok((SELECT array_agg(DISTINCT username ORDER BY username) FROM logs) = ARRAY['Aryan','Piet'], 'Piet ziet na acceptatie Aryan');
SELECT pg_temp.ok((SELECT count(*) FROM chat_messages) = 0, 'Piet ziet geen chats van Aryan');
RESET ROLE;

-- ── als Jan (privé): ziet zijn vrienden wel, wordt zelf niet gezien ────────
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
SET ROLE authenticated;
SELECT pg_temp.ok(titan_me() = 'Jan', 'titan_me() = Jan');
SELECT pg_temp.ok((SELECT array_agg(DISTINCT username ORDER BY username) FROM logs) = ARRAY['Aryan','Jan'], 'Jan ziet zichzelf + Aryan');
RESET ROLE;

-- ── als de nep-Aryan ────────────────────────────────────────────────────────
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
SET ROLE authenticated;
SELECT pg_temp.ok(titan_me() = 'Aryan2', 'nep-Aryan heet Aryan2');
SELECT pg_temp.ok((SELECT count(*) FROM logs) = 0, 'nep-Aryan ziet geen logs');
SELECT pg_temp.ok((SELECT count(*) FROM user_bio) = 0, 'nep-Aryan ziet geen bio');
SELECT pg_temp.denied($$INSERT INTO logs (username, oefening_naam, datum) VALUES ('Aryan','x','2026-12-02')$$, 'nep-Aryan schrijft als Aryan');
RESET ROLE;

-- ── ingelogd maar zonder profiel (bv. account van vóór de trigger) ─────────
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ff', false);
SET ROLE authenticated;
SELECT pg_temp.ok(titan_me() IS NULL, 'zonder profiel geen naam');
SELECT pg_temp.ok((SELECT count(*) FROM logs) = 0, 'zonder profiel geen logs');
SELECT pg_temp.ok(NOT titan_chat_quota(10), 'zonder profiel geen chat');
RESET ROLE;
