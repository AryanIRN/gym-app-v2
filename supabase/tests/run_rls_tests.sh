#!/usr/bin/env bash
# Draait de RLS-tests tegen een lege lokale Postgres.
#   gebruik: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run_rls_tests.sh
set -euo pipefail
export PGOPTIONS="-c client_min_messages=warning"
cd "$(dirname "$0")/.."
DB=titan_rls_test
psql -q -v ON_ERROR_STOP=1 -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
run() { psql -q -v ON_ERROR_STOP=1 -d $DB -f "$1" > /dev/null; }
run tests/supabase_stub.sql
run schema.sql
# vaste volgorde: friend_requests wijzigt de tabel die friends aanmaakt
for f in 20260507_workout_sessions 20260514_oefeningen_username 20260611_normalize_exercise_names \
         20260612_cardio_logs 20260612_war_room_config 20260614_friends 20260614_friend_requests \
         20260615_bodyweight 20260615_friends_update_policy 20261130_high_fives; do
  run "migrations/$f.sql"
done
run tests/seed.sql
run migrations/20261208_security_rls.sql
# tweede keer: idempotent, en een vastgelegde naam verandert nooit meer, ook als
# die niet uit het e-mailadres volgt
psql -q -v ON_ERROR_STOP=1 -d $DB -c "UPDATE auth.users SET email = 'iets-heel-anders@example.com' WHERE id = '00000000-0000-0000-0000-00000000000a'"
run migrations/20261208_security_rls.sql
psql -q -v ON_ERROR_STOP=1 -d $DB -o /dev/null -f tests/rls_test.sql
echo "✓ regels per gebruiker"
run migrations/20261209_client_errors.sql
run migrations/20261209_client_errors.sql   # idempotent
psql -q -v ON_ERROR_STOP=1 -d $DB -o /dev/null -f tests/client_errors_test.sql
echo "✓ foutrapportage"
run migrations/20261217_machine_settings.sql
run migrations/20261217_machine_settings.sql   # idempotent
psql -q -v ON_ERROR_STOP=1 -d $DB -o /dev/null -f tests/machine_settings_test.sql
echo "✓ afstelling per machine"
run migrations/20261218_cardio_types.sql
run migrations/20261218_cardio_types.sql   # idempotent
psql -q -v ON_ERROR_STOP=1 -d $DB -o /dev/null -f tests/cardio_types_test.sql
echo "✓ cardio-soorten"

run tests/war_room_repair_test.sql
psql -At -v ON_ERROR_STOP=1 -d $DB -c "CREATE TABLE voor AS SELECT id, sets_data FROM logs" > /dev/null
run repairs/20261226_war_room_1_bekijken.sql
[ "$(psql -At -d $DB -c 'SELECT count(*) FROM logs l JOIN voor v USING (id) WHERE l.sets_data::text <> v.sets_data::text')" = "0" ] || { echo "MISLUKT: bekijken heeft iets veranderd"; exit 1; }
run repairs/20261226_war_room_2_toepassen.sql
run tests/war_room_repair_check.sql
run repairs/20261226_war_room_1_bekijken.sql   # nog een keer: niets meer te doen, back-up blijft
[ "$(psql -At -d $DB -c 'SELECT count(*) FROM backup.war_room_voorstel')" = "0" ] || { echo "MISLUKT: herstel is niet stabiel"; exit 1; }
run repairs/20261226_war_room_2_toepassen.sql
run tests/war_room_repair_check.sql
run repairs/20261226_war_room_terugdraaien.sql
[ "$(psql -At -d $DB -c 'SELECT count(*) FROM logs l JOIN voor v USING (id) WHERE l.sets_data::jsonb <> v.sets_data::jsonb')" = "0" ] || { echo "MISLUKT: terugdraaien klopt niet"; exit 1; }
echo "✓ War Room-logs herstellen"

# noodknop: na terugdraaien werkt de oude (open) app weer, daarna kan het opnieuw aan
run migrations/20261208_security_rls_rollback.sql
[ "$(psql -At -d $DB -c 'SET ROLE anon' -c 'SELECT count(*) > 0 FROM logs' | tail -1)" = "t" ] || { echo "MISLUKT: na rollback kan anon niet lezen"; exit 1; }
echo "✓ terugdraaien"
run migrations/20261208_security_rls.sql
psql -At -d $DB -c 'SET ROLE anon' -c 'SELECT count(*) FROM logs' > /dev/null 2>&1 && { echo "MISLUKT: na opnieuw toepassen kan anon lezen"; exit 1; }
echo "✓ opnieuw toepassen na terugdraaien"
echo "RLS-tests: alles geslaagd"
