-- Tests voor het doel per oefening in een schema. Draait na rls_test.sql.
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

SELECT pg_temp.ok((SELECT count(*) > 0 AND bool_and(doel IS NULL) FROM template_oefeningen), 'bestaande schema''s krijgen geen doel');

-- als Aryan: doel bij je eigen schema, niet bij dat van een ander
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SET ROLE authenticated;
UPDATE template_oefeningen SET doel = '4 × 6-8';
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) > 0 AND bool_and(t.username = 'Aryan') FROM template_oefeningen o JOIN templates t ON t.id = o.template_id WHERE o.doel IS NOT NULL), 'alleen eigen schema''s');
SELECT pg_temp.ok((SELECT count(*) > 0 FROM template_oefeningen WHERE doel IS NULL), 'schema van een ander blijft zoals het was');
SELECT pg_temp.fails('UPDATE template_oefeningen SET doel = repeat(''x'', 41)', 'te lang doel');
UPDATE template_oefeningen SET doel = NULL;
