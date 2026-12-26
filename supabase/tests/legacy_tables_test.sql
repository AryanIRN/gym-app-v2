DO $$
DECLARE t TEXT; r TEXT; p TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['system_secrets', 'fuel', 'meal_templates', 'weight_logs', 'messages'] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN RAISE EXCEPTION 'MISLUKT: % heeft geen RLS', t; END IF;
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = t) THEN RAISE EXCEPTION 'MISLUKT: % heeft nog een regel', t; END IF;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      FOREACH p IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] LOOP
        IF has_table_privilege(r, 'public.' || t, p) THEN RAISE EXCEPTION 'MISLUKT: % mag % op %', r, p, t; END IF;
      END LOOP;
      IF has_function_privilege(r, 'public.check_chat_access(text)', 'EXECUTE') THEN RAISE EXCEPTION 'MISLUKT: % mag check_chat_access', r; END IF;
    END LOOP;
  END LOOP;
  IF (SELECT count(*) FROM fuel) <> 1 THEN RAISE EXCEPTION 'MISLUKT: gegevens kwijt'; END IF;
END $$;
