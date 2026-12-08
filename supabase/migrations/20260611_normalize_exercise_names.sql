-- Normaliseer oefeningnamen die door de oude "nieuwe oefening"-modal volledig
-- in HOOFDLETTERS zijn opgeslagen (bv. 'CABLE FLY' → 'Cable Fly') en trek de
-- bijbehorende logs en template-oefeningen gelijk aan de catalogusnaam.
-- Run dit eenmalig in de Supabase SQL editor.
--
-- Let op: de app matcht oefeningnamen inmiddels hoofdletter-ongevoelig, dus
-- deze migratie is puur cosmetisch — maar wel nodig om de namen mooi te tonen.

-- 1. Eigen (user-created) oefeningen die volledig uppercase zijn → Title Case.
--    Sla namen over waarvan de nette variant al als aparte oefening bestaat,
--    zodat we geen dubbele namen introduceren.
UPDATE oefeningen o
SET naam = initcap(o.naam)
WHERE o.username IS NOT NULL
  AND o.naam = upper(o.naam)
  AND o.naam <> initcap(o.naam)
  AND NOT EXISTS (
    SELECT 1 FROM oefeningen d
    WHERE d.id <> o.id AND lower(d.naam) = lower(o.naam)
  );

-- 2. Logs laten meebewegen: elke log waarvan de naam alleen in hoofdlettergebruik
--    afwijkt van een catalogus-oefening krijgt exact de catalogusnaam.
UPDATE logs l
SET oefening_naam = o.naam
FROM oefeningen o
WHERE lower(l.oefening_naam) = lower(o.naam)
  AND (o.username IS NULL OR o.username = l.username)
  AND l.oefening_naam <> o.naam;

-- 3. Idem voor oefeningen binnen templates.
UPDATE template_oefeningen t
SET oefening_naam = o.naam
FROM oefeningen o
WHERE lower(t.oefening_naam) = lower(o.naam)
  AND t.oefening_naam <> o.naam;
