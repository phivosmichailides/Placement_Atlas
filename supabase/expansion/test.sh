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
outside() { sed -E 's/--.*//; s/auth\.users \(id\)|\(select auth\.uid\(\)\)//g' "$@" | grep -nE 'oriel_user_workspaces|atlas_member_|storage\.|auth\.'; }   # the two allowed phrases go, not the lines they are on
outside <<<'delete from storage.objects where owner = (select auth.uid());' >/dev/null || { echo "ERROR: the check on what 002 uses does not work"; exit 1; }
outside "$U" "$D" && { echo "ERROR: 002 uses something outside its limits"; exit 1; }
echo "ok   002 uses no pharmacy, member or storage table, and only the account id from auth"
schema() { pg_dump -h "$DIR" -U postgres --schema-only | grep -v '^\\'; }   # in order, so a rule on the wrong table is caught
rows() { pg_dump -h "$DIR" -U postgres --data-only | grep -v '^\\' | sort; }     # sorted, because an update moves a row
schema1=$(schema); rows1=$(rows)
same() { diff <(echo "$schema1") <(echo "$(schema)") && diff <(echo "$rows1") <(echo "$(rows)"); }
# Rows that 001 accepts and 002 cannot. In a copy, so that the real run starts clean.
"$BIN/createdb" -h "$DIR" -U postgres -T postgres spoiled
psql -X -q -v ON_ERROR_STOP=1 -h "$DIR" -U postgres spoiled <<'SQL'
insert into public.data_releases (id, profession, cycle_id, title, scope, data_status, state, published_at) values ('dentistry-2027-schemes', 'dentistry', 'dft:2027', 't', 's', 'confirmed', 'published', now()), ('test-spoiled', 'dentistry', 'dft:2027', 't', 's', 'confirmed', 'draft', null);
insert into public.data_sources values ('test-spoiled', 's', 't', 'p', 'u', 'c', 'l', '2026-12-01', repeat('0', 64));
insert into public.timeline_events (release_id, id, title, stage, ends, status, src) values ('test-spoiled', 'loose', 't', 's', 'TBC', 'confirmed', 's'), ('test-spoiled', 'impossible', 't', 's', '2027-02-30', 'confirmed', 's');
insert into public.dental_practices (release_id, id, name, lat, lng, src) values ('test-spoiled', 'half', 'n', 52, null, 's'), ('test-spoiled', 'abroad', 'n', 40, 0, 's'), ('test-spoiled', 'fine', 'n', 52, 0, 's');
insert into public.scheme_practices (release_id, scheme_id, practice_id, cycle, status, src) values ('test-spoiled', 'x', 'fine', '2027', 'general', 'nowhere');
SQL
said=$(psql -X -q -v ON_ERROR_STOP=1 -h "$DIR" -U postgres spoiled -f "$U" 2>&1) && { echo "ERROR: 002 was applied over rows it cannot hold"; exit 1; }
for part in 'den-2027-schemes, dentistry-2027-schemes are both published' 'date loose: not a UK date' 'date impossible:' 'practice half:' 'practice abroad:' 'scheme practice fine: nowhere'; do
  grep -qF "$part" <<<"$said" || { echo "ERROR: 002 did not name '$part' when it refused: $said"; exit 1; }
done
echo "ok   002 refuses to start over rows it cannot hold, and names every one of them"
"$BIN/dropdb" -h "$DIR" -U postgres spoiled
q -f "$U"; q -f "$D"
same || exit 1; echo "ok   undoing 002 straight away leaves 001 and its data exactly as they were"
q -f "$U"
{ for n in medicine dentistry; do printf "\\set %s \`cat pathways/data/%s.json\`\n" "$n" "$n"; done; printf '\\set sample `cat pathways/data/medicine-sample.json`\n'; cat supabase/expansion/test_platform.sql; } > "$DIR/platform.sql"
# Every staging release must load too, under a test id so that it can be removed. Fictional ones are refused, as they should be.
for f in pathways/staging/*.json; do
  case "$f" in */index.json|*/review.json|*'*'*) continue;; esac; if grep -qE '"dataStatus": ?"fictional"' "$f"; then continue; fi
  printf "\\set staging \`cat %s\`\nselect pg_temp.is((select count(*) from (select atlas_private.load_platform(jsonb_set(:'staging'::jsonb #- '{release,supersedes}', '{release,id}', '\"test-staging\"'))) x), 1, 'loads staging/%s');\n" "$f" "$(basename "$f")" >> "$DIR/platform.sql"
  # Its committed reports load too, in the form that to_database.py gives them.
  id=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["release"]["id"])' "$f"); reports=scripts/pathways/reports/$id
  if [ -e "$reports.quality.json" ]; then
    printf "\\set quality \`cat %s\`\n" "$reports.quality.json" >> "$DIR/platform.sql"
    if [ -e "$reports.lineage.json" ]; then printf "\\set lineage \`cat %s\`\n" "$reports.lineage.json"; else printf '\\set lineage {"changes":[]}\n'; fi >> "$DIR/platform.sql"
    printf "select pg_temp.reports_load(:'lineage'::jsonb, :'quality'::jsonb, 'loads the reports of %s');\n" "$id" >> "$DIR/platform.sql"
  fi
