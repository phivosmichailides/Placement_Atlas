# 7. The platform sprint: design and contracts

Written 25 December 2026, on `main` at `642a6cc`. This is the plan the sprint builds to. Where a later document says
something different about what was built, the later document is right.

**What does not change.** The pharmacy app, its files, its saved data and its database table are not touched. Nothing
here is applied to the live Supabase project. Medicine and dentistry stay open by invite link only, and an invited
tester sees the same pages as before unless they also switch staging on.

## Three levels of openness

| Level | Who sees it | How |
| --- | --- | --- |
| Live | Everyone | Pharmacy only |
| Beta | People with the invite link | `?beta=on`, as before |
| Staging | Only someone who asks for it | `?stage=on` on the live address, remembered on that device; on by default on a developer's own computer; `?stage=off` turns it off anywhere |

Everything new in this sprint is at the staging level: new screens, the wider match, and new data. Fixes to faults in
the existing beta pages are not gated.

**Staging data lives in `pathways/staging/`**, not `pathways/data/`. It has its own `index.json` and release files of
the same shape. It is never in the offline list, is never fetched unless staging is on, and is asked for without a
version so that a correction arrives within minutes. Moving a release from `staging/` to `data/` is the act of
publishing it, and is the owner's decision.

## A. Data model

The staged file `supabase/expansion/001_multi_profession.sql` stays as it is. A second file,
`002_platform_model.sql`, adds to it. Both are still outside `supabase/migrations`, so no tool runs them.

**Principle.** Medicine and dentistry keep their own tables (schools, groups, programmes and placements; schemes and
practices). Things every profession has are shared. A profession that has no tables of its own, which today means
pharmacy, uses a general programme table with a `details` field for what is particular to it. Nothing is forced into
another profession's columns.

| Brief item | Where it lives after 002 |
| --- | --- |
| Professions | `professions` (the fixed list of three becomes a table anyone can add a row to) |
| Countries | `countries` (`GB` only today), `nations` as rows in `regions` |
| Recruitment cycles | `recruitment_cycles`, plus entry year, country, status and a link to its pathway. One row per cycle, never overwritten |
| Training pathways | `training_pathways` (UKFP, DFT, Scottish VT, foundation pharmacist training) |
| Allocation stages | `allocation_stages`: the ordered steps of one cycle, and who decides each |
| Regions | `regions`: nation, region, school area or scheme area, with a parent |
| Schools | `foundation_schools` (medicine), unchanged |
| Employers | `employers` |
| Training sites | `sites`, now for every profession, with how exact the position is |
| Programmes | `programmes` (medicine), `dental_schemes` (dentistry), `catalogue_items` (general) |
| Rotations | `programme_placements` (medicine), `item_rotations` (general, with weeks) |
| Specialties | `specialties`: one list per profession, with a family |
| Compensation | `compensation`: an amount, what it is for, the pay year and the source. For one item or for a whole pathway |
| Working hours | `working_hours` |
| Coordinates | On `sites` and `dental_practices`, with range checks and a `precision` |
| Eligibility | `eligibility_rules`: a stated fact with its source. Never a verdict about a person |
| Application deadlines | `timeline_events`, plus real timestamps and a flag for deadlines |
| Source provenance | `data_sources`, plus verification date, reuse class, licence link and attribution; `record_lineage` for what was changed on the way in; `data_conflicts` for where sources disagree; `quality_reports`; `release_log` for who loaded and published what |
| User preferences | `user_preferences`: must-haves in one column, weighted preferences in another |
| Shortlists | `user_shortlist_items` |
| Rankings | `user_rankings` and `user_ranking_items`, one ranking per person, profession, cycle and list |
| Saved searches | `user_saved_searches` |

**History.** A cycle is a row and stays. A release is never edited once published: a correction is a new release that
names the one it replaces, and both are switched in one step. Each person's ranking is keyed by cycle, so last year's
ranking is still there next year.

