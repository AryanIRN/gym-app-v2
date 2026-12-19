-- Tests voor cardio-soorten (20261218_cardio_types). Draait na rls_test.sql.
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

-- bestaande cardio is loopband geworden
SELECT pg_temp.ok((SELECT count(*) FROM cardio_logs WHERE soort <> 'loopband') = 0, 'oude cardio = loopband');

-- als Aryan: twee sessies op één dag, zonder naam mee te sturen
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SET ROLE authenticated;
INSERT INTO cardio_logs (datum, soort, duur_min, niveau) VALUES ('2026-12-18', 'stairmaster', 15, 8);
INSERT INTO cardio_logs (datum, soort, duur_min, snelheid, incline) VALUES ('2026-12-18', 'loopband', 20, 5.5, 12);
INSERT INTO cardio_logs (datum, soort, duur_min, afstand_km) VALUES ('2026-12-18', 'roeien', 10, 2.1);
SELECT pg_temp.ok((SELECT count(*) FROM cardio_logs WHERE datum = '2026-12-18') = 3, 'meerdere sessies per dag');
SELECT pg_temp.ok((SELECT bool_and(username = 'Aryan') FROM cardio_logs WHERE datum = '2026-12-18'), 'naam door de database ingevuld');
SELECT pg_temp.fails($$INSERT INTO cardio_logs (datum, soort) VALUES ('2026-12-18', 'trampoline')$$, 'onbekende soort');
SELECT pg_temp.fails($$INSERT INTO cardio_logs (datum, soort, duur_min) VALUES ('2026-12-18', 'fiets', 5000)$$, 'onzin-duur');
SELECT pg_temp.fails($$INSERT INTO cardio_logs (username, datum, soort) VALUES ('Noa', '2026-12-18', 'fiets')$$, 'Aryan schrijft als Noa');
RESET ROLE;

-- als Noa: ziet Aryans cardio niet
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
SET ROLE authenticated;
SELECT pg_temp.ok((SELECT count(*) FROM cardio_logs WHERE username = 'Aryan') = 0, 'Noa ziet Aryans cardio niet');
DELETE FROM cardio_logs WHERE datum = '2026-12-18';
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) FROM cardio_logs WHERE username = 'Aryan' AND datum = '2026-12-18') = 3, 'Aryans cardio onaangetast');
