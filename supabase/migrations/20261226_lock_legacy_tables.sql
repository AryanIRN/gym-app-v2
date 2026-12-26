-- Oude tabellen die de app niet meer gebruikt op slot. Zonder RLS kon iedereen
-- met de openbare sleutel ze lezen en wijzigen. De gegevens blijven staan en
-- zijn alleen nog via het Supabase-dashboard te bekijken.
-- Twee keer draaien kan geen kwaad.

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['system_secrets', 'fuel', 'meal_templates', 'weight_logs', 'messages'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    END IF;
  END LOOP;

  IF to_regclass('public.messages') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Iedereen kan berichten plaatsen" ON public.messages;
    DROP POLICY IF EXISTS "Iedereen kan berichten lezen" ON public.messages;
  END IF;

  -- oude chat met wachtwoord: niemand hoeft daar nog wachtwoorden te kunnen raden
  IF to_regprocedure('public.check_chat_access(text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.check_chat_access(text) FROM PUBLIC, anon, authenticated;
  END IF;
END $$;
