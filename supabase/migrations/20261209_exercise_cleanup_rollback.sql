-- ============================================================================
-- Terugdraaien van 20261209_exercise_cleanup.sql
-- Zet namen/categorieën in logs, schema's en War Room terug en herstelt de oude
-- oefeningenlijst uit het schema "backup". Logs die ná het opschonen zijn
-- gemaakt blijven staan; oefeningen die ná het opschonen zijn toegevoegd
-- verdwijnen uit de lijst (hun logs blijven).
-- ============================================================================

begin;

drop index if exists public.oefeningen_naam_uniek;

update public.logs l
   set oefening_naam = b.oefening_naam, categorie = b.categorie
  from backup.logs_20261209 b
 where l.id = b.id;

update public.template_oefeningen t
   set oefening_naam = b.oefening_naam, categorie = b.categorie
  from backup.template_oefeningen_20261209 b
 where t.id = b.id;

update public.war_room_config w
   set config = b.config
  from backup.war_room_config_20261209 b
 where w.id = b.id;

delete from public.oefeningen where id not in (select id from backup.oefeningen_20261209);
insert into public.oefeningen (id, naam, categorie, username) overriding system value
select b.id, b.naam, b.categorie, b.username from backup.oefeningen_20261209 b
 where not exists (select 1 from public.oefeningen o where o.id = b.id);

commit;

select (select count(*) from public.oefeningen) as oefeningen_in_lijst, (select count(*) from public.logs) as logs;

-- Alles goed? Dan kun je de back-up later opruimen met:
--   drop schema backup cascade;
