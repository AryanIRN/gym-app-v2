-- ============================================================================
-- TITAN — beveiliging: echte accounts + Row Level Security per gebruiker
-- ============================================================================
-- Wat dit doet
--   1. profiles: koppelt elk Supabase-account (auth.users.id) aan precies één
--      gebruikersnaam. Die naam wordt door de database bepaald, niet door de
--      app — niemand kan zich meer als een ander voordoen door een e-mailadres
--      te kiezen dat met dezelfde letters begint.
--   2. Alle tabellen krijgen RLS-regels:
--        * je eigen data: lezen en schrijven;
--        * logs van geaccepteerde vrienden die niet op privé staan: alleen lezen;
--        * de rest: niets. Zonder account (anon key): helemaal niets.
--   3. Zoeken naar vrienden en de chat-daglimiet lopen via functies, zodat de
--      tabellen zelf dicht kunnen blijven.
--
-- Volgorde bij uitrollen (belangrijk):
--   1. Eerst de app-update deployen (die stuurt je inlog mee naar de database).
--   2. Daarna dit bestand in Supabase → SQL Editor draaien.
--   Andersom sluit je jezelf tijdelijk buiten.
--
-- Terugdraaien: supabase/migrations/20261208_security_rls_rollback.sql
-- Het script is idempotent: nog een keer draaien kan geen kwaad.
-- ============================================================================

BEGIN;

-- ── 1. profielen ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  username   TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (lower(username));
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Bestaande koppelingen (zo bleven de namen al werken in de app) + de regel
-- voor nieuwe accounts: deel vóór de @, met hoofdletter. Is die naam al bezet,
-- dan komt er een volgnummer achter (Jan, Jan2, Jan3 …).
CREATE OR REPLACE FUNCTION public.titan_base_username(p_email TEXT)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  e    TEXT := lower(coalesce(p_email, ''));
  base TEXT;
BEGIN
  IF e = 'aryanimanipours@gmail.com' THEN RETURN 'Aryan'; END IF;
  IF e = 'noaklaassen1404@gmail.com' THEN RETURN 'Noa'; END IF;
  base := regexp_replace(split_part(e, '@', 1), '[^a-z0-9._-]', '', 'g');
  IF base = '' THEN base := 'atleet'; END IF;
  base := left(base, 24);
  RETURN upper(left(base, 1)) || substr(base, 2);
END $$;

CREATE OR REPLACE FUNCTION public.titan_unique_username(p_email TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  base     TEXT    := public.titan_base_username(p_email);
  cand     TEXT    := base;
  n        INT     := 1;
  is_owner BOOLEAN := lower(coalesce(p_email, '')) IN ('aryanimanipours@gmail.com', 'noaklaassen1404@gmail.com');
BEGIN
  -- Aryan/Noa zijn gereserveerd voor de twee bestaande accounts hierboven
  WHILE EXISTS (SELECT 1 FROM public.profiles p WHERE lower(p.username) = lower(cand))
     OR (NOT is_owner AND lower(cand) IN ('aryan', 'noa'))
  LOOP
    n := n + 1;
    cand := base || n;
  END LOOP;
  RETURN cand;
END $$;

-- Nieuwe accounts krijgen automatisch een profiel.
CREATE OR REPLACE FUNCTION public.titan_handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (user_id, username)
  VALUES (NEW.id, public.titan_unique_username(NEW.email))
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS titan_on_auth_user_created ON auth.users;
CREATE TRIGGER titan_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.titan_handle_new_user();

-- Bestaande accounts: oudste eerst, zodat wie een naam al gebruikte hem houdt.
DO $$
DECLARE u RECORD;
BEGIN
  FOR u IN SELECT id, email FROM auth.users ORDER BY created_at LOOP
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = u.id) THEN
      INSERT INTO public.profiles (user_id, username) VALUES (u.id, public.titan_unique_username(u.email));
    END IF;
  END LOOP;
END $$;

-- ── 2. hulpfuncties voor de regels ──────────────────────────────────────────
-- SECURITY DEFINER: ze lezen profiles/friends/user_bio zonder zelf door RLS
-- tegengehouden te worden. Ze geven alleen namen terug, geen andere data.

CREATE OR REPLACE FUNCTION public.titan_me()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.username FROM public.profiles p WHERE p.user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.titan_friends()
RETURNS SETOF TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN f.username = me.u THEN f.friend_username ELSE f.username END
  FROM public.friends f, (SELECT public.titan_me() AS u) me
  WHERE me.u IS NOT NULL
    AND f.status = 'accepted'
    AND (f.username = me.u OR f.friend_username = me.u)
$$;

-- Jijzelf + vrienden die niet op privé staan: van hen mag je logs lezen.
CREATE OR REPLACE FUNCTION public.titan_visible_users()
RETURNS SETOF TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.titan_me() WHERE public.titan_me() IS NOT NULL
  UNION
  SELECT fr FROM public.titan_friends() fr
  WHERE NOT EXISTS (SELECT 1 FROM public.user_bio b WHERE b.username = fr AND b.is_private)