**People's data.** Every `user_` table holds only its owner's rows, by row level security, and goes when the account
is deleted. A ranking refers to an item by its text id, not by a database link, so a ranking survives the item being
withdrawn and can include a programme from a file the person loaded on their own device. Saving is by a function that
takes the revision the device last saw and refuses a stale one with a clear error. One function returns everything
held about the signed-in person.

**Pharmacy.** `oriel_user_workspaces` is not read, written or altered. The new tables accept `pharmacy` as a
profession, so pharmacy can move later without another schema change. Until then nothing in the pharmacy app knows
these tables exist.

### Release file additions

`schemaVersion` stays `1`. Every key below is optional and additive. The first file's loader ignores them; the
second file's loader, `atlas_private.load_platform(doc)`, calls the first and then reads these.

```
release      + country ("GB"), entryYear (2027), supersedes (release id or null)
sources{}    + reuse, licenceUrl, attribution, verifiedOn, verifiedBy, firstRetrieved, accessNote
pathways[]     { id, name, short, nations[], lengthMonths?, how?, src }          (dentistry already has this)
stages[]       { id, pathway, order, label, decidedBy?, note?, src }
regions[]      { id, name, kind: nation|region|area, nation, parent?, src }
specialties[]  { id, name, family? }
employers[]    { id, name, kind?, originalId?, src }
items[]        { id, kind, title, originalId?, regionId?, employerId?, places?, startDate?, details{}, src }
rotations[]    { itemId, order, setting, weeks?, siteId?, siteBasis: stated|employer|unknown }
itemSites[]    { itemId, siteId, order? }
compensation[] { id, itemId?, pathway?, basis: salary|hourly|scale, amount, amountMax?, currency, period: year|hour, payYear?, note?, src }
hours[]        { itemId, weekly, pattern?, note?, src }
eligibility[]  { id, itemId?, pathway?, rule, value: yes|no|unknown|text, text?, src }
conflicts[]    { id, subject, field, values: [{ value, src }], resolution?, note? }
```

A missing value is left out. It is never written as `0`, `""` or `"unknown"` to fill a gap, except where `unknown` is
itself the published answer. `places: 0` is a real value and is kept.

What was changed on the way in (`lineage`) and the quality report are written beside the release, in
`scripts/pathways/reports/`, not inside it, because they change on every build and the release file must not.

## B. Imports and data quality

A new package, `scripts/pathways/ingest/`, used by every builder.

| Part | What it does |
| --- | --- |
| `spec.py` | One description of every table: required and optional fields, id pattern, links, allowed values. The checker reports a missing field instead of stopping |
| `provenance.py` | Source fields and a lineage recorder: for each value changed on the way in, the original, the new value and the rule |
| `quality.py` | The report: completeness by field, duplicates (same id, same name and postcode, same place), conflicts, positions outside the UK or the stated nation, age of each source, verification date, licence and reuse, sources named but unused |
| `research_csv.py` | Reads the research tables and the source register, and makes staging releases |
| `pharmacy.py` | Maps the pharmacy catalogue to the general shape. Used in tests and for the quality report. Its output is not committed |

Rules that already hold stay: `robots.txt` is obeyed, a refusal is final, held sources never reach a public file, and
no list of programmes or practices is in a public file without permission. A source that was read by a person
because the site refuses automated reading is recorded as such (`accessNote`), with the date it was checked and no
fingerprint.

## C. Shared product parts

All at staging level. Each is a module with its rules in `core/` and its page in `ui/`, driven by what a profession
declares, so a new profession gets them without new code.

| Part | Module | Notes |
| --- | --- | --- |
| Filters that survive a reload, and saved searches | `core/searches.js` | Filters are written to the address; a saved search is a named address |
| Shortlist | `core/shortlist.js` | "Saved" is separate from the ranking |
| One at a time | `ui/review.js` | Keyboard and buttons first; a swipe is a shortcut for them. Hiding uses each profession's own wording |
| Guided set-up | `ui/setup.js` | One question at a time, made from the profession's own criteria |
| Sharing, storage that lasts, the phone app bridge | `core/platform.js` | The phone app's own share sheet if present, then the browser's, then copy the link |
| Dates | `core/dates.js` | A personal checklist, and calendar reminders |

