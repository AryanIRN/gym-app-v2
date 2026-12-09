-- ============================================================================
-- Oefeningen opschonen (9 december 2026)
--
-- Wat dit doet, in één transactie (gaat er iets mis, dan verandert er niks):
--   1. back-up van oefeningen, logs, template_oefeningen en war_room_config
--      in het schema "backup" (niet bereikbaar via de app/API)
--   2. alle logs, schema's en War Room-instellingen krijgen de nieuwe naam
--      en categorie; dubbele/foute namen worden samengevoegd
--   3. de oefeningenlijst wordt vervangen door de schone lijst
--      (137 oefeningen, 19 ongebruikte weg, 6 nieuw)
--   4. voortaan kan dezelfde naam (andere hoofdletters) niet nog eens
--   5. controle: zelfde aantal logs, geen oude namen meer -> anders alles terug
--
-- Draai in Supabase -> SQL Editor (lege query, alles in één keer).
-- Twee keer draaien kan niet: de back-uptabellen bestaan dan al en het
-- script stopt zonder iets te veranderen.
-- Terugdraaien: 20261209_exercise_cleanup_rollback.sql
-- ============================================================================

begin;

create schema if not exists backup;
create table backup.oefeningen_20261209          as table public.oefeningen;
create table backup.logs_20261209                as table public.logs;
create table backup.template_oefeningen_20261209 as table public.template_oefeningen;
create table backup.war_room_config_20261209     as table public.war_room_config;

