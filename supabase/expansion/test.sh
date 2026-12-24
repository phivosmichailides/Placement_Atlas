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
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
SQL
PGOPTIONS='-c client_min_messages=warning' q -f supabase/migrations/20261106000000_create_oriel_user_workspaces.sql
q -c "insert into public.oriel_user_workspaces (user_id, workspace) values ('00000000-0000-0000-0000-00000000000b', '{\"version\":1,\"storage\":{\"phivos-desk-v2\":\"kept\"}}')"
before=$(pg_dump -h "$DIR" -U postgres | grep -v '^\\')
q -f supabase/expansion/001_multi_profession.sql
{ for n in medicine dentistry; do printf "\\set %s \`cat pathways/data/%s.json\`\n" "$n" "$n"; done; printf '\\set sample `cat pathways/data/medicine-sample.json`\n'; cat supabase/expansion/test.sql; } > "$DIR/run.sql"
# On a machine that has built the held releases, check that they load too.
for f in pathways/data/held/*-20*.json; do [ -e "$f" ] && printf "\\\\set held \`cat %s\`\nselect pg_temp.is((select count(*) from (select atlas_private.load_release(:'held'::jsonb)) x), 1, 'loads %s');\n" "$f" "$(basename "$f")" >> "$DIR/run.sql"; done || true
q -A -t -f "$DIR/run.sql" 2>&1 | sed -n 's/^.*NOTICE:  //p; /ERROR/p'; test "${PIPESTATUS[0]}" = 0
PGOPTIONS='-c client_min_messages=warning' q -c "insert into auth.users values ('00000000-0000-0000-0000-00000000000a')" -f supabase/expansion/001_multi_profession_down.sql
after=$(pg_dump -h "$DIR" -U postgres | grep -v '^\\')
diff <(sort <<<"$before") <(sort <<<"$after") && echo "ok   undoing it leaves the database exactly as it was"