New state is kept under a second key, `atlas-pathways-x1:<profession>`, so an older copy of the page that is still
open cannot delete it.

## D. The match

`core/recommend.js` sits on top of `core/score.js`, whose results do not change.

- **Seven dimensions:** geography, commute, salary, lifestyle, specialty exposure, training environment, career
  goals. Each criterion belongs to one. A person can turn a whole dimension up or down.
- **Must-haves are separate from preferences.** A must-have can remove an option; a preference can only move it. A
  must-have never removes an option because a fact is missing.
- **Every result explains itself:** each factor, its dimension, its weight, how much of it is published, what it
  added or took away, and its source; what is not known; and which single change of weight would change the top
  choice.
- **A dimension with no published data says so.** Medicine and dentistry have no pay or hours for each programme, so
  those dimensions are shown as "not published" and cannot move anything. They are not hidden and not guessed.
- **Fixed statements on every result:** it is an order made from the person's own answers; it is not a chance of
  being allocated and not a judgement of quality.
- **Never an input:** past demand, ranks, payment, sponsorship, or anything about who the person is.

## E. Production quality

Reviewed and written up in `10-production-review.md`: row level security and grants (live and staged), sign-in
settings, isolation between people and between professions, speed with thousands of programmes, accessibility,
phone layouts, caching and failure handling, with the migration and rollback plan.

## F. Phone app

The phone app belongs to the release session, so `mobile/` is not edited. This sprint delivers the web side behind a
capability check, and a written contract for the bridge (`11-native-preparation.md`).

## Ownership

| Paths | Owner |
| --- | --- |
| `supabase/expansion/002_*`, `scripts/pathways/ingest/`, `scripts/pathways/reports/`, `pathways/staging/`, the new modules above, `docs/expansion/07` to `12` | This sprint |
| Existing `pathways/` files, `scripts/pathways/*.py`, `tests/pathways/`, `supabase/expansion/001_*` | Written by the architecture session; edited here only where a new part has to be connected or a fault fixed, and each such edit is listed in `12-sprint-log.md` |
| `mobile/`, `.github/workflows/mobile.yml`, `testflight.yml`, `supabase/migrations/`, `supabase/pending/`, the live database | Architecture and release sessions. Not edited here |
| `research/medicine-dentistry-expansion/` | Research session. Read, not edited |
| Everything else in the repository | Pharmacy. Not edited |

## What was built differently

Added on 25 December 2026, when the work was finished.

| Planned | Built |
| --- | --- |
| `training_pathways` is one table | Two. One lasting row for each pathway, and `pathway_details` for what each release says about it. Loading a draft then cannot change text that people already read |
| Release files have the additions listed in section A | Two more: `schemeFacts` for last year's dental packs, and `areaFacts` for rent. Each has its own table |
| No limits for one person are mentioned | There are limits on what one account can store. Without them one person could fill the database |
| A source with no recorded reuse decision is not mentioned | A release with one cannot be published |
| A question belongs to one of seven areas, and new ones are added | New questions also take the place of older ones, so that nothing is asked or counted twice. Older answers are carried over |
| Dental study day and how practices are given out could count in the match | The only facts we have are last year's, so they are shown to read and are not part of the match. The two questions wait for 2027 facts |
| "Too close to call" was first limited to options within 5 points | Any two neighbours whose ranges overlap, which is the research's own rule |
| The list runs from best to worst match | Options with too little known are under a heading of their own, and so are those ruled out by a must-have |
| Facts such as rent are not mentioned | Rent and last year's scheme packs are shown on the pages, never in the match |
| Sharing covers links and files | Only links are shared. Files are still downloaded |
