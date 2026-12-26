# 10. Production review, migration plan and rollback plan

Written 25 December 2026.

**Nothing was changed on the live Supabase project by this sprint.** It was read once, at 10:35 UTC. The two SQL files described here have never been applied to it.

"Run today" means that the figure was measured for this document. "From the engineers" means that it was measured by the person who wrote that part, and not repeated.

## A. Who can read and write what

### The live tables

Read on 25 December. "Visitor" is someone who is not signed in.

| Table | Visitor | Signed-in person | Row level security |
| --- | --- | --- | --- |
| `oriel_user_workspaces` (pharmacy choices) | Nothing | Read, add, change and delete their own row | On |
| `atlas_member_profiles` | Nothing | Read, add and change their own row | On |
| `atlas_member_handles` (usernames) | Nothing | Read **every** username row. Add and change their own | On |
| Photo storage, `placement-profile-photos` | Nothing | Read, add, change and delete files in the folder named after their own account | On. Private, 1 MiB at most, webp pictures only |

Every rule compares the account id once for each query, which is the fast way to write it. The security adviser gave one warning, about passwords (section B). The performance adviser gave none.

Things to know. None was changed.

| Finding | Does it matter? | What could be done |
| --- | --- | --- |
| Any signed-in person can read all usernames, with the account id beside each | A little. It exists for the "is this username free?" check | A function that answers only yes or no |
| Profiles and usernames have no rule for deleting | Not today. Both go when the account is deleted | Nothing needed |
| The pharmacy workspace has no size limit | A signed-in person could store a very large record | Add a limit, after checking the size of the largest one |
| Trigger functions can be run by visitors, on paper | No. The database refuses to run a trigger function directly | Nothing needed |

These are pharmacy's tables, so they belong to the session that looks after pharmacy.

### The staged tables

After both files there would be 41 new tables that the web can reach, 18 from the first and 23 from the second, and 2 private ones. This was read from a temporary database today.

| Group | Tables | Visitor | Signed-in person |
| --- | --- | --- | --- |
| Lists and facts | 16 from the first file, 18 from the second | Read, only if the profession is open to them and the release is published | The same. An invited person can also read a profession in beta |
| Of those: `professions`, `countries` | | Read all rows | Read all rows |
| Invitations | `beta_access` | Nothing | Read their own. Nobody can invite themselves |
| Saved choices | `profession_workspaces` | Nothing | Read and delete their own. Add and change only while the profession is open to them |
| Saved choices | `user_preferences`, `user_shortlist_items`, `user_rankings`, `user_saved_searches` | Nothing | The same |
| Options in a ranking | `user_ranking_items` | Nothing | The same, but only by saving the whole ranking |
| Private | `atlas_private.review_queue`, `atlas_private.release_log` | Nothing | Nothing |

Nobody can change a list or a fact from the website. A signed-in person can call five functions: four that save or export, and one that says whether a profession is open to them. A visitor can call only the last one.

`professions` is public, so anyone can see that medicine and dentistry exist and whether they are off, in beta or on.

### What the database reviews found

Two reviewers, who had not written it, tried to break the second file. Their findings were confirmed and fixed by the engineer who wrote it, and the tests for them are in `test.sh`, which passes today.

| Found | What was done |
| --- | --- |
| One account could store without limit, and exporting it then used about 1 GB of memory | Limits for each person: 200 rankings, 5,000 options in one, 5,000 saved items, 200 searches, 100 sets of preferences, 10 MB of text in each table |
| Emptying a table went round the lock on published history | Refused on every table that belongs to a release |
| A draft set the entry year of a cycle for good, even if it was wrong | The year reaches the cycle only when the release is published |
| Loading a draft showed a visitor that a new cycle existed | A cycle shows only when one of its releases is published |
| Ranking options could be changed without other devices noticing | Refused. A ranking is saved whole |
| A workspace could still be changed after an invitation ended | Refused. The person can still read and delete it |
| A new pathway never got its proper name | Fixed |
| Some dates and figures were changed silently on the way in | Refused unless they can be stored exactly as written |
| The second file could stop half way over odd rows, with an unclear message | It checks first, names every bad row and changes nothing |
| An undo followed by a second apply forgot which release replaced which | The undo leaves a note, and the second apply reads it |
| A new profession could not have a workspace | Fixed |
| Unclear messages when publishing | Reworded. Publishing nothing is now an error |
| Several tests passed with the rule taken out | Rewritten. The engineer then removed 41 rules one at a time, and each is now caught. One thing is still untested: two people replacing the same release at the same moment |

