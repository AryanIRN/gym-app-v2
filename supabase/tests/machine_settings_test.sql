-- Tests voor machine_settings (afstelling per machine). Draait na rls_test.sql.
CREATE OR REPLACE FUNCTION pg_temp.ok(cond BOOLEAN, msg TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF cond IS NOT TRUE THEN RAISE EXCEPTION 'MISLUKT: %', msg; END IF;
END $$;
CREATE OR REPLACE FUNCTION pg_temp.fails(stmt TEXT, msg TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RAISE EXCEPTION 'MISLUKT (had moeten falen): %', msg;
EXCEPTION
  WHEN raise_exception THEN RAISE;
  WHEN OTHERS THEN NULL;
END $$;

TRUNCATE public.machine_settings;

-- zonder account: niets
SET ROLE anon;
SELECT pg_temp.fails('SELECT count(*) FROM machine_settings', 'anon leest afstelling');
SELECT pg_temp.fails($$INSERT INTO machine_settings (username, oefening_naam) VALUES ('Aryan', 'x')$$, 'anon schrijft afstelling');
RESET ROLE;

-- als Aryan: eigen afstelling opslaan en bijwerken (upsert zoals de app)
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SET ROLE authenticated;
INSERT INTO machine_settings (username, oefening_naam, settings)
  VALUES ('Aryan', 'Leg Extension (Machine)', '[{"label":"Stoel","value":"4"},{"label":"Pad","value":"6"}]');
INSERT INTO machine_settings (username, oefening_naam, settings)
  VALUES ('Aryan', 'Leg Extension (Machine)', '[{"label":"Stoel","value":"5"}]')
  ON CONFLICT (username, oefening_naam) DO UPDATE SET settings = EXCLUDED.settings, updated_at = now();
SELECT pg_temp.ok((SELECT settings->0->>'value' FROM machine_settings WHERE oefening_naam = 'Leg Extension (Machine)') = '5', 'upsert werkt');
SELECT pg_temp.fails($$INSERT INTO machine_settings (username, oefening_naam) VALUES ('Noa', 'Leg Press (Machine)')$$, 'Aryan schrijft als Noa');
SELECT pg_temp.fails($$INSERT INTO machine_settings (username, oefening_naam, settings) VALUES ('Aryan', 'y', '{"a":1}')$$, 'geen lijst');
SELECT pg_temp.fails($$INSERT INTO machine_settings (username, oefening_naam, settings) VALUES ('Aryan', 'z', (SELECT jsonb_agg(jsonb_build_object('label', 'x', 'value', g)) FROM generate_series(1, 9) g))$$, 'te veel plekken');
INSERT INTO machine_settings (oefening_naam, settings) VALUES ('Hip Thrust (Machine)', '[{"label":"Pad","value":"2"}]');
RESET ROLE;
SELECT pg_temp.ok((SELECT username FROM machine_settings WHERE oefening_naam = 'Hip Thrust (Machine)') = 'Aryan', 'naam door de database ingevuld');

-- als Noa: ziet en wijzigt Aryans afstelling niet
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
SET ROLE authenticated;
SELECT pg_temp.ok((SELECT count(*) FROM machine_settings) = 0, 'Noa ziet Aryans afstelling niet');
UPDATE machine_settings SET settings = '[]';
DELETE FROM machine_settings;
INSERT INTO machine_settings (username, oefening_naam) VALUES ('Noa', 'Leg Extension (Machine)');
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) FROM machine_settings WHERE username = 'Aryan') = 2, 'Aryans afstelling onaangetast');
SELECT pg_temp.ok((SELECT count(*) FROM machine_settings WHERE username = 'Noa') = 1, 'Noa heeft een eigen afstelling voor dezelfde machine');
