-- War Room-logs herstellen, stap 2: TOEPASSEN. Draai eerst stap 1.
-- Past precies toe wat je in stap 1 zag. Je oude sets blijven bewaard in
-- backup.war_room_logs_20261226. Een log die je intussen zelf hebt aangepast
-- wordt overgeslagen. Twee keer draaien kan geen kwaad.

begin;

create table if not exists backup.war_room_logs_20261226 as
  select id, oud as sets_data, now() as bewaard_op from backup.war_room_voorstel where false;

insert into backup.war_room_logs_20261226 (id, sets_data, bewaard_op)
  select v.id, v.oud, now() from backup.war_room_voorstel v
   where not exists (select 1 from backup.war_room_logs_20261226 b where b.id = v.id);

update public.logs l
   set sets_data = v.nieuw
  from backup.war_room_voorstel v
 where l.id = v.id and l.sets_data::jsonb = v.oud;

commit;

select count(*) as trainingen_in_voorstel,
       count(*) filter (where l.sets_data::jsonb = v.nieuw) as hersteld,
       count(*) filter (where l.sets_data::jsonb is distinct from v.nieuw) as overgeslagen
  from backup.war_room_voorstel v
  left join public.logs l on l.id = v.id;