**Left as they are, on purpose:**

- A person can change their own workspace row without saying which copy it was based on. The website must use the `save_workspace` function, which does check.
- If someone deletes a ranking and makes it again, its count starts at 1 again. An old device could then save over it. The website should save an empty ranking instead of deleting it.

## B. Sign-in settings: for the owner to check

These are in the Supabase dashboard, under Authentication. They were not changed, and only the first has been seen.

- [ ] **Leaked-password protection is off**, by the security adviser on 25 December. Switching it on refuses passwords known to have been stolen elsewhere. Check whether your plan includes it.
- [ ] The minimum password length is one you are content with.
- [ ] The only return addresses are the live site and any you still use for testing.
- [ ] The list of people who can open the Supabase project is right, and each uses two-step sign-in.

## C. Keeping people and professions apart

| Between | How | What the tests prove |
| --- | --- | --- |
| Two people, in the staged database | Row level security on every table | One person cannot read, change, delete or add to another's rows, in each of the five new tables. An export holds only the person's own rows. Two devices that save at once cannot overwrite each other |
| A visitor and saved choices | No rights at all | A visitor is refused in each of the five tables |
| Medicine and dentistry, on the device | A separate record for each | Neither page reads the other's record. A backup from one is refused by the other |
| Medicine and dentistry, in the database | Every release and saved row names its profession | An invitation to one does not open the other. A medicine rule in a dentistry file is refused |
| Pharmacy and the rest, on the device | Separate names for everything saved | Using and deleting medicine leaves pharmacy's saved data as it was |
| Pharmacy and the rest, in the database | The staged files never name pharmacy's table | The table is the same before and after |
| Real and made-up data | Made-up data has its own lists, and the database refuses it | A sample cannot enter a real ranking, comparison or saved list |
| Pharmacy as a list | Its catalogue was loaded into a temporary database today | 4,064 programmes, 5,716 rotations, and pay, hours and a sponsorship rule for each. It loaded as a draft, visitors saw nothing, and publishing was refused |

The device records are not protected from someone who uses the same browser. The privacy page says so.

## D. Speed

Measured on the build machine, which is faster than most phones. **No phone was timed.**

| What | Time | Where it comes from |
| --- | --- | --- |
| Put 4,000 programmes in order | 50 ms | Run today, in Node |
| The same, with every explanation | 78 ms | Run today, in Node |
| 10,000 programmes with every explanation | 228 ms. The test fails above 1,500 ms | Run today, in Node |
| Redraw Explore with 1,000 programmes from a loaded file | 92 to 176 ms | Run today, in Chromium |
| Redraw Explore with 4,000 | 226 to 310 ms | Run today, in Chromium |
| One decision in One at a time, with 4,000 | 76 to 90 ms | Run today, in Chromium |
| "What would change your top choice", 400 options | 51 ms | Run today, in Node |
| The same, 3,000 options | 222 ms. Above 1,000 it waits for a button | Run today, in Node |
| Load the whole pharmacy catalogue into the database | 2.6 seconds, and 4.2 to load it again | Run today, temporary Postgres 16 |
| Save a ranking of 5,000 options | 0.15 seconds the first time, 0.18 to replace it | Run today, the same |
| The same save in a nearly full account | 0.28 seconds | From the engineers |
| Export a nearly full account, 30 MB | About 0.8 seconds | From the engineers |

**Known waste.** Explore works out every match more than once each time it is drawn: once for the list, once to decide whether to offer a map, and once more if the map is open. It is quick enough with the numbers above. It is the first thing to fix if a real list feels slow on a phone.

## E. Accessibility

**Checked automatically**, with axe, against WCAG 2.2 level AA and its good-practice rules. No faults were found. Each screen was also checked for anything wider than the window.

| Which screens | How many | In what |
| --- | --- | --- |
| Without staging | 16 | Phone and desktop, each in light and dark |
| With staging | 41 | The same four, a 320-pixel window, and a stand-in for 200% zoom |
| With staging, real unpublished files, and every folded part open | 23 | The same six |

