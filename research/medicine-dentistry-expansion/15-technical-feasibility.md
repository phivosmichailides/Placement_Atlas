# 15. Technical feasibility

**Checked on 24 December 2026** against the code in this repository. No product code was changed. `sw.js:138` means line 138 of that file. Proposals are recommendations. "Tested" means tried on a local copy that day.

## Answer first

- **It is feasible.** Build medicine and dentistry as two small, separate apps at `/medicine/` and `/dentistry/`, in this repository and on this domain.
- **One live pharmacy file must change: `sw.js`.** Today it controls every path on the site. It needs a short guard in two places. A trial version worked on a local copy.
- **Little of the current code can be reused whole.** The CSV reader, map styles, undo history, print view and visual style are worth copying. Scoring, filters, the quiz, programme cards and account sync are not.
- **The largest unknown is the Oriel export.** Oriel is the national recruitment website. The Foundation Programme office says applicants can download an ["Excel compatible file"](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/) of their programmes, but publishes no column list. We have not seen a real one.
- **Travel time by public transport is a later release.** No free service we checked can be relied on for the whole UK.

**A preview already exists** in [pull request 115](https://github.com/phivosmichailides/Placement_Atlas/pull/115). It uses one folder, `/pathways/`, with its own offline worker, and leaves `sw.js` unchanged. The folder names below are this document's earlier proposal. The findings about `sw.js` still apply to `/pathways/`: until the preview's own worker takes over, the pharmacy worker can store its pages, or show the pharmacy home page when offline. Add the guard for that path before opening the preview.

## Terms

| Term | Meaning |
|---|---|
| UKFP | UK Foundation Programme: normally two years of work after medical school, called F1 and F2, split into placements |
| Foundation school, group, programme | The three levels a medical applicant is matched to, in that order. Northern Ireland has no group stage |
| DFT, VT | Dental Foundation Training (England, Wales, Northern Ireland) and Vocational Training (Scotland): the first year of NHS dental practice |
| Service worker | A script the browser keeps for a website. It answers requests, which is how a site works offline |
| Origin | The site address. Everything under placementatlas.co.uk is one origin, so all pages share one pool of browser storage |

## What can be reused

Each module is assessed in [atlas_code_portability.csv](data/atlas_code_portability.csv). The site has no build step for scripts, and [`app.js`](../../app.js) loads several in a fixed order. `app-base.js` declares 83 shared names, and 53 of the 63 other scripts mention at least one (a text match, so an upper limit).

| Part | Verdict | Reason |
|---|---|---|
| CSV reader, `app-base.js:18-69` | Copy, then extend | Handles quotes, line breaks and slow phones. It splits on commas only, so pasted spreadsheet cells need a tab option |
| Map styles and fallback, `map-basemap.js`, `vendor/leaflet.js` | Copy or load | No pharmacy meaning beyond storage names |
| Undo history, `desk-enhancements.js`; print view, `shortlist-refinement.js` | Copy the idea and small parts | Useful for ranking |
| Font, icons, colour variables, static page layout | Reuse | The six built style files total 551 KB, so start a small new stylesheet with the same colours |
| Sign-in helpers | Later | See "Accounts" |
| Rows to programmes, `app-base.js:73` | Do not reuse | Expects pharmacy headers and exactly four setting and length pairs |
| Catalogue check, `app-base.js:102` | Do not reuse | Requires exactly 4,064 rows |
| Setting types and fit score, `app-base.js:128`, `:132` | Do not reuse | Built on pharmacy settings and pay bands. No score should exist until one is written for that profession |
| Duration display, `deadline-dates.js:25` | Do not reuse | Ignores anything over 80 weeks, so a two-year programme shows no end date |
| Quiz, learning library, title fixes | Do not reuse | Pharmacy content |
| Translations, `atlas-i18n.js:958` | Not at launch | Keyed on English sentences. Launch in English |

Copying creates some duplicate code. Extracting a shared core first would mean editing live pharmacy files just before medicine's fixed dates. Do it later, once both apps have behaviour tests.

## What must stay separate

| Item | Pharmacy today | Medicine | Dentistry |
|---|---|---|---|
| Path | `/` | `/medicine/` | `/dentistry/` |
| Settings in localStorage | `phivos-`, `oriel-`, `placement-atlas-`, and a few `atlas-` names | `atlas-med-` | `atlas-dent-` |
| Database in the browser (IndexedDB) | None | `atlas-med-v1` | `atlas-dent-v1` |
| Offline cache | `placement-atlas-shell-` plus two map caches | `atlas-med-shell-`, `atlas-med-tiles-` | `atlas-dent-shell-`, `atlas-dent-tiles-` |
| Accounts table | `oriel_user_workspaces` | None at launch, own table later | None at launch, own table later |

The rules must be separate too. An unranked UKFP programme [can still be allocated at random](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/). A DFT scheme marked ["Not wanted"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) is not offered while it stays there. A shared "hide" button would mislead one group.

### Folder layout

```
/medicine/                     /dentistry/  (same shape)
  index.html                     index.html
  dates.html                     dates.html
  schools.html                   schemes.html
  import.html                    planner.html
  privacy.html                   scotland.html, privacy.html
  js/med-*.js                    js/dent-*.js
  css/med.css                    css/dent.css
  data/dates-2027.json           data/dates-2027.json
  data/schools-2027.json         data/schemes-2026.json
  vendor/ (spreadsheet reader)
  sw.js                          sw.js
/tests/medicine/   /tests/dentistry/
```

Two traps in the current tooling:

1. `scripts/check_asset_versions.py:34-37` looks up every versioned file from the site root. A link such as `med.js?v=1` inside `/medicine/` would be skipped without warning. Write full paths, such as `/medicine/js/med.js?v=1`, and record them in `asset-versions.lock.json` with the script's `--update` option.
2. The workflow filters list root files, for example `*.js` in `map-theme-smoke.yml`. New folders need their own workflow, or nothing will run.

Everything on the main branch is public, linked or not, and other branches can be read too. Keep unfinished work in a local preview.

## The service worker change

### What happens now

`pwa.js:97` registers the worker for the whole site: `navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})`. Four pieces of `sw.js` then affect a new folder.

| Lines | Code | Effect on `/medicine/` |
|---|---|---|
| `sw.js:74-75` | `if(url.origin===self.location.origin)urls.add(url.href)` | On install, every same-site link in the pharmacy page is stored. Adding one link to `/medicine/` puts the medicine page in the pharmacy cache |
| `sw.js:137-142` | `if(url.origin!==self.location.origin)return;` then, for page loads, `cache.put(request,response.clone())` | Any page visited on the site is stored in the pharmacy cache. `sw.js:159` does the same for scripts, styles and data files |
| `sw.js:145` | `await caches.match(request)\|\|await caches.match(localURL('index.html'))` | Offline, an unvisited medicine page shows the pharmacy home page |
| `sw.js:101` | `key.startsWith('placement-atlas-shell-')&&key!==CACHE_NAME` | Each update deletes other caches with that prefix, so new apps need a different prefix |

`caches.match` (`sw.js:84`, `:145`, `:152`) also searches every cache on the site, including a new app's.

### What needs to change

1. In the fetch handler, return early for paths starting `/medicine/` or `/dentistry/`, beside the check at line 137.
2. In the install step, skip the same paths at line 75.
3. Give `CACHE_NAME` a new value (line 2), as every release does. `tests/independence.test.cjs:69` checks the exact name, so that test line changes too.

Each new app then registers its own worker, limited to its own folder. That worker must read only its own cache with `cache.match`, and delete only caches with its own prefix.

### Trial result

Tested in Chromium on a local copy, with a small stand-in medicine page and a link to it from the pharmacy page.

| Check | `sw.js` as it is | With the two guards | With guards and a medicine worker |
|---|---|---|---|
| Medicine files in the pharmacy cache | Yes, before any visit | None | None |
| Offline, unvisited medicine page | Pharmacy home page | Normal browser offline error | Medicine home page |
| Pharmacy offline | Works | Works | Works |

The 123 existing Node tests gave the same result with the trial change: 121 passed, and the same two outdated checks in `visa-map-regression.test.cjs` failed. Safari and a real iPhone must be tested before release.

**Order matters.** Release the guard in an ordinary pharmacy release before the first medicine page, so that returning visitors already have the new worker. A worker update can reload an open pharmacy page once (`pwa.js:80-88`).

The pharmacy install manifest also covers the whole site. Leave out an "Install app" button for the new sections until nested installs have been tested on Android and iPhone.

## Data model

The pharmacy format holds one row with up to four settings. Medicine needs a programme with a list of placements of any length. The public lists show why:

- The Thames Valley 2027 list has [336 programmes](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx). Each names four to seven placements, and 47 name seven. The sheet has columns for eight.
- Severn's 2027 list has [two three-year programmes with nine placements](https://southwest.pgmdeducation.nhs.uk/wp-content/uploads/sites/31/2026/12/F1-2027-F2-2028-FINAL-Website-Dec-2026.pdf).
- In 35 Thames Valley programmes the whole second year is undecided.

```
Import      id, profession, entry year, nation, school key, file name,
            read at, column map, warnings
Programme   key, code as printed, title, group label (may be missing),
            programme type, duration, places (0 is a real value),
            linked programme code, availability warning,
            placements [ ... ], original row
Placement   order, year (F1, F2, F3 or unknown), employer as printed,
            site as printed, site key or none, site status,
            specialty as printed, specialty family, description
Mark        programme key, status, note, tags
Ranking     ordered list of programme keys, saved versions with dates
```

Rules:

- **Site status has four values:** confirmed, to be confirmed, host hospital only, and unknown. The third matters because Kent, Surrey and Sussex, Thames Valley and Wessex often print the host hospital for a GP placement. A map pin there would be wrong.
- **Keep the printed text** beside any cleaned value, and never turn a blank into a zero.
- **Programmes with 0 places** stay visible with a warning, and stay out of the ranking.

Dentistry is different. A DFT applicant ranks schemes, and [the practice is settled locally afterwards](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/post-offers-process). So the record is a scheme with a region, length, study day, stated places, past ranks and a dated allocation note. Scottish VT needs a practice the applicant types in, with visit time, notes and order. Neither should be forced into the UKFP programme table.

### Keys

| Thing | Key | Why |
|---|---|---|
| Foundation school | The `school_key` in [ukfp_school_policies_2027.csv](data/ukfp_school_policies_2027.csv), such as `kent-surrey-and-sussex` | The same school is spelled several ways across official files. A lookup table maps each spelling. Joining on names drops rows |
| UKFP programme | Entry year + school key + code | Codes survive some years only. Every 2026 code in Kent, Surrey and Sussex was kept for 2027. None were in Thames Valley, Wessex or Severn ([details](data/ukfp_programme_code_persistence.csv)) |
| UKFP group | Entry year + school key + group label | Groups change between years |
| Dental scheme | Year + region + scheme name | In 2026 two regions both had a "Central" scheme, so name plus year is not unique. Comparing years needs a hand-checked list |
| Hospital site | Official organisation code, checked against name and parent trust | One hospital can have several codes. A search of the official register ([example record](https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations/RTH08)) for Stoke Mandeville returned six records at one postcode |

Never carry a student's marks from one year to the next on the code alone.

## Reading the applicant's file

**Reader.** Host SheetJS 0.20.3 ourselves, in its smaller build (about 86 KB compressed). It has an Apache-2.0 licence, so add it to `THIRD_PARTY_NOTICES.md`. Do not install `xlsx` from npm. That copy is [stuck at 0.18.5](https://registry.npmjs.org/xlsx/latest) and is affected by [one flaw triggered by crafted files](https://cdn.sheetjs.com/advisories/CVE-2023-30533) and [one that can freeze the page](https://cdn.sheetjs.com/advisories/CVE-2024-22363). Open those two pages by hand: the site asks some AI agents not to fetch it. Load the reader only on the import page.

**Trial.** The small build read three 2027 lists, from Thames Valley, [Kent, Surrey and Sussex](https://kss.hee.nhs.uk/wp-content/uploads/sites/15/2026/09/Indicative-KSS-FP-SFP-FPP-Programmes-2027-2029.xlsx) and [Wessex](https://wessex.hee.nhs.uk/wp-content/uploads/sites/6/2026/09/Website_Programme_Preferences.xlsx), in under 0.2 seconds each on a server. A phone will be slower. All three name columns in the pattern `Placement 1: Site`, `Placement 1: Specialty`. The Kent, Surrey and Sussex sheet has a title starting "Programme_Preference_Export", so Oriel's own file may look similar (inference). The Welsh list words its headings differently, such as `F1 Placement 1: Site`, so one fixed pattern is not enough.

**Steps.**

1. Accept `.xlsx`, `.csv` or pasted cells. Set a size limit of about 5 MB and 5,000 rows.
2. Find the header row, which may not be the first.
3. Match columns by pattern, for any number of placements. Do not depend on order or a fixed count.
4. Show what was understood. Let the applicant fix a wrong match and save that map.
5. Refuse nothing silently. List skipped rows, repeated codes, blank sites, missing groups and 0 places.
6. Drop columns about the applicant, such as score or rank, unless they choose to keep them.
7. Compare the count with what Oriel shows, and ask the applicant to confirm it.

**Colour as data.** Some schools mark unavailable programmes with a coloured cell and nothing in the text. The small build did report fill colours in the files tested. The app should give a warning such as "14 rows are shaded in your file: check what the colour means". It should not guess. CSV and pasted cells lose colour, so say so.

**Formula cells.** The [Welsh list](https://emedia1.nhs.wales/HEIW2/assets/Wales-Foundation-Programmes-23.11.2026.xlsx) uses formulas linked to another workbook. Read the saved values.

**PDF lists are out of scope.** Severn, Peninsula and Northern Ireland publish PDFs. The Severn text came out jumbled in about 90 of 409 rows. Applicants there should wait for the Oriel file.

For DFT, no public description of an applicant export was found. The dental planner should therefore work from a scheme list we hold and names the applicant can add.

## Saving and offline use

- **Store imports in IndexedDB.** localStorage is limited to [5 MiB for the whole site](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), shared by all three professions. Use it for small settings only.
- **Safari can delete everything.** It removes a site's stored data after [seven days of Safari use without a visit to the site](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/). A student could lose a ranking inside the March window. Ask the browser for persistent storage, show the date of the last backup, and offer a backup file after each ranking session.
- **Moving between devices uses the same backup file.** Applicants are told [not to rank on a smartphone](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/how-to-apply-on-oriel/preferences/), so many will import on a laptop and read on a phone.
- **Offline set:** the app files, dates, school guide and saved work. Show "dates last checked" on every page, because a stored copy can be out of date.
- **Clearing data:** each app deletes only its own names. It must never call `localStorage.clear()`, which would wipe pharmacy shortlists.

## Maps

Medicine's first release needs only plain links that open a site in the applicant's own map app. A simple map of foundation schools is optional. Programme maps wait for a checked site table.

- **Great Britain:** build a fixed table of hospital sites from organisation codes and open postcode data, with [the required credits](https://www.ons.gov.uk/methodology/geography/licences). Do not call the live organisation service from the app. It has a [deprecation date of September 2027](https://digital.nhs.uk/services/organisation-data-service/news-and-alerts/latest-news), and its retirement is under review (seen in a search result only).
- **Northern Ireland:** do not publish points derived from "BT" postcodes without written permission from Land & Property Services. The [licence text we read](https://www.ons.gov.uk/file?uri=/methodology/geography/licences/lpsenduserlicenceoct11_tcm77-278044.doc) covers internal use only.
- **Unmatched sites** appear in a list beside the map, with a count. They are never dropped.
- **Dentistry:** region-level areas and study-day places. No practice pins.
- **Map tiles:** use a separate key per app, limited to this domain, and check the provider's plan limits first. Those were not researched. Keep the map credits visible.

## Travel time

A foundation doctor may work at several sites, so one commute figure misleads. Show each placement, the longest journey, and how many placements are beyond the applicant's limit.

| Option | Coverage | Cost and limits | Use |
|---|---|---|---|
| Outbound link to a map service | UK | Free. The applicant looks up one journey at a time | First release |
| Straight-line distance | Great Britain | Free. Not a travel time | Optional, labelled "straight line" |
| [TfL journey planner](https://api-portal.tfl.gov.uk/), already used by pharmacy | Worked for London, Reading to Oxford, and Essex. Failed for Manchester, Cardiff, Edinburgh and Belfast | Free. The portal offers a 500-request plan | London and nearby only |
| [Google Routes](https://developers.google.com/maps/billing-and-pricing/pricing) | UK | 10,000 free journeys a month, then $5 per 1,000. [Times cannot be stored](https://developers.google.com/maps/documentation/routes/policies) or shown on another company's map | Do not build on it |
| [TravelTime](https://traveltime.com/pricing) | UK | Free plan is for research and development, "not for commercial use". Live use is a quoted yearly price | Ask in writing first |
| [R5](https://cran.r-project.org/web/packages/r5r/index.html), run once on our side | Wherever timetables are open | Free software. Needs bus and rail timetable files, some behind an account. Scottish, Welsh and Northern Irish bus files were not checked | Best fit for a later release |

Recommended later method: calculate journeys from home areas to hospital sites once, for arrival around 08:00 on a normal term weekday. Publish the result as fixed files, one per school. The app looks up the answer on the device, so the home postcode never leaves it. State the timetable date and warn that night and early shifts may have no public transport. "Site unknown" must stay unknown.

## Accounts, later

Launch with no accounts. When there is proven demand:

- Use new tables, `atlas_med_workspaces` and `atlas_dent_workspaces`, each with the row-level access rules already used for pharmacy.
- **Do not add medicine to the pharmacy record.** `supabase-cloud.js:215-218` saves one document per person, built from a fixed list of 21 names (`:7-29`). An older open pharmacy tab would overwrite the document without the medicine entries (inference from the code, not tested on the live service).
- Sync only programme codes, order, marks and notes. Never sync the imported file or its descriptions.
- Sign-in could stay shared, with a clear message about which profession is being saved.

## Accessibility

An automated check of the pharmacy page found no main-content landmark, 74 button names on Explore that differ from their visible labels, and some small touch targets. New pages should avoid these.

- **Ranking must work without dragging.** The Web Content Accessibility Guidelines require [a way that needs no dragging movement](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). Give each row "move up", "move down", "move to position" and full keyboard control.
- Announce each move to screen readers, and keep focus on the moved row.
- The rotation timeline needs a plain table version. Colour never carries meaning alone.
- Text must work at 200% zoom. Test with a real screen reader user, since automated tools miss many problems.

## Security of files people open

The promise is "your file stays on this device". Make that enforceable:

1. **Block network sending on the import page** with a content security policy that allows no outgoing requests. A policy written in the page may not cover a separate background script, so set it at the hosting layer too and test it (from general knowledge, to be confirmed).
2. **No analytics, error reporting or outside scripts on pages that handle a file.** The pharmacy page loads an outside error reporter at `index.html:4-7`. Do not copy that line.
3. **Read the file in a background script with a time limit.** Stop it after about 10 seconds. This contains files built to use up memory.
4. **Treat every cell as plain text.** Insert it as text, never as HTML.
5. **Protect exported files.** Put a quote mark before cells starting with `=`, `+`, `-` or `@`, so a spreadsheet does not run them.
6. **Never ask for Oriel login details or automate the Oriel site.** Its [terms](https://www.oriel.nhs.uk/Web/ContentManagement/GetSystemContent?reference=TermsOfUse) bar use of another person's login. Whether a third-party on-device reader counts as personal use is untested, so ask NHS England.

All three apps share one pool of storage, so a fault in one could read the others' saved data. This is the main cost of using one domain (inference). A separate subdomain would avoid it but needs a second deployment.

## Testing

What each release must pass is listed in [14-first-release.md](14-first-release.md#acceptance-checks). The tests also need:

| Layer | What to add |
|---|---|
| File reading | Invented files with 8 placements, no groups, shaded rows, a moved header, and commas or line breaks inside cells |
| Public lists | Keep the test files out of the repository until re-use is agreed |
| Rules | The two apps share no rule file |
| Dates | Calendar files are right on both sides of 28 March 2027, when GMT becomes BST |
| Saving | Backup and restore on another browser, storage full, two tabs open |
| Devices | A real iPhone, a real Android phone, a Mac and a Windows laptop |
| Real export | Run it on the applicant's own device, with consent. Ask only for the header row and the warnings |

## Proving pharmacy is unchanged

1. **Start from a known commit.** Record a hash of every pharmacy file before work begins.
2. **Limit the changed files.** The only expected ones are `sw.js`, the test line that names its cache, `asset-versions.lock.json`, `THIRD_PARTY_NOTICES.md`, and later the sitemap, `llms.txt` and one link in `index.html`. A check should fail the release if any other pharmacy file differs.
3. **Run the same tests before and after.** Today: 123 tests, 121 pass, two known failures. Repair or retire those two first, so the target is zero.
4. **Add a behaviour check.** Confirm 4,064 programmes, the current split (720 hospital, 365 GP, 2,951 community, 23 industry, 5 other), the scores for a fixed list of programmes and answers, and a backup that restores exactly.
5. **Compare old and new in a browser.** Same storage names, same requests and matching screenshots, on desktop and phone sizes.
6. **Test the upgrade path.** Open the old version, then the new one. Confirm shortlists survive and the page reloads no more than once.
7. **Test offline** for all three apps, in each order of first visit.
8. **Keep a way back.** Reverting needs a newly named worker, since browsers keep the old one until they see a new file.

## Limits

- Every import claim rests on public school lists, because no real 2027 Oriel export has been seen.
- The service worker trial did not cover Safari, Firefox or installed apps.
- www.hee.nhs.uk asks AI agents not to fetch it, so programme lists there were left out.
- Licence points are a reading of published wording. See [16-licensing.md](16-licensing.md).
