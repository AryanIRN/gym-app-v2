-- Cardio-soorten: per sessie welk apparaat (loopband, stairmaster, fiets,
-- crosstrainer, roeimachine), en meerdere sessies op één dag.
-- Veilig om meerdere keren te draaien. Bestaande cardio wordt "loopband"
-- (de oude velden helling en km/u waren loopband-velden).
--
-- Let op: de oude app slaat cardio op met "één per dag". Draai dit en merge
-- de nieuwe app kort na elkaar.

ALTER TABLE public.cardio_logs ADD COLUMN IF NOT EXISTS soort TEXT NOT NULL DEFAULT 'loopband';
ALTER TABLE public.cardio_logs ADD COLUMN IF NOT EXISTS niveau NUMERIC;      -- stand / weerstand
ALTER TABLE public.cardio_logs ADD COLUMN IF NOT EXISTS afstand_km NUMERIC;  -- fiets km, roeien meters/1000

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cardio_logs_soort_check') THEN
    ALTER TABLE public.cardio_logs ADD CONSTRAINT cardio_logs_soort_check
      CHECK (soort IN ('loopband', 'stairmaster', 'fiets', 'crosstrainer', 'roeien'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cardio_logs_waarden_check') THEN
    ALTER TABLE public.cardio_logs ADD CONSTRAINT cardio_logs_waarden_check CHECK (
      (duur_min IS NULL OR duur_min BETWEEN 0 AND 1440)
      AND (niveau IS NULL OR niveau BETWEEN 0 AND 100)
      AND (afstand_km IS NULL OR afstand_km BETWEEN 0 AND 1000)) NOT VALID;
  END IF;
END $$;

-- "één per dag" eraf: meerdere sessies op een dag mag nu.
DO $$
DECLARE c TEXT;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.cardio_logs'::regclass AND contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE public.cardio_logs DROP CONSTRAINT %I', c);
  END LOOP;
END $$;

-- nieuwe rijen hoeven de naam niet mee te sturen
ALTER TABLE public.cardio_logs ALTER COLUMN username SET DEFAULT public.titan_me();
