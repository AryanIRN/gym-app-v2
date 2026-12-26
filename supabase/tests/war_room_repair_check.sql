DO $$
DECLARE r RECORD; n INT := 0; kort TEXT;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('2026-12-10','Aryan','Bench Press (Barbell)','20x20 65x8 100x3 130x1 145x1 132.5x5 132.5x5 132.5x5'),
    ('2026-05-08','Aryan','Bench Press (Barbell)','20x20 70x8 110x3 135x1 155x1 140x3 140x3 140x3'),
    ('2026-12-11','Aryan','Bench Press (Barbell)','20x20 65x8 100x3 130x1 145x1 132.5x5'),
    ('2026-12-12','Aryan','Bench Press (Barbell)','20x20 65x8 100x3 130x1 145x1 90x1'),
    ('2026-12-13','Aryan','Bench Press (Barbell)','20x20 60x10 100x1'),
    ('2026-12-14','Aryan','Bench Press (Barbell)','20x20 80x8 125x3 160x1 160x1 180x1'),
    ('2026-12-10','Aryan','Lateral Raise','3x12'),
    ('2026-12-10','Noa','Squat','20x1 3x8'),
    ('2026-12-28','Aryan','Bench Press (Barbell)','145x1 3x1'),
    ('2026-12-15','Aryan','Lateral Raise','5x1')) v(d, u, o, wil)
  LOOP
    SELECT string_agg((s->>'gewicht') || 'x' || (s->>'reps'), ' ' ORDER BY nr) INTO kort
      FROM logs l, jsonb_array_elements(l.sets_data::jsonb) WITH ORDINALITY e(s, nr)
     WHERE l.datum::text = r.d AND l.username = r.u AND l.oefening_naam = r.o;
    IF kort IS DISTINCT FROM r.wil THEN RAISE EXCEPTION 'MISLUKT % %: kreeg [%], wilde [%]', r.d, r.o, kort, r.wil; END IF;
    n := n + 1;
  END LOOP;
  IF (SELECT count(*) FROM backup.war_room_logs_20261226) <> 6 THEN RAISE EXCEPTION 'MISLUKT: back-up niet compleet'; END IF;
END $$;
