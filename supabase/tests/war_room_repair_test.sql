-- Voorbeelden van kapotte War Room-logs, en wat ervan moet worden.
INSERT INTO logs (username, oefening_naam, categorie, datum, created_at, notitie, sets_data) VALUES
 -- A: sinds 30 nov: overal 1 rep, 1 volumeset, extra oefening als 3 kg
 ('Aryan','Bench Press (Barbell)','Borst','2026-12-10','2026-12-10 18:00+00','[WORK] Fase X','[{"reps":1,"gewicht":20,"type":"warmup","status":"solid"},{"reps":1,"gewicht":65,"type":"warmup","status":"solid"},{"reps":1,"gewicht":100,"type":"warmup","status":"solid"},{"reps":1,"gewicht":130,"type":"warmup","status":"solid"},{"reps":1,"gewicht":145,"type":"work","status":"solid"},{"reps":1,"gewicht":132.5,"type":"work","status":"easy"},{"reps":8,"gewicht":3,"type":"work","status":"solid"}]'),
 -- B: van voor 30 nov: reps goed, extra oefening als 3 kg, oorspronkelijk plan
 ('Aryan','Bench Press (Barbell)','Borst','2026-05-08','2026-05-08 18:00+00','[SUCCESS] Fase 2: Kracht-Transitie. PR Status: SOLID','[{"reps":20,"gewicht":20,"type":"warmup","status":"solid"},{"reps":8,"gewicht":70,"type":"warmup","status":"solid"},{"reps":3,"gewicht":110,"type":"warmup","status":"solid"},{"reps":1,"gewicht":135,"type":"warmup","status":"solid"},{"reps":1,"gewicht":155,"type":"pr","status":"solid"},{"reps":3,"gewicht":140,"type":"work","status":"solid"},{"reps":6,"gewicht":3,"type":"work","status":"solid"}]'),
 -- C: volume mislukt: niet uitbreiden
 ('Aryan','Bench Press (Barbell)','Borst','2026-12-11','2026-12-11 18:00+00','[WORK] Fase X','[{"reps":1,"gewicht":20,"type":"warmup"},{"reps":1,"gewicht":65,"type":"warmup"},{"reps":1,"gewicht":100,"type":"warmup"},{"reps":1,"gewicht":130,"type":"warmup"},{"reps":1,"gewicht":145,"type":"work"},{"reps":1,"gewicht":132.5,"type":"work","status":"failed"}]'),
 -- D: onbekende fase: opwarmen wel, volume niet
 ('Aryan','Bench Press (Barbell)','Borst','2026-12-12','2026-12-12 18:00+00','[WORK] Weg','[{"reps":1,"gewicht":20,"type":"warmup"},{"reps":1,"gewicht":65,"type":"warmup"},{"reps":1,"gewicht":100,"type":"warmup"},{"reps":1,"gewicht":130,"type":"warmup"},{"reps":1,"gewicht":145,"type":"work"},{"reps":1,"gewicht":90,"type":"work"}]'),
 -- E: deload, F: boss
 ('Aryan','Bench Press (Barbell)','Borst','2026-12-13','2026-12-13 18:00+00','[WORK] Rust','[{"reps":1,"gewicht":20,"type":"warmup"},{"reps":1,"gewicht":60,"type":"warmup"},{"reps":1,"gewicht":100,"type":"work"},{"reps":15,"gewicht":3,"type":"work"}]'),
 ('Aryan','Bench Press (Barbell)','Borst','2026-12-14','2026-12-14 18:00+00','[FAILED] Boss. PR Status: FAILED','[{"reps":1,"gewicht":20,"type":"warmup"},{"reps":1,"gewicht":80,"type":"warmup"},{"reps":1,"gewicht":125,"type":"warmup"},{"reps":1,"gewicht":160,"type":"warmup"},{"reps":1,"gewicht":160,"type":"warmup"},{"reps":1,"gewicht":180,"type":"pr","status":"failed"}]'),
 -- G..J: afblijven (gewone log, andere gebruiker, nieuwe app, mislukte gewone log)
 ('Aryan','Lateral Raise','Schouders','2026-12-10','2026-12-10 18:00+00','[SOLID] licht','[{"reps":12,"gewicht":3,"type":"work"}]'),
 ('Noa','Squat','Benen','2026-12-10','2026-12-10 18:00+00','[WORK] Fase X','[{"reps":1,"gewicht":20,"type":"warmup"},{"reps":8,"gewicht":3,"type":"work"}]'),
 ('Aryan','Bench Press (Barbell)','Borst','2026-12-28','2026-12-28 18:00+00','[WORK] Fase X','[{"reps":1,"gewicht":145,"type":"work"},{"reps":1,"gewicht":3,"type":"work"}]'),
 ('Aryan','Lateral Raise','Schouders','2026-12-15','2026-12-15 18:00+00','[FAILED] zwaar','[{"reps":1,"gewicht":5,"type":"work"}]');
INSERT INTO war_room_config (username, config) VALUES ('Aryan', '{"exercise":"Bench Press (Barbell)","phases":[{"name":"Fase X","workWeight":132.5,"workSets":3,"workReps":"5-8"},{"name":"Rust","workWeight":80,"workSets":2,"workReps":"5"}]}')
  ON CONFLICT (username) DO UPDATE SET config = EXCLUDED.config;
