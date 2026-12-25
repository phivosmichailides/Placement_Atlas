# 12. Sprint log and checkpoints

The newest entry is at the bottom. Each checkpoint is a pushed commit on `claude/zealous-fermat-3ea7qg`, so the work
can be picked up from there if a session ends.

## Checkpoint 0: before any change (25 December 2026)

**Code.** `main` at `38d7b57` when the baseline was taken, `642a6cc` when work began. Either commit restores the
site exactly; nothing in this sprint changes a pharmacy file.

**Live database.** Read only, at 10:35 UTC. Nothing was changed. One minute later the architecture session added the
account deletion function, which is its own work.

| Check | Result |
| --- | --- |
| Tables | `oriel_user_workspaces`, `atlas_member_profiles`, `atlas_member_handles`. Row level security on for all three |
| Rows | 6 accounts, 5 saved workspaces, 3 profiles, 3 usernames, 1 photo |
| Fingerprints | workspaces `8e326524aceda894926f79f1021b5e15`, profiles `99cd4dc4d9c6f3631118159d537e5b37`, usernames `df35a17aaf89a655f6cb5f8042063d76` |
| Security adviser | One warning: leaked-password protection is off |
| Performance adviser | Nothing |

A fingerprint is the MD5 of every row's MD5 in a fixed order. It shows whether saved data has changed without
copying anyone's data out of the database. A query that does this is in [10-production-review.md](10-production-review.md#2-take-the-fingerprints). The exact wording used this morning was not kept, so take fresh ones with that query. A fingerprint changes when a
person saves, so compare it straight before and straight after a migration.

This is not a copy of the data. The project has no copy outside Supabase that this sprint can vouch for, and people's
saved choices do not belong in a public repository. Taking a real backup before the first migration is in the
migration plan, and is the owner's step.

**Tests before any change.**

| Test | Result |
| --- | --- |
| Medicine and dentistry rules and data | 54 of 54 |
| Import pipeline | 13 of 13 |
| Release files | 4 of 4 |
| Database rules, staged file 001 | 32 of 32 |
| Account deletion, pending file | 5 of 5 |
| Medicine and dentistry in a browser, with accessibility | 137 checks |
| Pharmacy unit tests | 123 of 125. The two failures are in `visa-map-regression.test.cjs` and were already recorded |
| Pharmacy asset versions and catalogue snapshot | Pass, 4,064 programmes |
| Pharmacy in a browser, local server | Pass: static pages, map navigation, learning guide, 25 languages on a phone, swipe mode restore, shortlist badge. Fail, as already recorded: `browser-smoke.cjs` (Undo button). Fail here and not caused by this work: `reliable-map-smoke.cjs` (36 of 4,064 map points without a network) |

## Checkpoint 1: the model, the import layer and the match engine

Commit `d86042b`, 25 December 2026, 11:17 UTC. Nothing visible changed.

- **Database:** a second staged SQL file with its undo and tests.
- **Imports:** one description of every table, a quality report for each release, and a record of what is changed on the way in.
- **Match:** the engine with seven areas, must-haves apart from preferences, and an explanation for every result.
- **Phone app:** a written contract. `mobile/` was not touched.

## Checkpoint 2: staging

Commit `6400039`, 12:01 UTC.

- **Staging:** a third level of openness, off for invited testers.
- **Data:** five staging releases, and the pharmacy catalogue in the general shape.
- **Pages:** filters that survive a reload, saved searches, Saved, sharing, and the wider questions.
- **Database:** two reviews and their fixes, limits for each person, and tables for the new facts.
- **Faults fixed in the pages invited testers use:** the skip link; links to one thing on a first visit; preference links in a new tab, and for the right kind of list; a loaded file lost when dentistry was opened; removing a file that had already gone; the colour of the browser's own bar; a saved stage that we do not know; buttons for things that have gone; and a missing figure that read as a small one.

## Checkpoint 3: the remaining features, and three reviews

Finished at about 13:50 UTC. Checkpoints 3 and 4 went in together, as the commit that follows `6400039` on the branch ("Add One at a time, guided set-up, explanations and staging facts").

