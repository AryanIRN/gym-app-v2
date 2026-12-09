-- Tests voor client_errors (foutrapportage). Draait na rls_test.sql.
CREATE OR REPLACE FUNCTION pg_temp.ok(cond BOOLEAN, msg TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF cond IS NOT TRUE THEN RAISE EXCEPTION 'MISLUKT: %', msg; END IF;
END $$;
-- Verwacht dat een statement mislukt, om welke reden dan ook.
CREATE OR REPLACE FUNCTION pg_temp.fails(stmt TEXT, msg TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RAISE EXCEPTION 'MISLUKT (had moeten falen): %', msg;
EXCEPTION
  WHEN raise_exception THEN RAISE;   -- onze eigen MISLUKT doorgeven
  WHEN OTHERS THEN NULL;
END $$;

TRUNCATE public.client_errors;

-- zonder account: niets
SET ROLE anon;
SELECT pg_temp.fails($$INSERT INTO client_errors (message) VALUES ('x')$$, 'anon meldt een fout');
RESET ROLE;

-- als Aryan
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SET ROLE authenticated;
INSERT INTO client_errors (message, context, app_version) VALUES ('kapot', 'profile-weight', '2.16');
SELECT pg_temp.fails($$INSERT INTO client_errors (username, message) VALUES ('Noa', 'x')$$, 'Aryan meldt als Noa');
SELECT pg_temp.fails('SELECT count(*) FROM client_errors', 'Aryan leest meldingen');
SELECT pg_temp.fails('DELETE FROM client_errors', 'Aryan wist meldingen');
SELECT pg_temp.fails($$UPDATE client_errors SET message = 'x'$$, 'Aryan wijzigt meldingen');
SELECT pg_temp.fails($$INSERT INTO client_errors (message) VALUES (repeat('x', 600))$$, 'te lange melding');
RESET ROLE;

SELECT pg_temp.ok((SELECT username FROM client_errors WHERE message = 'kapot') = 'Aryan', 'naam door de database ingevuld');

-- zonder profiel: geen meldingen
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ff', false);
SET ROLE authenticated;
SELECT pg_temp.fails($$INSERT INTO client_errors (message) VALUES ('x')$$, 'zonder profiel melden');
RESET ROLE;

-- limiet: maximaal 30 per uur per gebruiker
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SET ROLE authenticated;
DO $$ BEGIN FOR i IN 1..40 LOOP INSERT INTO public.client_errors (message) VALUES ('lus ' || i); END LOOP; END $$;
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) FROM client_errors WHERE username = 'Aryan') = 30, 'maximaal 30 per uur');

-- opruimen: ouder dan 90 dagen verdwijnt bij de volgende melding
INSERT INTO client_errors (username, message, created_at) VALUES ('Noa', 'oud', now() - interval '91 days');
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
SET ROLE authenticated;
INSERT INTO client_errors (message) VALUES ('nieuw');
RESET ROLE;
SELECT pg_temp.ok(NOT EXISTS (SELECT 1 FROM client_errors WHERE message = 'oud'), 'oude meldingen opgeruimd');
