-- War Room-logs herstellen, stap 1: BEKIJKEN. Dit verandert je logs nog niet.
-- Plak alles in de Supabase SQL Editor en klik op Run. Je ziet per training
-- wat er nu staat en wat het wordt. Klopt het? Draai dan stap 2.

create schema if not exists backup;
drop table if exists backup.war_room_voorstel;

create table backup.war_room_voorstel as
with instelling as (
  select '2026-12-26'::date as tot, 'Aryan'::text as wie
),
fases as (
  -- je eigen ingestelde fases gaan voor; daarna het oorspronkelijke plan
  select 1 as bron, p ->> 'name' as naam, (p ->> 'workWeight')::numeric as gewicht,
         (p ->> 'workSets')::numeric::int as sets, substring(p ->> 'workReps' from '[0-9]+')::int as reps
    from public.war_room_config c
    join instelling i on i.wie = c.username
   cross join lateral jsonb_array_elements(c.config -> 'phases') as p
  union all
  select 2, naam, gewicht, sets, reps
    from (values ('Fase 1: De Comeback (Massa)', 130::numeric, 3, 5),
                 ('Fase 2: Kracht-Transitie', 140::numeric, 3, 3),
                 ('Fase 3: De Peak', 150::numeric, 2, 2)) as v(naam, gewicht, sets, reps)
),
trainingen as (
  select l.id, l.datum, l.created_at, l.sets_data::jsonb as oud,
         regexp_replace(regexp_replace(l.notitie, '^\[[A-Z]+\] ', ''), '\. PR Status:.*$', '') as fase
    from public.logs l
    join instelling i on i.wie = l.username and l.datum::date <= i.tot
   where jsonb_typeof(l.sets_data::jsonb) = 'array'
     and (l.notitie ~ '^\[(WORK|SUCCESS)\] ' or l.notitie ~ '^\[FAILED\] .*PR Status:')
),
los as (
  select t.id, e.nr, e.s, coalesce(e.s ->> 'type', 'work') as soort,
         case when e.s ->> 'gewicht' ~ '^[0-9]+([.,][0-9]+)?$' then replace(e.s ->> 'gewicht', ',', '.')::numeric end as kg,
         case when e.s ->> 'reps' ~ '^[0-9]+$' then (e.s ->> 'reps')::int end as reps
    from trainingen t
   cross join lateral jsonb_array_elements(t.oud) with ordinality as e(s, nr)
),
echt as (
  -- "3 kg" is de extra oefening die onder je hoofdlift belandde: weg ermee
  select * from los where soort in ('warmup', 'pr') or coalesce(kg, 0) >= 20
),
geteld as (
  select x.*, t.fase,
         row_number() over (partition by x.id, x.soort = 'warmup' order by x.nr) as plek,
         count(*) filter (where x.soort = 'warmup') over (partition by x.id) as opwarm,
         count(*) filter (where x.soort <> 'warmup') over (partition by x.id) as werk,
         -- sinds 30 november kreeg elke set 1 rep
         bool_and(coalesce(x.reps, 1) = 1) over (partition by x.id) and t.created_at >= '2026-11-30' as reps_kwijt
    from echt x
    join trainingen t on t.id = x.id
),
beter as (
  select g.*, f.sets as plan_sets, g.soort <> 'warmup' and g.opwarm = 4 and g.plek = 2 as volume,
         case when not g.reps_kwijt then g.reps
              when g.soort = 'warmup' and g.opwarm = 4 then (array[20, 8, 3, 1])[g.plek]
              when g.soort = 'warmup' and g.opwarm = 5 then (array[20, 8, 3, 1, 1])[g.plek]
              when g.soort = 'warmup' and g.opwarm = 2 then (array[20, 10])[g.plek]
              when g.soort <> 'warmup' and g.plek = 2 and f.reps is not null then f.reps
              else g.reps end as nieuwe_reps
    from geteld g
    left join lateral (
      select fa.sets, fa.reps from fases fa
       where fa.naam = g.fase and fa.gewicht = g.kg and g.soort <> 'warmup' and g.opwarm = 4 and g.plek = 2
       order by fa.bron limit 1) f on true
),
rijen as (
  -- volume: zoveel sets als in je plan stond, behalve als je hem als mislukt had gemarkeerd
  select b.id, b.nr, k, b.volume and b.plan_sets is null as geen_plan, b.opwarm, b.reps_kwijt,
         jsonb_set(b.s, '{reps}', coalesce(to_jsonb(b.nieuwe_reps), b.s -> 'reps', 'null'::jsonb))
           || case when k > 1 then '{"type":"work"}'::jsonb else '{}'::jsonb end as s
    from beter b
   cross join lateral generate_series(1, case when b.volume and b.werk = 2 and b.s ->> 'status' is distinct from 'failed'
                                              then greatest(1, least(10, coalesce(b.plan_sets, 1))) else 1 end) as k
),
nieuw as (
  select id, jsonb_agg(s order by nr, k) as nieuw, bool_or(geen_plan) as geen_plan,
         bool_or(reps_kwijt and opwarm not in (2, 4, 5)) as onbekend
    from rijen group by id
)
select t.id, t.datum, t.fase, t.oud, n.nieuw,
       case when n.onbekend then 'reps niet te achterhalen, blijven staan'
            when n.geen_plan then 'fase niet gevonden, volume blijft staan'
            else '' end as let_op
  from trainingen t
  join nieuw n on n.id = t.id
 where n.nieuw <> t.oud;

select v.datum, v.fase,
       (select string_agg((s ->> 'gewicht') || '×' || (s ->> 'reps'), '  ' order by nr) from jsonb_array_elements(v.oud) with ordinality as e(s, nr)) as staat_er_nu,
       (select string_agg((s ->> 'gewicht') || '×' || (s ->> 'reps'), '  ' order by nr) from jsonb_array_elements(v.nieuw) with ordinality as e(s, nr)) as wordt,
       v.let_op
  from backup.war_room_voorstel v
 order by v.datum;