$$;

-- ── 3. alle oude (open) regels weg ──────────────────────────────────────────
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN (
      'logs', 'user_bio', 'oefeningen', 'templates', 'template_oefeningen',
      'recurring_schedule', 'workout_schedule', 'chat_messages', 'workout_sessions',
      'cardio_logs', 'war_room_config', 'friends', 'bodyweight_logs', 'high_fives', 'profiles')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;

-- RLS aan op alles, en de anonieme rol (alleen de publieke sleutel, geen
-- account) mag niets meer.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'logs', 'user_bio', 'oefeningen', 'templates', 'template_oefeningen',
    'recurring_schedule', 'workout_schedule', 'chat_messages', 'workout_sessions',
    'cardio_logs', 'war_room_config', 'friends', 'bodyweight_logs', 'high_fives', 'profiles']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    END IF;
  END LOOP;
END $$;

-- ── 4. nieuwe regels ────────────────────────────────────────────────────────
-- Patroon "(SELECT public.titan_me())": Postgres rekent dat één keer per query
-- uit in plaats van per rij.

-- profiles: alleen je eigen rij lezen; aanmaken gebeurt door de trigger.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM authenticated;
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- logs: eigen + zichtbare vrienden lezen, alleen eigen schrijven.
CREATE POLICY logs_select ON public.logs FOR SELECT TO authenticated
  USING (username IN (SELECT public.titan_visible_users()));
CREATE POLICY logs_insert ON public.logs FOR INSERT TO authenticated
  WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY logs_update ON public.logs FOR UPDATE TO authenticated
  USING (username = (SELECT public.titan_me())) WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY logs_delete ON public.logs FOR DELETE TO authenticated
  USING (username = (SELECT public.titan_me()));

-- Tabellen die alleen van jezelf zijn.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'templates', 'recurring_schedule', 'workout_schedule', 'chat_messages',
    'workout_sessions', 'cardio_logs', 'war_room_config', 'bodyweight_logs']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format($p$CREATE POLICY %1$s_own_select ON public.%1$I FOR SELECT TO authenticated
        USING (username = (SELECT public.titan_me()))$p$, t);
      EXECUTE format($p$CREATE POLICY %1$s_own_insert ON public.%1$I FOR INSERT TO authenticated
        WITH CHECK (username = (SELECT public.titan_me()))$p$, t);
      EXECUTE format($p$CREATE POLICY %1$s_own_update ON public.%1$I FOR UPDATE TO authenticated
        USING (username = (SELECT public.titan_me())) WITH CHECK (username = (SELECT public.titan_me()))$p$, t);
      EXECUTE format($p$CREATE POLICY %1$s_own_delete ON public.%1$I FOR DELETE TO authenticated
        USING (username = (SELECT public.titan_me()))$p$, t);
    END IF;
  END LOOP;
END $$;

-- template_oefeningen: hoort bij een schema; mag als het schema van jou is.
CREATE POLICY template_oefeningen_all ON public.template_oefeningen FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.templates t
                 WHERE t.id = template_id AND t.username = (SELECT public.titan_me())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.templates t
                      WHERE t.id = template_id AND t.username = (SELECT public.titan_me())));

-- oefeningen: de ingebouwde lijst (username leeg) lezen, eigen oefeningen beheren.
CREATE POLICY oefeningen_select ON public.oefeningen FOR SELECT TO authenticated
  USING (username IS NULL OR username = (SELECT public.titan_me()));
CREATE POLICY oefeningen_insert ON public.oefeningen FOR INSERT TO authenticated
  WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY oefeningen_update ON public.oefeningen FOR UPDATE TO authenticated
  USING (username = (SELECT public.titan_me())) WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY oefeningen_delete ON public.oefeningen FOR DELETE TO authenticated
  USING (username = (SELECT public.titan_me()));

-- user_bio: eigen rij beheren; die van vrienden lezen (o.a. of ze privé staan).
CREATE POLICY user_bio_select ON public.user_bio FOR SELECT TO authenticated
  USING (username = (SELECT public.titan_me()) OR username IN (SELECT public.titan_friends()));
CREATE POLICY user_bio_insert ON public.user_bio FOR INSERT TO authenticated
  WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY user_bio_update ON public.user_bio FOR UPDATE TO authenticated
  USING (username = (SELECT public.titan_me())) WITH CHECK (username = (SELECT public.titan_me()));
CREATE POLICY user_bio_delete ON public.user_bio FOR DELETE TO authenticated
  USING (username = (SELECT public.titan_me()));

-- friends: alleen relaties waar jij in zit. Een verzoek sturen = altijd 'pending'
-- vanuit jezelf. Accepteren mag alleen wie het verzoek ontving, en dan kan
-- alleen de status veranderen (kolomrecht hieronder).
CREATE POLICY friends_select ON public.friends FOR SELECT TO authenticated
  USING ((SELECT public.titan_me()) IN (username, friend_username));
