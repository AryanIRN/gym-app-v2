-- ============================================================================
-- NOODKNOP: zet de regels terug naar de oude (open) situatie.
-- ============================================================================
-- Alleen gebruiken als de app na 20261208_security_rls.sql niet meer werkt en
-- je snel terug wilt. Daarna staat alles weer open zoals vroeger: los het
-- probleem op en draai de beveiliging zo snel mogelijk opnieuw.
-- profiles, chat_usage en de functies blijven staan; die doen geen kwaad.
-- ============================================================================

BEGIN;

DO $$
DECLARE r RECORD; t TEXT;
BEGIN
  FOR r IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN (
      'logs', 'user_bio', 'oefeningen', 'templates', 'template_oefeningen',
      'recurring_schedule', 'workout_schedule', 'chat_messages', 'workout_sessions',
      'cardio_logs', 'war_room_config', 'friends', 'bodyweight_logs', 'high_fives')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'logs', 'user_bio', 'oefeningen', 'templates', 'template_oefeningen',
    'recurring_schedule', 'workout_schedule', 'chat_messages', 'workout_sessions',
    'cardio_logs', 'war_room_config', 'friends', 'bodyweight_logs', 'high_fives']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', t);
      EXECUTE format('CREATE POLICY %1$s_open ON public.%1$I FOR ALL USING (true) WITH CHECK (true)', t);
    END IF;
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