-- oude naam -> nieuwe naam (null = weg, alleen voor nooit gelogde oefeningen)
create temp table naam_map (oud text primary key, nieuw text, categorie text) on commit drop;
insert into naam_map (oud, nieuw, categorie) values
  ('Ab Wheel Rollout', 'Ab Wheel Rollout', 'Buik'),
  ('Abdominal Crunch', 'Crunch (Machine)', 'Buik'),
  ('Bicycle Crunches', 'Bicycle Crunch', 'Buik'),
  ('Cable Crunch', 'Crunch (Cable)', 'Buik'),
  ('Decline Crunch', 'Crunch (Decline)', 'Buik'),
  ('Dragon Flags', null, null),
  ('Hanging Leg Raise', 'Hanging Leg Raise', 'Buik'),
  ('Pallof Press', 'Pallof Press (Cable)', 'Buik'),
  ('Plank', 'Plank', 'Buik'),
  ('Russian Twist', 'Russian Twist', 'Buik'),
  ('V-Ups', null, null),
  ('Woodchoppers (Cable)', 'Woodchopper (Cable)', 'Buik'),
  ('Arnold Press', 'Arnold Press (Dumbbell)', 'Schouders'),
  ('Behind the Neck Press', null, null),
  ('Egyptian Lateral Raise (Cable)', null, null),
  ('Front Raise (Cable)', 'Front Raise (Cable)', 'Schouders'),
  ('Front Raise (Dumbbell)', 'Front Raise (Dumbbell)', 'Schouders'),
  ('Plate Front Raise', 'Front Raise (Plate)', 'Schouders'),
  ('Lateral Raise (Cable)', 'Lateral Raise (Cable)', 'Schouders'),
  ('Lateral Raise (Dumbbell)', 'Lateral Raise (Dumbbell)', 'Schouders'),
  ('Military Press (Barbell)', 'Shoulder Press (Barbell)', 'Schouders'),
  ('Overhead Press (Dumbbell)', 'Shoulder Press (Dumbbell)', 'Schouders'),
  ('Shoulder Press (Dumbbell)', 'Shoulder Press (Dumbbell)', 'Schouders'),
  ('Shoulder Press (Machine)', 'Shoulder Press (Machine)', 'Schouders'),
  ('Smith Machine Shoulder Press', 'Shoulder Press (Smith)', 'Schouders'),
  ('Shrugs (Barbell)', 'Shrug (Barbell)', 'Schouders'),
  ('Shrugs (Dumbbell)', 'Shrug (Dumbbell)', 'Schouders'),
  ('Cable Shrugs', 'Shrug (Cable)', 'Schouders'),
  ('Upright Row', 'Upright Row (Barbell)', 'Schouders'),
  ('Rear Delt Fly (Dumbbell)', 'Rear Delt Fly (Dumbbell)', 'Schouders'),
  ('Rear Delt Fly (Machine)', 'Rear Delt Fly (Machine)', 'Schouders'),
  ('Reverse Pec Deck', 'Rear Delt Fly (Machine)', 'Schouders'),
  ('Rear Delt Fly Cable', 'Rear Delt Fly (Cable)', 'Schouders'),
  ('Cable Face Pulls', 'Face Pull (Cable)', 'Schouders'),
  ('Face Pulls', 'Face Pull (Cable)', 'Schouders'),
  ('Cable Face Pulls (zittend)', 'Face Pull (Cable, Seated)', 'Schouders'),
  ('Multi Flight', 'Multi Flight (Machine)', 'Schouders'),
  ('Ben', 'Bench Press (Barbell)', 'Borst'),
  ('Bench', 'Bench Press (Barbell)', 'Borst'),
  ('Bench press', 'Bench Press (Barbell)', 'Borst'),
  ('Bench Press', 'Bench Press (Barbell)', 'Borst'),
  ('Bench Press (Barbell)', 'Bench Press (Barbell)', 'Borst'),
  ('Bench Press (barbell, paused)', 'Bench Press (Barbell, Paused)', 'Borst'),
  ('Smith Machine Bench Press', 'Bench Press (Smith)', 'Borst'),
  ('Decline Bench Press (Barbell)', 'Decline Bench Press (Barbell)', 'Borst'),
  ('Incline Bench Press (Barbell)', 'Incline Bench Press (Barbell)', 'Borst'),
  ('Dumbbell Press (Flat)', 'Chest Press (Dumbbell)', 'Borst'),
  ('Incline Dumbbell Press', 'Incline Chest Press (Dumbbell)', 'Borst'),
  ('Incline chest press (smith machine)', 'Incline Chest Press (Smith)', 'Borst'),
  ('Chest Press Machine', 'Chest Press (Machine)', 'Borst'),
  ('Machine Chest Press (Incline)', 'Incline Chest Press (Machine)', 'Borst'),
  ('Incline chest press (machine)', 'Incline Chest Press (Machine)', 'Borst'),
  ('Dips (Chest Focused)', 'Dip (Chest)', 'Borst'),
  ('Weighted Dips(Chest)', 'Weighted Dip (Chest)', 'Borst'),
  ('High to Low Cable Fly', 'Fly (Cable, High to Low)', 'Borst'),
  ('High To Low Cable Fly (kleine)', null, null),
  ('Low to High Cable Fly', 'Fly (Cable, Low to High)', 'Borst'),
  ('Low to high cable fly', 'Fly (Cable, Low to High)', 'Borst'),
  ('Middle Cable Fly', 'Fly (Cable, Middle)', 'Borst'),
  ('Mid cable fly', 'Fly (Cable, Middle)', 'Borst'),
  ('Dumbbell Flyes', 'Fly (Dumbbell)', 'Borst'),
  ('Pec Deck Fly', 'Fly (Pec Deck)', 'Borst'),
  ('Hex Press (Dumbbell)', null, null),
  ('Svend Press', null, null),
  ('Landmine Press', 'Landmine Press', 'Borst'),
  ('Push-ups', 'Push-up', 'Borst'),
  ('Bent Over Row (Barbell)', 'Bent Over Row (Barbell)', 'Rug'),
  ('Bent Over Row (Dumbbell)', 'Bent Over Row (Dumbbell)', 'Rug'),
  ('Pendlay Row', null, null),
  ('Meadows Row', null, null),
  ('One Arm Dumbbell Row', 'Single Arm Row (Dumbbell)', 'Rug'),
  ('Single Arm Row', 'Single Arm Row (Cable)', 'Rug'),
  ('Chest Supported Row', 'Chest Supported Row', 'Rug'),
  ('Chin-ups', 'Chin-up', 'Rug'),
  ('Pull Up', 'Pull-up', 'Rug'),
  ('Pull-ups', 'Pull-up', 'Rug'),
  ('Weighted Pull-ups', 'Weighted Pull-up', 'Rug'),
  ('Muscle-Up', 'Muscle-up', 'Rug'),
  ('Deadlift', 'Deadlift (Conventional)', 'Rug'),
  ('Deadlift (Conventional)', 'Deadlift (Conventional)', 'Rug'),
  ('Sumo Deadlift', 'Deadlift (Sumo)', 'Rug'),
  ('Rack Pulls', null, null),
  ('Good Mornings', null, null),
  ('Back Extensions', 'Back Extension', 'Rug'),
  ('Hyperextensions', 'Back Extension', 'Rug'),
  ('Lat Pulldown (Close Grip)', 'Lat Pulldown (Close Grip)', 'Rug'),
  ('Lat Pulldown (Neutral Grip)', 'Lat Pulldown (Neutral Grip)', 'Rug'),
  ('Lat Pulldown (Wide Grip)', 'Lat Pulldown (Wide Grip)', 'Rug'),
  ('Lat Pulldown (mag Grip)', 'Lat Pulldown (MAG Grip)', 'Rug'),
  ('Single Arm Lat Pulldown', 'Lat Pulldown (Single Arm)', 'Rug'),
  ('Lat Pullover (Rechte Stang)', 'Pullover (Cable, Straight Bar)', 'Rug'),
  ('Lat pullover', 'Pullover (Cable, Straight Bar)', 'Rug'),
  ('Cable Pullover', 'Pullover (Cable)', 'Rug'),
  ('Straight Arm Pulldown', 'Straight Arm Pulldown (Cable)', 'Rug'),
  ('Seated Cable Row (V-Bar)', 'Seated Row (Cable, V-Bar)', 'Rug'),
  ('Seated Cable Row (Wide)', 'Seated Row (Cable, Wide Grip)', 'Rug'),
  ('Seated machine row', 'Seated Row (Machine)', 'Rug'),
  ('Diverging Seated Row', 'Diverging Row (Machine)', 'Rug'),
  ('Diverting seated row', 'Diverging Row (Machine)', 'Rug'),
  ('Machine Row (Horizontal Grip)', 'Machine Row (Horizontal Grip)', 'Rug'),
  ('Machine Row (horizontal Grip, Keppelse)', 'Machine Row (Horizontal Grip)', 'Rug'),
  ('Machine Row (neutraal)', 'Machine Row (Neutral Grip)', 'Rug'),
  ('T-Bar Row', 'T-Bar Row', 'Rug'),
  ('Single Arm Cable Pull (met Bankje)', 'Single Arm Cable Pull (Bench)', 'Rug'),
  ('Single Arm Cable Pull (normaal)', 'Single Arm Cable Pull (Bench)', 'Rug'),
  ('Single Arm Cable Pull (nippard)', 'Single Arm Cable Pull (Nippard)', 'Rug'),
  ('Bicep Curl (Barbell)', 'Bicep Curl (Barbell)', 'Armen'),
  ('Bicep Curl (Dumbbell)', 'Bicep Curl (Dumbbell)', 'Armen'),
  ('Cable Curl (Straight Bar)', 'Bicep Curl (Cable)', 'Armen'),
  ('Single Arm Cable Curl', 'Bicep Curl (Cable, Single Arm)', 'Armen'),
  ('EZ-Bar Curl', 'Bicep Curl (EZ-Bar)', 'Armen'),
  ('Incline Dumbbell Curl', 'Incline Curl (Dumbbell)', 'Armen'),
  ('Concentration Curl', 'Concentration Curl (Dumbbell)', 'Armen'),
  ('Drag Curl', null, null),
  ('Spider Curl', null, null),
  ('Zottman Curl', null, null),
  ('Hammer Curl (Dumbbell)', 'Hammer Curl (Dumbbell)', 'Armen'),
  ('Cable Hammer Curl (Rope)', 'Hammer Curl (Cable, Rope)', 'Armen'),
  ('Preacher Curl', 'Preacher Curl', 'Armen'),
  ('Preacher curl(machine)', 'Preacher Curl (Machine)', 'Armen'),
  ('Preacher Curl(Single Arm)', null, null),
  ('Reverse Curl (Barbell)', 'Reverse Curl (Barbell)', 'Armen'),
  ('Fore Arm Curl', 'Forearm Curl (Barbell)', 'Armen'),
  ('Voorarm Curl (barbell)', 'Forearm Curl (Barbell)', 'Armen'),
  ('Close Grip Bench Press', 'Bench Press (Barbell, Close Grip)', 'Armen'),
  ('Dips (Tricep Focused)', 'Dip (Tricep)', 'Armen'),
  ('Weighted Dips', 'Weighted Dip (Tricep)', 'Armen'),
  ('Machine Tricep Dip', 'Dip (Machine)', 'Armen'),
  ('French Press (EZ-Bar)', 'French Press (EZ-Bar)', 'Armen'),
  ('Overhead Tricep Extension (Cable)', 'Overhead Tricep Extension (Cable)', 'Armen'),
  ('Overhead Tricep Extension (Dumbbell)', 'Overhead Tricep Extension (Dumbbell)', 'Armen'),
  ('Skull Crushers (Dumbbell)', 'Skull Crusher (Dumbbell)', 'Armen'),
  ('Skull Crushers (dumbell)', 'Skull Crusher (Dumbbell)', 'Armen'),
  ('Skull Crushers (EZ-Bar)', 'Skull Crusher (EZ-Bar)', 'Armen'),
  ('Tricep Kickback (Cable)', 'Tricep Kickback (Cable)', 'Armen'),
  ('Single Arm Tricep', 'Tricep Kickback (Cable)', 'Armen'),
  ('Tricep Kickback (Dumbbell)', 'Tricep Kickback (Dumbbell)', 'Armen'),
  ('Tricep Pushdown (Bar)', 'Tricep Pushdown (Bar)', 'Armen'),
  ('Tricep Pushdown (Rope)', 'Tricep Pushdown (Rope)', 'Armen'),
  ('Single Tricep Pushdown', 'Tricep Pushdown (Single Arm)', 'Armen'),
  ('Back Squat (Barbell)', 'Squat (Barbell)', 'Benen'),
  ('Smith Machine Squat', 'Squat (Smith)', 'Benen'),
  ('Box Squat', null, null),
  ('Front Squat', 'Front Squat (Barbell)', 'Benen'),
  ('Goblet Squat', 'Goblet Squat (Dumbbell)', 'Benen'),
  ('Hack Squat', 'Hack Squat (Machine)', 'Benen'),
  ('Sissy Squat', null, null),
  ('Sumo Squat (Dumbbell)', null, null),
  ('Bulgarian Split Squat', 'Bulgarian Split Squat', 'Benen'),
  ('Bulgarian Split Squat (smith)', 'Bulgarian Split Squat (Smith)', 'Benen'),
  ('Calf Raise (Seated)', 'Calf Raise (Seated)', 'Benen'),
  ('Calf Raise (Standing)', 'Calf Raise (Standing)', 'Benen'),
  ('Calf press (leg press)', 'Calf Raise (Leg Press)', 'Benen'),
  ('Glute Kickback (Cable)', 'Glute Kickback (Cable)', 'Benen'),
  ('Glute Press', 'Glute Press (Machine)', 'Benen'),
  ('Hip Abduction Machine', 'Hip Abduction (Machine)', 'Benen'),
  ('Hip Adduction Machine', 'Hip Adduction (Machine)', 'Benen'),
  ('Hip Thrust (Barbell)', 'Hip Thrust (Barbell)', 'Benen'),
  ('Hip Thrust (machine)', 'Hip Thrust (Machine)', 'Benen'),
  ('Hip Thrust Machine', 'Hip Thrust (Machine)', 'Benen'),
  ('Leg Extension', 'Leg Extension (Machine)', 'Benen'),
  ('Leg Press', 'Leg Press (Machine)', 'Benen'),
  ('Single Leg Press', 'Leg Press (Machine, Single Leg)', 'Benen'),
  ('Lying Leg Curl', 'Leg Curl (Lying)', 'Benen'),
  ('Seated Leg Curl', 'Leg Curl (Seated)', 'Benen'),
  ('Lunges (Dumbbell)', 'Lunge (Dumbbell)', 'Benen'),
  ('Walking Lunges', 'Walking Lunge (Dumbbell)', 'Benen'),
  ('Reverse Lunges', null, null),
  ('Romanian Deadlift (RDL)', 'Romanian Deadlift (Barbell)', 'Benen'),
  ('Incline loopband', 'Incline Treadmill', 'Cardio'),
  ('Stairmaster', 'Stairmaster', 'Cardio');