**Checked with a keyboard, by the browser tests:** filters, saving, One at a time, guided set-up, ticking dates, and where the focus goes after something is removed. Messages for screen readers are checked as text.

**Checked by eye:** the 28 pictures in [screenshots.md](screenshots.md), and others by the engineers as they worked.

**Not tested:**

- Real phones, of either kind.
- Safari, on any device. Firefox.
- A real screen reader, with or without a person who uses one.
- Real browser zoom. 200% was tested as a window half as wide with twice the detail.
- A real swipe. Touch was imitated.

Automatic checks find only some problems. These need doing by hand before the pages open to everyone.

## F. Phones and narrow windows

- Every page fits at 320, 360 and 390 pixels wide without scrolling sideways. Wide tables scroll inside their own box.
- In One at a time the three buttons stay at the bottom of the screen, and the next card starts at the top.
- A swipe is only a short way to press a button. Swiping left means Later, not Hide, so a slip hides nothing.
- The tabs scroll sideways on a phone. The current one is always brought into view.

## G. Saved copies of pages, and how a correction arrives

| File | How long an old copy can last |
| --- | --- |
| The page itself | About ten minutes, at the site's delivery network. The offline worker asks for a new one on each visit |
| Code, styles and published data | Browsers keep them for up to four hours, but it does not matter. Each address ends in a version, and a new release has a new version |
| Staging data | No version, so about ten minutes at the delivery network. The browser asks again on every visit |

- **The version** is written by `stamp.py`. A test fails if a file changes and the version does not.
- **The offline worker** looks to the network first, and uses its saved copy only when there is no connection. It will not install itself beside a page from another version.
- **Staging data is never given a version or kept offline.** It may be wrong and it is not for real use. A version would mean a new release of the whole site for each correction. A saved copy could go on showing a date after it had been withdrawn. A test checks that the worker never keeps it.

## H. When something goes wrong

All of these are tested, in Chromium.

| What happens | What the person sees |
| --- | --- |
| The browser's storage is full or blocked | The page works for the visit and says that it cannot save |
| A saved record is damaged | It starts again empty, keeps the damaged copy aside, and says so |
| The staging data is missing or cannot be read | It is left out. The published pages carry on, and the bar says so |
| One staging row would break a page | The page is drawn again without the staging data. If that was not the cause, the data goes back and is not blamed |
| Half a position on a map | That release is left out. One bad point never takes the others off the map |
| A postcode lookup is slow or fails | Nothing else waits for it. A late answer cannot bring back something deleted |
| A loaded file cannot be read | The page says what is wrong. Nothing already saved is touched |
| Two tabs are open | A deletion in one is not undone by the other, even if one tab has an older version of the page |
| No connection | The pages open from the saved copy. Staging data is not there, and the bar says so |
| The phone app refuses a reminder | The page says that none was set and offers a calendar file. Tested with an imitation of the app, not a phone |

## I. The migration plan

**None of this has been done.** It is needed only when people can sign in to medicine or dentistry.

You need the free Postgres tools, `psql`, `pg_dump` and `pg_restore`. Their version must be the same as the live database or newer. The dashboard shows that version under the project's settings.

**The database password is typed when a command asks for it.** Never put it in a file here, in a command, in a chat, or in a message to an AI session.

The backup, restore, apply, publish and undo commands below were tried today, in order, on a temporary database with the live migrations and invented people. They have not been tried on Supabase.

### 1. Back up, and prove that the backup works (the owner's step)

In the dashboard, press Connect and find the host and user for the "session pooler". Put them in place of the capital letters:

```bash
export PGHOST=HOST PGPORT=5432 PGUSER=USER PGDATABASE=postgres
```

Make a folder outside this repository, and save the backup in it:

```bash
mkdir -p ~/placement-atlas-backups
```

```bash
pg_dump --format=custom --schema=public --schema=auth --file="$HOME/placement-atlas-backups/before-001.dump"
```

This file holds people's saved choices and account details. Keep it private, and delete it when it is no longer needed. **It does not hold the profile photos.** Those are files, and nothing in this plan touches them.

A backup that has never been restored is only a hope. Restore it into an empty database on your own computer, in a second terminal window where the line starting `export` has not been run. Your computer needs Postgres running.

