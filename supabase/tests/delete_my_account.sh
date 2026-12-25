#!/usr/bin/env bash
# Runs every recorded migration on a temporary Postgres, then tests account deletion. The database is deleted afterwards. Never connects to Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
DIR=$(mktemp -d); RUN=()
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN=(runuser -u postgres --); fi
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${RUN[@]}" "$BIN/initdb" -D "$DIR/db" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null 2>&1
"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/db" -w -o "-k $DIR -c listen_addresses='' -c fsync=off" -l "$DIR/log" start >/dev/null
q() { PGOPTIONS='-c client_min_messages=warning' "$BIN/psql" -X -q -A -t -v ON_ERROR_STOP=1 -h "$DIR" -U postgres "$@"; }
is() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3: got '$1'"; exit 1; fi; }
q <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema auth; create schema storage; grant usage on schema auth, storage to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;   -- as on Supabase
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
SQL
for f in supabase/migrations/*.sql; do q -1 -f "$f"; done
as() { local who=$1; shift; q -c "set role authenticated" -c "set request.jwt.claim.sub='00000000-0000-0000-0000-00000000000$who'" "$@" >/dev/null; }
for who in a b; do as $who -c "insert into public.oriel_user_workspaces (user_id) values (auth.uid())" -c "select public.atlas_save_member_profile('Test', 'Person', 'person_$who', '2004-01-01', 'Test University', 'year4')"; done
is "$(q -c "set role anon" -c "select public.atlas_delete_my_account()" 2>&1 | grep -c 'permission denied')" 1 'signed out: refused'
is "$(q -c "set role authenticated" -c "select public.atlas_delete_my_account()" 2>&1 | grep -c 'Sign in first')" 1 'no account in the session: refused'
is "$(q -c 'select count(*) from auth.users')" 2 'nothing deleted by refused calls'
as a -c "select public.atlas_delete_my_account()"
is "$(q -c 'select string_agg(right(id::text,1), $$,$$) from auth.users')" b 'only their own account is deleted'
for t in oriel_user_workspaces atlas_member_profiles atlas_member_handles; do is "$(q -c "select string_agg(right(user_id::text,1), ',') from public.$t")" b "$t: theirs is gone, and nobody else’s"; done