- **Pages:** One at a time, guided set-up, "Why it is here", the seven areas, and "What would change your top choice".
- **Facts to read:** rent, and last year's dental scheme packs.
- **Dates:** a checklist, calendar reminders, "Remind me" in the phone app, and "Open in maps".
- **Reviews:** other people tried to break the pages, the match and the imports. For the 20 faults they reported in the pages and the match, the code now has a fix, and the fixes were checked by reading the code or by a test that passes today.
- **Imports, after review:** stricter checks on what a release may say about its sources, and more cautious statuses. The rent releases, the STEP dates and three of the six WERO dates are no longer called confirmed.
- **Fixed for everyone, not only at staging:** a programme with no published placements is no longer ruled out by "Must include"; the note about hiding a medicine group no longer states a rule that has not been published for 2027; a hidden practice can always be shown again; one bad point no longer stops a map; and a calendar title cannot add lines of its own.
- **A change of mind:** the dental questions on study day and on how practices are given out had used last year's facts. They no longer do, and are not asked until 2027 facts exist.

## Checkpoint 4: documents and the last connections

In the same commit as checkpoint 3.

- **Database test:** the whole pharmacy catalogue loads into the general tables, and cannot be published.
- **Documents:** 09 and 10 are new. 03, 05, 06, 07, 11, the index and the screenshots were brought up to date.

## Test counts at each checkpoint

Checkpoints 1 and 2 were run again for this table, from a separate copy of each commit.

| Test | 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Rules and data (Node) | 54 | 88 | 148 | 200 | 200 |
| Import pipeline (Python) | 13 | 72 | 117 | 152 | 152 |
| Database | 32 | 206 | 386 | 386 | 395 |
| Browser | 137 | 137 | 258 | 432 | 432 |
| Pharmacy unit tests | 123 of 125 | | | | 123 of 125 |

Every count is of tests that pass. None failed, apart from the pharmacy tests that failed before the sprint. They are named in [05-testing-and-security.md](05-testing-and-security.md).

**Existing files that this sprint changed**, all inside the expansion's own folders: the pages under `pathways/`; `build.py`, `common.py`, `diff_release.py`, `fetch.py`, `validate.py` and `sources.json` under `scripts/pathways/`; the tests under `tests/pathways/`; `supabase/expansion/test.sh`; and two lines in `.github/workflows/pathways.yml`.

## Open, and whose decision

One list, from every report of the sprint. Nothing here stops an invited tester from using the pages as they are today.

### Needs the owner

**To open things**