```bash
createdb atlas_restore
```

```bash
psql -d atlas_restore -c 'create role anon; create role authenticated; create role service_role;' -c 'drop schema public'
```

```bash
pg_restore --no-owner --no-privileges --dbname=atlas_restore "$HOME/placement-atlas-backups/before-001.dump"
```

Messages about roles or extensions that only Supabase has can be ignored. The proof is step 2: the three fingerprints must be the same in the copy.

### 2. Take the fingerprints

A fingerprint is one short code for a whole table. It shows whether anything has changed without showing what anyone saved. Save this as `fingerprints.sql`, outside the repository:

```sql
set timezone = 'UTC';
select 'workspaces' as saved, count(*) as rows, md5(coalesce(string_agg(md5(t::text), '' order by t.user_id), '')) as fingerprint from public.oriel_user_workspaces t
union all
select 'profiles', count(*), md5(coalesce(string_agg(md5(t::text), '' order by t.user_id), '')) from public.atlas_member_profiles t
union all
select 'usernames', count(*), md5(coalesce(string_agg(md5(t::text), '' order by t.user_id), '')) from public.atlas_member_handles t;
```

Run it on the live database:

```bash
psql -f fingerprints.sql
```

Run it on the restored copy, in the second window:

```bash
psql -d atlas_restore -f fingerprints.sql
```

They must match, unless someone saved between the backup and the query. If they do not, take both again straight after each other.

Compare only with fingerprints taken by this same query. The three in [12-sprint-log.md](12-sprint-log.md) were taken this morning, and the exact wording of that query was not kept, so they may not match.

### 3. Make somewhere to practise

Either a new Supabase project, or a Supabase branch of the live one. **A branch costs money for every hour it exists, and needs the owner's yes.** Look at the price first. Delete it afterwards.

A new project does not have the pharmacy tables. That is fine: neither file uses them. Set `PGHOST` and `PGUSER` to the practice project in a new terminal window.

### 4. Apply both files there, in this order

```bash
psql -v ON_ERROR_STOP=1 -f supabase/expansion/001_multi_profession.sql
```

```bash
psql -v ON_ERROR_STOP=1 -f supabase/expansion/002_platform_model.sql
```

Each file is all or nothing. If one fails, the database is as it was.

### 5. Run Supabase's advisers

In the dashboard, open Advisors and read Security and Performance. Two notes are expected and harmless: two private tables have security on and no rule, and many indexes have not been used yet. Anything else needs looking at before going on.

### 6. Load one release, publish it, and look at it as a visitor

Make the script. This only writes a file:

```bash
python3 scripts/pathways/ingest/to_database.py pathways/data/medicine.json > release.sql
```

```bash
psql -v ON_ERROR_STOP=1 -f release.sql
```

It is now a draft that nobody can see. Publish it:

```bash
psql -c "select atlas_private.publish_release('med-ukfp-2027-schools')"
```

Look as a visitor. While medicine is off, this must say 0:

```bash
psql -c "set role anon" -c "select count(*) from public.foundation_schools"
```

**On the practice project only**, open medicine and look again. It must say 18:

```bash
psql -c "update public.professions set access = 'on' where id = 'medicine'" -c "set role anon" -c "select count(*) from public.foundation_schools"
```

Also check here, because no test could: a save from an old device should come back to a web page as error 409, with the code `PT409`.

### 7. Practise the undo

Run both undo files on the practice project (section J). Then apply both again.

### 8. The live project, in a quiet hour

1. Take a fresh backup (step 1).
2. Take the fingerprints (step 2).
3. Apply 001, then 002 (step 4). **Leave medicine and dentistry `off`.** They start off.
4. Take the fingerprints again straight away. They must be the same.
5. Run the advisers.
6. Open the pharmacy site, sign in, and check that a saved shortlist is there.

If a fingerprint differs, find out first whether somebody saved in those few minutes. If nobody did, undo it (section J).

Load a release only after that. Opening a profession to people is a separate decision.

### 9. Only now, record the two files

Supabase keeps a list of the changes made to a project. The folder `supabase/migrations/` has to say the same.

**Why not put them there first?** A file in that folder can be run on the live project automatically, as soon as it is merged. Someone could then change the live database by pressing Merge, with no backup and nobody watching.

