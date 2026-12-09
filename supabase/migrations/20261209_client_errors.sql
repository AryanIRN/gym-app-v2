-- Foutrapportage: als de app bij iemand crasht, komt hier een regel bij.
-- Bekijk ze in Supabase → Table editor → client_errors.
--
-- Gebruikers mogen alleen toevoegen (nooit lezen, wijzigen of verwijderen), de
-- gebruikersnaam wordt door de database ingevuld (niet te vervalsen), er
-- passen maximaal 30 meldingen per gebruiker per uur in en alles ouder dan
-- 90 dagen ruimt zichzelf op. Veilig om meerdere keren te draaien.

CREATE TABLE IF NOT EXISTS public.client_errors (
  id          BIGSERIAL PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  username    TEXT NOT NULL DEFAULT public.titan_me(),
  message     TEXT NOT NULL CHECK (char_length(message) <= 500),
  stack       TEXT CHECK (char_length(stack) <= 4000),
  context     TEXT CHECK (char_length(context) <= 100),
  url         TEXT CHECK (char_length(url) <= 300),
  user_agent  TEXT CHECK (char_length(user_agent) <= 300),
  app_version TEXT CHECK (char_length(app_version) <= 20)
);
CREATE INDEX IF NOT EXISTS client_errors_user_time ON public.client_errors (username, created_at DESC);
CREATE INDEX IF NOT EXISTS client_errors_time ON public.client_errors (created_at);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.client_errors FROM anon, authenticated;
GRANT INSERT (message, stack, context, url, user_agent, app_version) ON public.client_errors TO authenticated;
GRANT USAGE ON SEQUENCE public.client_errors_id_seq TO authenticated;

DROP POLICY IF EXISTS client_errors_insert_own ON public.client_errors;
CREATE POLICY client_errors_insert_own ON public.client_errors
  FOR INSERT TO authenticated
  WITH CHECK (username IS NOT NULL AND username = public.titan_me());

-- Limiet + opruimen. SECURITY DEFINER omdat gebruikers de tabel niet mogen lezen.
CREATE OR REPLACE FUNCTION public.titan_client_errors_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.client_errors
        WHERE username = NEW.username AND created_at > now() - interval '1 hour') >= 30 THEN
    RETURN NULL;  -- stil weggooien: een crash-lus mag de tabel niet volspammen
  END IF;
  DELETE FROM public.client_errors WHERE created_at < now() - interval '90 days';
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.titan_client_errors_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS client_errors_guard ON public.client_errors;
CREATE TRIGGER client_errors_guard BEFORE INSERT ON public.client_errors
  FOR EACH ROW EXECUTE FUNCTION public.titan_client_errors_guard();