done
q -A -t -f "$DIR/platform.sql" 2>&1 | sed -n '/truncate cascades/d; s/^.*NOTICE:  //p; /ERROR/p'; test "${PIPESTATUS[0]}" = 0
# A profession with no tables of its own fits too: the whole pharmacy catalogue, built in the temporary folder and never in the repository.
# Its source is given as on hold, so it loads as a draft and cannot be published.
python3 - "$DIR" > "$DIR/pharmacy.sql" <<'PY'
import json, sys; sys.path.insert(0, "scripts/pathways")
import validate
from common import dump
from pathlib import Path
from ingest import pharmacy, to_database
licence, reuse, out = "none-stated", "hold", Path(sys.argv[1], "pharmacy.json")
assert not pharmacy.inside_repository(out)
data, line = pharmacy.build(licence, reuse); dump(out, data)
# The export is in no register, because the pharmacy app has its own rules. Register it for this run only, as tests/pathways/test_pharmacy.py does.
source = data["sources"][pharmacy.SOURCE]
validate.SOURCES = to_database.SOURCES = {pharmacy.SOURCE: pharmacy.registration(licence, reuse)}
validate.copies = lambda *_: [{"from": source["retrieved"], "to": source["retrieved"], "sha256": source["sha256"]}]
print(to_database.script(to_database.read_json(out), json.loads(line.write(data["release"]["id"], out.parent).read_text("utf-8")), pharmacy.checked(data, licence, reuse), held=True))
PY
q -A -t -f "$DIR/pharmacy.sql" >/dev/null
ask() { q -A -t -c "$1"; }
P="release_id = 'pha-oriel-2027'"
holds() { [ "$(ask "$2")" = "$3" ] || { echo "ERROR: the pharmacy catalogue: $1 (got $(ask "$2"), wanted $3)"; exit 1; }; echo "ok   the pharmacy catalogue: $1"; }
holds "4,064 programmes load, in the 12 regions" "select count(*) || ' ' || count(distinct region_id) from public.catalogue_items where $P" "4064 12"
holds "each has its rotations, and 52 weeks of them" "select sum(n) || ' ' || count(*) || ' ' || min(w) || ' ' || max(w) from (select count(*) n, sum(weeks)::int w from public.item_rotations where $P group by item_id) x" "5716 4064 52 52"
holds "each has its pay, in the published range" "select count(distinct item_id) || ' ' || min(amount)::int || ' ' || max(amount)::int from public.compensation where $P" "4064 23132 38488"
holds "each has its hours, in the published range" "select count(distinct item_id) || ' ' || min(weekly)::int || ' ' || max(weekly)::int from public.working_hours where $P" "4064 35 45"
holds "each has its sponsorship rule, yes or no as published" "select string_agg(value || ' ' || n, ' ' order by value) from (select value, count(*) n from public.eligibility_rules where $P and rule = 'skilled-worker-sponsorship' group by value) x" "no 3187 yes 877"
holds "64 programmes published with 0 places still have 0, and none is empty" "select count(*) filter (where places = 0) || ' ' || count(*) filter (where places is null) from public.catalogue_items where $P" "64 0"
holds "visitors see none of the draft" "set role anon; select count(*) from public.catalogue_items where $P" 0
said=$(q -c "select atlas_private.publish_release('pha-oriel-2027')" 2>&1) && { echo "ERROR: the pharmacy catalogue was published with its source on hold"; exit 1; }
grep -q 'on hold' <<<"$said" || { echo "ERROR: the pharmacy catalogue was refused for another reason: $said"; exit 1; }
holds "it cannot be published while its source is on hold" "select state from public.data_releases where id = 'pha-oriel-2027'" draft
q -c "delete from public.data_releases where id = 'pha-oriel-2027'"
holds "and the draft can be thrown away whole" "select (select count(*) from public.catalogue_items where $P) + (select count(*) from public.item_rotations where $P)" 0
# Two sessions at once. The first holds its change open for a moment while the second tries.
B="set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b'; set role authenticated;"
together() { q -c "$1" -c "begin" -c "$2" -c "select pg_sleep(0.8)" -c "commit" >/dev/null 2>&1 & sleep 0.3; q -A -t -c "$1" -c "$3" 2>&1 | grep . || true; wait; }
search() { echo "insert into public.user_saved_searches (user_id, profession, cycle_id, name, query) select '00000000-0000-0000-0000-00000000000b', 'pharmacy', 'race', 's' || i, 'q' from generate_series($1, $2) i"; }
left=$(ask "select 200 - count(*) from public.user_saved_searches where user_id = '00000000-0000-0000-0000-00000000000b'")
q -c "$B" -c "$(search 1 $((left - 1)))"
together "$B" "$(search 1001 1001)" "$(search 1002 1002)" | grep -q 'at most' && [ "$(ask "select count(*) from public.user_saved_searches where user_id = '00000000-0000-0000-0000-00000000000b'")" = 200 ] || { echo "ERROR: two saves at once went over the limit"; exit 1; }
echo "ok   two saves at once cannot go over a limit together"
together "$B" "select public.save_ranking('pharmacy', 'race', 'l', '[{\"item\": \"first\"}]', 0)" "select public.save_ranking('pharmacy', 'race', 'l', '[{\"item\": \"second\"}]', 0)" | grep -q 'another device' && [ "$(ask "select string_agg(item_ref, ' ') from public.user_ranking_items where cycle_id = 'race'")" = first ] || { echo "ERROR: two devices saved over each other"; exit 1; }
echo "ok   when two devices save one ranking at once, the first is kept and the second is told"
together "set role postgres" "insert into public.specialties values ('test-race', 'late', 'Late')" "select atlas_private.publish_release('test-race')" >/dev/null
[ "$(ask "select row_counts ->> 'specialties' from atlas_private.release_log where release_id = 'test-race' and action = 'published'")" = 2 ] || { echo "ERROR: a release was published while a change to it was still open"; exit 1; }
echo "ok   publishing waits for a change to the draft that is still open"
q -f "$D" 2>&1 | sed 's/^.*NOTICE:  /     /'; test "${PIPESTATUS[0]}" = 0
# The undo left a note of the slots that an id does not give. A second apply uses it, and a second undo writes it again.
notes() { ask "select string_agg(concat_ws(' ', release_id, subject, detail), ', ' order by release_id) from atlas_private.review_queue where kind = 'slot'"; }
first=$(notes); q -f "$U"
[ "$(ask "select slot || ' ' || supersedes from public.data_releases where id = 'test-correction'")" = 'test-training:9001:programmes test-pharmacy-9001-programmes' ] && [ -z "$(notes)" ] || { echo "ERROR: a second apply lost the slot of a correction"; exit 1; }
echo "ok   after an undo and a second apply, a correction still has the slot of the release it replaced"
q -f "$D" >/dev/null 2>&1; [ -n "$first" ] && [ "$(notes)" = "$first" ] || { echo "ERROR: a second undo did not leave the same notes"; exit 1; }
q -c "delete from public.programme_groups where release_id like 'test-%'" -c "delete from public.data_releases where id like 'test-%'"   # groups first: 001 alone cannot delete a release with programmes
q -c "delete from atlas_private.review_queue where kind = 'slot'" -c "alter table atlas_private.review_queue alter column id restart"
q -c "delete from public.recruitment_cycles c where not exists (select 1 from public.data_releases r where r.cycle_id = c.id)"
same || exit 1; echo "ok   undoing 002 after use leaves 001 and its data exactly as they were"
PGOPTIONS='-c client_min_messages=warning' q -c "insert into auth.users values ('00000000-0000-0000-0000-00000000000a')" -f supabase/expansion/001_multi_profession_down.sql
after=$(pg_dump -h "$DIR" -U postgres | grep -v '^\\')
diff <(sort <<<"$before") <(sort <<<"$after") && echo "ok   undoing it leaves the database exactly as it was"