1. Which staging features and datasets go to invited testers, and when.
2. The privacy page. Section 10 does not name things saved for later, saved searches, decisions, ticked dates, or how much each area counts. It has to before testers get them.
3. The eight Welsh and Northern Irish scheme packs have no confirmed licence. Decide before publishing that dataset.
4. Whether the phone app should include medicine and dentistry at all, and the other questions at the end of [11-native-preparation.md](11-native-preparation.md#open-questions-for-the-owner).
5. When to apply the two SQL files, and whether to pay for a practice branch. Only accounts need them.
6. Leaked-password protection is off in Supabase. See [10-production-review.md](10-production-review.md#b-sign-in-settings-for-the-owner-to-check).

**Choices made by the engineers that you may want to change**

7. Swiping left means Later. Hide has a button and a key only.
8. "Later" does not count as decided. The end page offers to go through those again.
9. Hiding a dental scheme shows the ranking page's sentence: "Rank only schemes you would accept. Leave out any you would turn down." Hiding a practice shows no such words, because none have been agreed.
10. With the two waiting questions gone, dental schemes have only region and preferred length to answer.
11. An older answer of "12 months" becomes "One year, but I would accept two" at staging, which is softer.
12. A filter with several choices shows items with any of them. Medicine "Includes" and dentistry "Mentions" need all of them.
13. A shared search carries the words the person typed.
14. A date that closes with no published time gets reminders at nine in the morning.
15. Each person can keep 10 MB of text in each table, once there are accounts.
16. Rent by dental region is a folded block on the list of schemes. It has no page of its own.

### Needs the research session

1. 28 of the 71 scheme packs match no scheme. Someone who knows them should settle them, for example "Bedfordshire" and "Bedfordshire and Luton".
2. The date of the WERO offers. One official page says 23 to 31 March, another says April.
3. The Welsh academic dates. The picture does not say which posts they are for.
4. The Welsh practice dates of 14 to 16 June 2027 are in the research, but are not marked as checked, so they were left out.
5. A row for rent in the licence table. Today it covers only postcodes for the Office for National Statistics.
6. A second look at how places were matched to rent areas. Nobody else has checked it.
7. New rent figures, due on 20 January 2027.
8. The published titles of the scheme packs, read from each pack.

### Needs the release session

1. Taking both SQL files to the live project, with [the migration plan](10-production-review.md#i-the-migration-plan).
2. The live tables: any signed-in person can read every username, and the pharmacy workspace has no size limit.
3. The phone app: the two checklists in [11-native-preparation.md](11-native-preparation.md#what-the-release-session-would-have-to-change). The app runs on `localhost`, which would turn staging on by itself.
4. The phone app today: on Android 12 and later, adding a reminder may open a settings screen. This was read in the plugin's code and has not been seen on a phone.
5. The four pharmacy tests that already failed.

### Known limits

**Not tested**

- Real phones, Safari, Firefox, a real screen reader, real browser zoom, real share sheets, and a real calendar app. Some calendar apps drop the reminders in a file they open.
- `fetch.py` and `build.py` were changed and have not been run for real. The next fetch will add one date to every published source.
- Both SQL files on Supabase itself, and whether an old device's save arrives there as error 409.
- Two people replacing the same release at the same moment.

**How it works today**

- Explore works out every match more than once for each draw. It is quick enough with 4,000 programmes on a computer. No phone was timed.
- Journeys in medicine are straight lines, not times. A general practice placement always counts as an unknown place.
- A shared search opens the whole list for someone without staging. The message says so.
- A staging row cannot preview a correction to a published row. The published one always wins.
- Undo in One at a time lasts until the page is reloaded.
- Files are not shared through the phone's share sheet, only links.
- The first-preference figures for medicine are right, but each school points to its own page and not to the page they came from. Fixing that means changing a published file.
- 38 of 263 school towns have no position.
- The description of the two rent datasets, shown in My data, says that rent is not in the match "unless the person turns it on". There is no way to turn it on. The sentence should be corrected in the builder, `research_csv.py`.
- On a phone, the rent credit line shows a very long web address broken over several lines. It is the wording the licence asks for, and nothing is cut off.
- The database cannot stop someone changing their own workspace row without saying which copy they had. The website must use the function that checks.
- A new style name can reach invited testers without a test noticing. One did, and was fixed by hand.

## Checkpoint 5: the red check

After checkpoint 4, GitHub's check on the pull request failed. The same checks passed here.

- **What failed:** the check that staging adds only what is marked. It leaves pages while they load. The page being left reported that its data did not load, although nothing was wrong.
- **Why it passed here:** GitHub uses Chromium 141 and this computer had Chromium 159. The newer one has the same fault, but its message is lost as the page goes, so the test never heard of it.
- **It was a real fault.** In Firefox and Safari's engine, someone who reloaded or followed a link while the data loaded was shown "The data did not load" until the next page arrived.

| Browser | What a page sees when it is left while loading |
| --- | --- |
| Chromium 141 and 159 | It is told that it is going. When the next page answers it goes, and then the request fails |
| Firefox 155 | It is told that it is going and the request fails. New requests are answered. It goes when the next page answers |
| WebKit 26.6 for Linux, Safari's engine | The same as Firefox, but everything it asks for is refused until the next page answers, even a picture that needs no connection. An email link stops open requests too, but the page stays and new ones are answered |

**What the pages do now**

- After a failure the page waits one second and asks again. If that fails too, it says that the data did not load.
- After a failure it also tries to load a tiny picture that is part of its own code. That works without a connection. If the browser refuses even that, the page is being left: it says nothing and asks for nothing, however long the next page takes. This needs no sign from the browser, so it covers a reload on an iPhone too.
- A failure that comes just after the page was told that it is going does not count as one of the two.
- Once the page has gone, it says nothing. If it comes back, it loads what is missing.
- The postcode lookup and the staging data follow the same rules. A wrong postcode is explained at once, as before.
- A page that stays and has no data says so about one second later than it used to. If it was told that it is going and stayed, it is about two seconds.

The first version of this watched for links out of the page and waited up to five seconds. That was taken out. It held back other messages after a download or a link that opens a new tab, and a next page slower than five seconds brought the false message back.

22 browser checks were added, which makes 454. Leaving a page was also tried by hand in the four browsers above, with a next page up to eight seconds late: none showed the message.

**Still not known**

- No iPhone was tried, and no Safari on a Mac. Published browser tables say that an iPhone does not tell a page that it is going. That it refuses everything, as Safari's engine does on Linux, is expected but not seen. If it does not, a reload that takes more than about a second can still show the message for a moment.
- Someone who has pictures turned off gets only the second try and the browser's own signs.
- No browser tried kept a page for the Back button, so coming back to one is checked only with made-up events.
