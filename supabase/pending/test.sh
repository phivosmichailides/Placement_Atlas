#!/usr/bin/env bash
# Tests the pending SQL on a temporary Postgres that is deleted afterwards. Never connects to Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
DIR=$(mktemp -d); RUN=()
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN=(runuser -u postgres --); fi
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${RUN[@]}" "$BIN/initdb" -D "$DIR/db" -U postgres -A trust >/dev/null 2>&1
"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/db" -w -o "-k $DIR -c listen_addresses='' -c fsync=off" -l "$DIR/log" start >/dev/null
q() { PGOPTIONS='-c client_min_messages=warning' "$BIN/psql" -X -q -A -t -v ON_ERROR_STOP=1 -h "$DIR" -U postgres "$@"; }
is() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3: got '$1'"; exit 1; fi; }
q <<'SQL'
create role anon nologin; create role authenticated nologin; create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
SQL
q -f supabase/migrations/20261106000000_create_oriel_user_workspaces.sql
q -c "insert into public.oriel_user_workspaces (user_id) select id from auth.users"
q -f supabase/pending/delete_my_account.sql
is "$(q -c "set role anon" -c "select public.atlas_delete_my_account()" 2>&1 | grep -c 'permission denied')" 1 'signed out: refused'
is "$(q -c "set role authenticated" -c "select public.atlas_delete_my_account()" 2>&1 | grep -c 'Sign in first')" 1 'no account in the session: refused'
is "$(q -c 'select count(*) from auth.users')" 2 'nothing deleted by refused calls'
q -c "set role authenticated" -c "set request.jwt.claim.sub='00000000-0000-0000-0000-00000000000a'" -c "select public.atlas_delete_my_account()" >/dev/null
is "$(q -c 'select string_agg(right(id::text,1), $$,$$) from auth.users')" b 'only their own account is deleted'
is "$(q -c 'select string_agg(right(user_id::text,1), $$,$$) from public.oriel_user_workspaces')" b 'their saved choices go too, and nobody else’s'
