-- Doel per oefening in een schema, bijvoorbeeld "4 × 6-8". De coach vult dit in
-- als hij een schema of week maakt; je ziet het tijdens je training.
-- Draai in Supabase → SQL Editor. Veilig om meerdere keren te draaien.
-- Bestaande schema's veranderen niet.

ALTER TABLE public.template_oefeningen ADD COLUMN IF NOT EXISTS doel TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'template_oefeningen_doel_check') THEN
    ALTER TABLE public.template_oefeningen ADD CONSTRAINT template_oefeningen_doel_check
      CHECK (doel IS NULL OR char_length(doel) <= 40);
  END IF;
END $$;

-- de API kent de nieuwe kolom meteen
NOTIFY pgrst, 'reload schema';