CREATE POLICY friends_insert ON public.friends FOR INSERT TO authenticated
  WITH CHECK (username = (SELECT public.titan_me()) AND friend_username <> username AND status = 'pending');
CREATE POLICY friends_update ON public.friends FOR UPDATE TO authenticated
  USING (friend_username = (SELECT public.titan_me()))
  WITH CHECK (friend_username = (SELECT public.titan_me()) AND status IN ('pending', 'accepted'));
CREATE POLICY friends_delete ON public.friends FOR DELETE TO authenticated
  USING ((SELECT public.titan_me()) IN (username, friend_username));
REVOKE UPDATE ON public.friends FROM authenticated;
GRANT UPDATE (status) ON public.friends TO authenticated;

-- high_fives: zien wat jij gaf/kreeg en wat bij zichtbare vrienden hoort;
-- alleen zelf geven, alleen aan zichtbare vrienden, alleen eigen intrekken.
CREATE POLICY high_fives_select ON public.high_fives FOR SELECT TO authenticated
  USING (from_user = (SELECT public.titan_me()) OR to_user IN (SELECT public.titan_visible_users()));
CREATE POLICY high_fives_insert ON public.high_fives FOR INSERT TO authenticated
  WITH CHECK (from_user = (SELECT public.titan_me())
              AND to_user <> from_user
              AND to_user IN (SELECT public.titan_visible_users()));
CREATE POLICY high_fives_delete ON public.high_fives FOR DELETE TO authenticated
  USING (from_user = (SELECT public.titan_me()));
REVOKE UPDATE ON public.high_fives FROM authenticated;

-- ── 5. functies voor de app ─────────────────────────────────────────────────

-- Vrienden zoeken: alleen naam + privé-vlag, nooit andere gegevens.
CREATE OR REPLACE FUNCTION public.titan_search_users(term TEXT)
RETURNS TABLE (username TEXT, is_private BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH q AS (SELECT left(regexp_replace(coalesce(term, ''), '[%_\\]', '', 'g'), 40) AS t)
  SELECT p.username, coalesce(b.is_private, false)
  FROM public.profiles p
  LEFT JOIN public.user_bio b ON b.username = p.username, q
  WHERE public.titan_me() IS NOT NULL
    AND length(q.t) >= 1
    AND lower(p.username) <> lower(public.titan_me())
    AND (p.username ILIKE '%' || q.t || '%' OR b.friend_code = upper(q.t))
  ORDER BY (b.friend_code = upper(q.t)) DESC NULLS LAST, lower(p.username) = lower(q.t) DESC, p.username
  LIMIT 8
$$;

-- Exacte vriendcode of exacte naam (hoofdletterongevoelig).
CREATE OR REPLACE FUNCTION public.titan_lookup_user(q TEXT)
RETURNS TABLE (username TEXT, is_private BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.username, coalesce(b.is_private, false)
  FROM public.profiles p
  LEFT JOIN public.user_bio b ON b.username = p.username
  WHERE public.titan_me() IS NOT NULL
    AND (b.friend_code = upper(trim(q)) OR lower(p.username) = lower(trim(q)))
  ORDER BY (b.friend_code = upper(trim(q))) DESC NULLS LAST
  LIMIT 1
$$;

-- Chat-daglimiet: een teller die je niet kunt wissen (chatgeschiedenis wissen
-- reset de limiet dus niet meer). Geeft true als dit bericht nog mag.
CREATE TABLE IF NOT EXISTS public.chat_usage (
  username TEXT NOT NULL,
  day      DATE NOT NULL,
  count    INT  NOT NULL DEFAULT 0,
  PRIMARY KEY (username, day)
);
ALTER TABLE public.chat_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_usage FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.titan_chat_quota(p_limit INT)
RETURNS BOOLEAN LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me TEXT := public.titan_me();
  used INT;
BEGIN
  IF me IS NULL THEN RETURN false; END IF;
  INSERT INTO public.chat_usage (username, day, count)
  VALUES (me, (now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (username, day) DO UPDATE SET count = public.chat_usage.count + 1
  RETURNING count INTO used;
  RETURN used <= greatest(p_limit, 1);
END $$;

-- Functies: niet voor anon, wel voor ingelogde gebruikers.
REVOKE ALL ON FUNCTION public.titan_base_username(TEXT)   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.titan_unique_username(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.titan_handle_new_user()     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.titan_me()                  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.titan_friends()             FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.titan_visible_users()       FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.titan_search_users(TEXT)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.titan_lookup_user(TEXT)     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.titan_chat_quota(INT)       FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.titan_me(), public.titan_friends(), public.titan_visible_users(),
  public.titan_search_users(TEXT), public.titan_lookup_user(TEXT), public.titan_chat_quota(INT)
  TO authenticated;

COMMIT;

-- Laat de API-laag de nieuwe tabellen/functies meteen zien.
NOTIFY pgrst, 'reload schema';