create temp table nieuwe_lijst (naam text primary key, categorie text not null) on commit drop;
insert into nieuwe_lijst (naam, categorie) values
  ('Bayesian Curl (Cable)', 'Armen'),
  ('Bench Press (Barbell, Close Grip)', 'Armen'),
  ('Bicep Curl (Barbell)', 'Armen'),
  ('Bicep Curl (Cable)', 'Armen'),
  ('Bicep Curl (Cable, Single Arm)', 'Armen'),
  ('Bicep Curl (Dumbbell)', 'Armen'),
  ('Bicep Curl (EZ-Bar)', 'Armen'),
  ('Concentration Curl (Dumbbell)', 'Armen'),
  ('Dip (Machine)', 'Armen'),
  ('Dip (Tricep)', 'Armen'),
  ('Forearm Curl (Barbell)', 'Armen'),
  ('French Press (EZ-Bar)', 'Armen'),
  ('Hammer Curl (Cable, Rope)', 'Armen'),
  ('Hammer Curl (Dumbbell)', 'Armen'),
  ('Incline Curl (Dumbbell)', 'Armen'),
  ('Overhead Tricep Extension (Cable)', 'Armen'),
  ('Overhead Tricep Extension (Dumbbell)', 'Armen'),
  ('Preacher Curl', 'Armen'),
  ('Preacher Curl (Machine)', 'Armen'),
  ('Reverse Curl (Barbell)', 'Armen'),
  ('Skull Crusher (Dumbbell)', 'Armen'),
  ('Skull Crusher (EZ-Bar)', 'Armen'),
  ('Tricep Kickback (Cable)', 'Armen'),
  ('Tricep Kickback (Dumbbell)', 'Armen'),
  ('Tricep Pushdown (Bar)', 'Armen'),
  ('Tricep Pushdown (Rope)', 'Armen'),
  ('Tricep Pushdown (Single Arm)', 'Armen'),
  ('Weighted Dip (Tricep)', 'Armen'),
  ('Bulgarian Split Squat', 'Benen'),
  ('Bulgarian Split Squat (Smith)', 'Benen'),
  ('Calf Raise (Leg Press)', 'Benen'),
  ('Calf Raise (Seated)', 'Benen'),
  ('Calf Raise (Standing)', 'Benen'),
  ('Front Squat (Barbell)', 'Benen'),
  ('Glute Kickback (Cable)', 'Benen'),
  ('Glute Press (Machine)', 'Benen'),
  ('Goblet Squat (Dumbbell)', 'Benen'),
  ('Hack Squat (Machine)', 'Benen'),
  ('Hip Abduction (Machine)', 'Benen'),
  ('Hip Adduction (Machine)', 'Benen'),
  ('Hip Thrust (Barbell)', 'Benen'),
  ('Hip Thrust (Machine)', 'Benen'),
  ('Leg Curl (Lying)', 'Benen'),
  ('Leg Curl (Seated)', 'Benen'),
  ('Leg Extension (Machine)', 'Benen'),
  ('Leg Press (Machine)', 'Benen'),
  ('Leg Press (Machine, Single Leg)', 'Benen'),
  ('Lunge (Dumbbell)', 'Benen'),
  ('Pendulum Squat (Machine)', 'Benen'),
  ('Romanian Deadlift (Barbell)', 'Benen'),
  ('Romanian Deadlift (Dumbbell)', 'Benen'),
  ('Squat (Barbell)', 'Benen'),
  ('Squat (Smith)', 'Benen'),
  ('Walking Lunge (Dumbbell)', 'Benen'),
  ('Bench Press (Barbell)', 'Borst'),
  ('Bench Press (Barbell, Paused)', 'Borst'),
  ('Bench Press (Smith)', 'Borst'),
  ('Chest Press (Dumbbell)', 'Borst'),
  ('Chest Press (Machine)', 'Borst'),
  ('Decline Bench Press (Barbell)', 'Borst'),
  ('Dip (Chest)', 'Borst'),
  ('Fly (Cable, High to Low)', 'Borst'),
  ('Fly (Cable, Low to High)', 'Borst'),
  ('Fly (Cable, Middle)', 'Borst'),
  ('Fly (Dumbbell)', 'Borst'),
  ('Fly (Pec Deck)', 'Borst'),
  ('Incline Bench Press (Barbell)', 'Borst'),
  ('Incline Chest Press (Dumbbell)', 'Borst'),
  ('Incline Chest Press (Machine)', 'Borst'),
  ('Incline Chest Press (Smith)', 'Borst'),
  ('Landmine Press', 'Borst'),
  ('Push-up', 'Borst'),
  ('Weighted Dip (Chest)', 'Borst'),
  ('Ab Wheel Rollout', 'Buik'),
  ('Bicycle Crunch', 'Buik'),
  ('Crunch (Cable)', 'Buik'),
  ('Crunch (Decline)', 'Buik'),
  ('Crunch (Machine)', 'Buik'),
  ('Hanging Leg Raise', 'Buik'),
  ('Leg Raise (Captain''s Chair)', 'Buik'),
  ('Pallof Press (Cable)', 'Buik'),
  ('Plank', 'Buik'),
  ('Russian Twist', 'Buik'),
  ('Woodchopper (Cable)', 'Buik'),
  ('Incline Treadmill', 'Cardio'),
  ('Stairmaster', 'Cardio'),
  ('Assisted Pull-up (Machine)', 'Rug'),
  ('Back Extension', 'Rug'),
  ('Bent Over Row (Barbell)', 'Rug'),
  ('Bent Over Row (Dumbbell)', 'Rug'),
  ('Chest Supported Row', 'Rug'),
  ('Chin-up', 'Rug'),
  ('Deadlift (Conventional)', 'Rug'),
  ('Deadlift (Sumo)', 'Rug'),
  ('Diverging Row (Machine)', 'Rug'),
  ('Lat Pulldown (Close Grip)', 'Rug'),
  ('Lat Pulldown (MAG Grip)', 'Rug'),
  ('Lat Pulldown (Neutral Grip)', 'Rug'),
  ('Lat Pulldown (Single Arm)', 'Rug'),
  ('Lat Pulldown (Wide Grip)', 'Rug'),
  ('Machine Row (Horizontal Grip)', 'Rug'),
  ('Machine Row (Neutral Grip)', 'Rug'),
  ('Muscle-up', 'Rug'),
  ('Pull-up', 'Rug'),
  ('Pullover (Cable)', 'Rug'),
  ('Pullover (Cable, Straight Bar)', 'Rug'),
  ('Seated Row (Cable, V-Bar)', 'Rug'),
  ('Seated Row (Cable, Wide Grip)', 'Rug'),
  ('Seated Row (Machine)', 'Rug'),
  ('Single Arm Cable Pull (Bench)', 'Rug'),
  ('Single Arm Cable Pull (Nippard)', 'Rug'),
  ('Single Arm Row (Cable)', 'Rug'),
  ('Single Arm Row (Dumbbell)', 'Rug'),
  ('Straight Arm Pulldown (Cable)', 'Rug'),
  ('T-Bar Row', 'Rug'),
  ('Weighted Pull-up', 'Rug'),
  ('Arnold Press (Dumbbell)', 'Schouders'),
  ('Face Pull (Cable)', 'Schouders'),
  ('Face Pull (Cable, Seated)', 'Schouders'),
  ('Front Raise (Cable)', 'Schouders'),
  ('Front Raise (Dumbbell)', 'Schouders'),
  ('Front Raise (Plate)', 'Schouders'),
  ('Lateral Raise (Cable)', 'Schouders'),
  ('Lateral Raise (Dumbbell)', 'Schouders'),
  ('Lateral Raise (Machine)', 'Schouders'),
  ('Multi Flight (Machine)', 'Schouders'),
  ('Rear Delt Fly (Cable)', 'Schouders'),
  ('Rear Delt Fly (Dumbbell)', 'Schouders'),
  ('Rear Delt Fly (Machine)', 'Schouders'),
  ('Shoulder Press (Barbell)', 'Schouders'),
  ('Shoulder Press (Dumbbell)', 'Schouders'),
  ('Shoulder Press (Machine)', 'Schouders'),
  ('Shoulder Press (Smith)', 'Schouders'),
  ('Shrug (Barbell)', 'Schouders'),
  ('Shrug (Cable)', 'Schouders'),
  ('Shrug (Dumbbell)', 'Schouders'),
  ('Upright Row (Barbell)', 'Schouders');