`psql` and the dashboard's SQL editor do not add to that list. After using them, do this:

1. Copy each file into `supabase/migrations/`, named with the date and time it was applied and its name, for example `20270401103000_multi_profession.sql`. Do not change what is in it.
2. Tell Supabase that it has already been applied, once for each file, with its number:

```bash
supabase migration repair --status applied 20270401103000
```

3. Check that both lists agree before anyone merges:

```bash
supabase migration list
```

If a Supabase tool that records changes was used instead, it chose the number. Use that number for the file's name, and leave out the repair. These three points come from how Supabase's tools are meant to work. They were not tried. Practise them too.

This changes a folder outside the expansion, so it is a pull request of its own, by the session that owns the live database.

### 10. Before anyone can sign in to medicine or dentistry

Update section 10 of the privacy page, the account export and the account deletion words. Section 10 promises this.

## J. The rollback plan

### The website

Revert the merge on GitHub, on a branch, and run this before merging the revert:

```bash
python3 scripts/pathways/stamp.py
```

It gives the older files a new version. Without it, some browsers could keep the newer files under the older address for a while.

- **What people see:** the older pages, within about ten minutes, on their next visit. The offline worker asks for the page each time, and replaces its saved copy when the version changes.
- **What stays on their device:** things saved by the newer features, under `atlas-pathways-x1:medicine` and `atlas-pathways-x1:dentistry`. The older pages do not read them. They do no harm, and they are used again if the newer pages come back. One warning: the older pages' "Delete everything" does not remove them. If the newer pages return, they notice and delete them.

To close one profession without undoing anything else, see [06-launch.md](06-launch.md#testing-by-invite-link).

### One staging dataset

1. Take its builder out of `BUILDERS` in `scripts/pathways/ingest/research_csv.py`.
2. Run the builder script. It writes `pathways/staging/index.json` without that release:

```bash
python3 scripts/pathways/ingest/research_csv.py
```

3. Delete its file in `pathways/staging/`, and its reports in `scripts/pathways/reports/`.
4. Write the reports again:

```bash
python3 scripts/pathways/ingest/quality.py --write
```

Tried today in a copy: the release checks then pass, but some tests name each of the five datasets, and have to be changed too. In an emergency, taking the row out of `index.json` alone is enough for the page. It takes effect within about ten minutes, and the checks will complain until the rest is done.

### The database, before anybody has saved anything

The newer file first:

```bash
psql -v ON_ERROR_STOP=1 -f supabase/expansion/002_platform_model_down.sql
```

```bash
psql -v ON_ERROR_STOP=1 -f supabase/expansion/001_multi_profession_down.sql
```

Then take the fingerprints. If the files had been recorded, mark both as undone, or the lists will disagree:

```bash
supabase migration repair --status reverted 20270401103000
```

`test.sh` proves this every time it runs:

- Undoing 002 straight away leaves 001 and its data exactly as they were.
- Undoing it after full use does too, apart from what its first lines say it deletes.
- Undoing both leaves the whole database exactly as it was, the pharmacy table included.

### The database, after people have saved

**Export first.** This saves what people did, as a file only the owner should hold:

```bash
pg_dump --format=custom --data-only --table='public.user_*' --table=public.profession_workspaces --table=public.beta_access --file="$HOME/placement-atlas-backups/people-before-undo.dump"
```

Then run the same two files. They delete:

| File | Deletes |
| --- | --- |
| `002_platform_model_down.sql` | Everyone's preferences, saved lists, rankings and saved searches. The general catalogue, the source history and the log of releases. Any release with a source that has no fingerprint, and it names each one. Any profession other than the first three, with all its data |
| `001_multi_profession_down.sql` | Everyone's medicine and dentistry workspaces and invitations, and all medicine and dentistry lists |

Each file says this in its first lines. Neither touches pharmacy's saved choices, profiles, usernames or photos.

If only the lists are wrong, do not undo anything. Withdraw the release, or load a correction. See [03-database.md](03-database.md#correcting-a-published-release).

### What cannot be undone

- Anything a person saved after the export, once the undo has run.
- Anything someone has already seen, downloaded, printed or shared.
- A calendar file on someone's phone, or a reminder set in the phone app. It keeps the old date until the person removes it or the page next opens in the app.
- A deleted account.
