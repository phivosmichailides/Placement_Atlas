#!/usr/bin/env bash
# Tests the expansion SQL on a temporary Postgres that is deleted afterwards. Never connects to Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1); export PATH="$BIN:$PATH"
DIR=$(mktemp -d); RUN=()
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN=(runuser -u postgres --); fi   # Postgres will not start as root
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${RUN[@]}" "$BIN/initdb" -D "$DIR/db" -U postgres -A trust >/dev/null
"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/db" -w -o "-k $DIR -c listen_addresses='' -c fsync=off" -l "$DIR/log" start >/dev/null
q() { psql -X -q -v ON_ERROR_STOP=1 -h "$DIR" -U postgres "$@"; }
q <<'SQL'
create role anon nologin; create role authenticated nologin; create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key);
-- Supabase gives new tables and functions in public to everyone unless a migration takes them back. Do the same here.
alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant all on functions to anon, authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
SQL
PGOPTIONS='-c client_min_messages=warning' q -f supabase/migrations/20261106050504_create_oriel_user_workspaces.sql
q -c "insert into public.oriel_user_workspaces (user_id, workspace) values ('00000000-0000-0000-0000-00000000000b', '{\"version\":1,\"storage\":{\"phivos-desk-v2\":\"kept\"}}')"
before=$(pg_dump -h "$DIR" -U postgres | grep -v '^\\')
q -f supabase/expansion/001_multi_profession.sql
{ for n in medicine dentistry; do printf "\\set %s \`cat pathways/data/%s.json\`\n" "$n" "$n"; done; printf '\\set sample `cat pathways/data/medicine-sample.json`\n'; cat supabase/expansion/test.sql; } > "$DIR/run.sql"
# On a machine that has built the held releases, check that they load too.
for f in pathways/data/held/*-20*.json; do [ -e "$f" ] && printf "\\\\set held \`cat %s\`\nselect pg_temp.is((select count(*) from (select atlas_private.load_release(:'held'::jsonb)) x), 1, 'loads %s');\n" "$f" "$(basename "$f")" >> "$DIR/run.sql"; done || true
q -A -t -f "$DIR/run.sql" 2>&1 | sed -n 's/^.*NOTICE:  //p; /ERROR/p'; test "${PIPESTATUS[0]}" = 0
# 002 on top of 001: undo it straight away, then again after a full round of tests.
U=supabase/expansion/002_platform_model.sql; D=supabase/expansion/002_platform_model_down.sql
sed 's/--.*//' "$U" "$D" | grep -nE 'oriel_user_workspaces|atlas_member_|storage\.|auth\.' | grep -vE 'auth\.users \(id\)|\(select auth\.uid\(\)\)' && { echo "ERROR: 002 uses something outside its limits"; exit 1; }
echo "ok   002 uses no pharmacy, member or storage table, and only the account id from auth"
schema() { pg_dump -h "$DIR" -U postgres --schema-only | grep -v '^\\'; }   # in order, so a rule on the wrong table is caught
rows() { pg_dump -h "$DIR" -U postgres --data-only | grep -v '^\\' | sort; }     # sorted, because an update moves a row
schema1=$(schema); rows1=$(rows)
same() { diff <(echo "$schema1") <(echo "$(schema)") && diff <(echo "$rows1") <(echo "$(rows)"); }
q -f "$U"; q -f "$D"
same || exit 1; echo "ok   undoing 002 straight away leaves 001 and its data exactly as they were"
q -f "$U"
{ for n in medicine dentistry; do printf "\\set %s \`cat pathways/data/%s.json\`\n" "$n" "$n"; done; printf '\\set sample `cat pathways/data/medicine-sample.json`\n'; cat supabase/expansion/test_platform.sql; } > "$DIR/platform.sql"
# Every staging release must load too, under a test id so that it can be removed. Fictional ones are refused, as they should be.
for f in pathways/staging/*.json; do
  case "$f" in */index.json|*/review.json|*'*'*) continue;; esac; if grep -qE '"dataStatus": ?"fictional"' "$f"; then continue; fi
  printf "\\set staging \`cat %s\`\nselect pg_temp.is((select count(*) from (select atlas_private.load_platform(jsonb_set(:'staging'::jsonb #- '{release,supersedes}', '{release,id}', '\"test-staging\"'))) x), 1, 'loads staging/%s');\n" "$f" "$(basename "$f")" >> "$DIR/platform.sql"
done
q -A -t -f "$DIR/platform.sql" 2>&1 | sed -n 's/^.*NOTICE:  //p; /ERROR/p'; test "${PIPESTATUS[0]}" = 0
q -f "$D" 2>&1 | sed 's/^.*NOTICE:  /     /'; test "${PIPESTATUS[0]}" = 0
q -c "delete from public.programme_groups where release_id like 'test-%'" -c "delete from public.data_releases where id like 'test-%'"   # groups first: 001 alone cannot delete a release with programmes
q -c "delete from public.recruitment_cycles c where not exists (select 1 from public.data_releases r where r.cycle_id = c.id)"
same || exit 1; echo "ok   undoing 002 after use leaves 001 and its data exactly as they were"
PGOPTIONS='-c client_min_messages=warning' q -c "insert into auth.users values ('00000000-0000-0000-0000-00000000000a')" -f supabase/expansion/001_multi_profession_down.sql
after=$(pg_dump -h "$DIR" -U postgres | grep -v '^\\')
diff <(sort <<<"$before") <(sort <<<"$after") && echo "ok   undoing it leaves the database exactly as it was"