-- veiligheid: een oefening die weg gaat mag nergens gebruikt zijn
do $$
declare n int;
begin
  select count(*) into n from public.logs l join naam_map m on m.oud = l.oefening_naam where m.nieuw is null;
  if n > 0 then raise exception 'Gestopt: % log(s) gebruiken een oefening die weg zou gaan. Er is niks veranderd.', n; end if;
  select count(*) into n from public.template_oefeningen t join naam_map m on m.oud = t.oefening_naam where m.nieuw is null;
  if n > 0 then raise exception 'Gestopt: % schema-regel(s) gebruiken een oefening die weg zou gaan. Er is niks veranderd.', n; end if;
end $$;

-- 2. geschiedenis en schema's omzetten
update public.logs l
   set oefening_naam = m.nieuw, categorie = m.categorie
  from naam_map m
 where l.oefening_naam = m.oud and m.nieuw is not null
   and (l.oefening_naam is distinct from m.nieuw or l.categorie is distinct from m.categorie);

update public.template_oefeningen t
   set oefening_naam = m.nieuw, categorie = m.categorie
  from naam_map m
 where t.oefening_naam = m.oud and m.nieuw is not null
   and (t.oefening_naam is distinct from m.nieuw or t.categorie is distinct from m.categorie);

-- War Room: hoofdlift (+ categorie) en de extra oefening per fase
update public.war_room_config w
   set config = jsonb_set(jsonb_set(w.config, '{exercise}', to_jsonb(m.nieuw)), '{category}', to_jsonb(m.categorie))
  from naam_map m
 where w.config ->> 'exercise' = m.oud and m.nieuw is not null;

