-- Afstelling per machine: hoe jij een apparaat instelt (stoel 4, rugleuning 3,
-- pad 6 …), per gebruiker per oefening. Het aantal plekken verschilt per
-- machine, dus het is een lijstje: [{"label": "Stoel", "value": "4"}, …].
--
-- Alleen je eigen afstelling lezen en schrijven; zonder account niets.
-- Draai in Supabase → SQL Editor. Veilig om meerdere keren te draaien.

CREATE TABLE IF NOT EXISTS public.machine_settings (
  id            BIGSERIAL PRIMARY KEY,
  username      TEXT NOT NULL DEFAULT public.titan_me(),
  oefening_naam TEXT NOT NULL CHECK (char_length(oefening_naam) <= 120),
  settings      JSONB NOT NULL DEFAULT '[]'::jsonb
                CHECK (jsonb_typeof(settings) = 'array'
                       AND jsonb_array_length(settings) <= 8
                       AND char_length(settings::text) <= 1000),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (username, oefening_naam)
);

ALTER TABLE public.machine_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.machine_settings FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.machine_settings TO authenticated;
GRANT USAGE ON SEQUENCE public.machine_settings_id_seq TO authenticated;

DROP POLICY IF EXISTS machine_settings_own_select ON public.machine_settings;
DROP POLICY IF EXISTS machine_settings_own_insert ON public.machine_settings;
DROP POLICY IF EXISTS machine_settings_own_update ON public.machine_settings;
DROP POLICY IF EXISTS machine_settings_own_delete ON public.machine_settings;
CREATE POLICY machine_settings_own_select ON public.machine_settings FOR SELECT TO authenticated
  USING (username = (SELECT public.titan_me()));
CREATE POLICY machine_settings_own_insert ON public.machine_settings FOR INSERT TO authenticated
  WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY machine_settings_own_update ON public.machine_settings FOR UPDATE TO authenticated
  USING (username = (SELECT public.titan_me())) WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY machine_settings_own_delete ON public.machine_settings FOR DELETE TO authenticated
  USING (username = (SELECT public.titan_me()));