update public.war_room_config w
   set config = jsonb_set(w.config, '{phases}', (
         select jsonb_agg(case when m.nieuw is not null then jsonb_set(p, '{accessory}', to_jsonb(m.nieuw)) else p end order by i)
           from jsonb_array_elements(w.config -> 'phases') with ordinality as e(p, i)
           left join naam_map m on m.oud = p ->> 'accessory'))
 where jsonb_typeof(w.config -> 'phases') = 'array' and jsonb_array_length(w.config -> 'phases') > 0;

-- 3. de lijst zelf
delete from public.oefeningen o using naam_map m where o.naam = m.oud;
insert into public.oefeningen (naam, categorie, username)
select n.naam, n.categorie, null from nieuwe_lijst n
 where not exists (select 1 from public.oefeningen o where o.naam = n.naam);

-- voortaan geen dubbele namen meer (hoofdletters tellen niet)
create unique index oefeningen_naam_uniek on public.oefeningen (lower(naam));

-- 4. controle
do $$
declare n int;
begin
  if (select count(*) from public.logs) <> (select count(*) from backup.logs_20261209) then
    raise exception 'Gestopt: het aantal logs is veranderd. Er is niks veranderd.';
  end if;
  select count(*) into n from public.logs l join naam_map m on m.oud = l.oefening_naam where m.oud <> m.nieuw;
  if n > 0 then raise exception 'Gestopt: % log(s) hebben nog een oude naam. Er is niks veranderd.', n; end if;
  select count(*) into n from public.logs l where not exists (select 1 from public.oefeningen o where o.naam = l.oefening_naam);
  if n > 0 then raise notice 'Let op: % log(s) hebben een naam die niet in de lijst staat (na de export gelogd?). Die zijn niet aangeraakt.', n; end if;
end $$;

commit;

-- uitkomst
select (select count(*) from public.oefeningen) as oefeningen_in_lijst,
       (select count(*) from public.logs) as logs,
       (select count(*) from backup.logs_20261209) as logs_voor,
       (select count(distinct oefening_naam) from public.logs) as verschillende_namen_in_logs;
