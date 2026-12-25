# 8. Imports and data quality

Written 25 December 2026. This describes what the import layer does today. [04-data.md](04-data.md) describes how the published releases were made.

## The short version

- Five new releases are in staging. Nothing published has changed.
- Every published and staging release passes the checker, and the quality reports hold no errors. There is one warning, and it is about data that was already published.
- 87 date comparisons were made against the research session's tables. 86 agree. The other is a deadline that two official pages print differently, and our page already says so.
- 28 of last year's 71 dental scheme packs could not be matched to one scheme. They were left out and listed. None was guessed.
- The pharmacy catalogue fits the general shape. The result is not in the repository, only its totals.

## How an import works

| Step | What happens | Where |
| --- | --- | --- |
| Register | Each source gets an entry with its address, publisher, licence and what we may do with it | `sources.json` |
| Fetch | The page or file is saved as it was, with a date and a fingerprint. `robots.txt` is obeyed and a refusal is final | `fetch.py` |
| Build | Records are made. Each points to its source. Each changed value is recorded with the original and the rule | `build.py`, `ingest/research_csv.py` |
| Check | A release that breaks a rule is refused | `validate.py`, `ingest/spec.py` |
| Review | Anything uncertain goes on a list for a person | the review files |
| Report | What is missing, repeated, old, in dispute or in an odd place | `ingest/quality.py`, `ingest/crosscheck.py` |

The five staging releases were made from the research session's tables. Those tables came from the same official pages, collected on 24 December 2026 and read again on 25 December. To make them again:

```bash
python3 scripts/pathways/ingest/research_csv.py
```

```bash
python3 scripts/pathways/ingest/quality.py --write
```

The same tables always give the same files. The build fails if a committed file is not what the tables give.

## What is recorded about every source

| Recorded | Field | Note |
| --- | --- | --- |
| Address | `url` | The exact page or file |
| Original identifier | `originalId`, `code` or `publishedName` on the record | What the source calls it. Published dental scheme names were not kept in the older release |
| Retrieval date | `retrieved` | The day the file was downloaded |
| First seen | `firstRetrieved` | Recorded from the next fetch onwards |
| Verification date | `verifiedOn`, `verifiedBy` | The day the page was read again, and by which role. Never a person's name |
| Fingerprint | `sha256` | Shows whether the file has changed since |
| How it was read | `accessNote` | Only for a page that was read and not downloaded. It then has no retrieval date and no fingerprint |
| Licence | `licence`, `licenceUrl`, `attribution` | The credit line goes with the data |
| Reuse class | `reuse` | See "Licence rules" |

`sources.json` holds 94 sources: 45 from before, and 49 that came with the staging releases. The 49 are marked `"from": "research"`. The importer does not ask for them again, because the research register holds their dates and fingerprints.

Three sources have no fingerprint. Two are pictures on a Welsh site that refuses automated reading, so the dates were read by eye. One is the page about the STEP form, which was read on 25 December without keeping a copy.

## What is in staging

| Release | Holds | Status |
| --- | --- | --- |
| `med-ukfp-2027-step` | The dates of the STEP form, which passes support information to a foundation school: 1 March to 12 May 2027, 9am to 9am | Provisional |
| `den-2027-welsh-offers` | 11 dates for two separate Welsh applications: WERO, for rural practices, and academic posts | Provisional |
| `den-2026-scheme-facts` | What 43 of the 2026 scheme packs said: usual study day and how practices were allocated | Historical |
| `med-rent-2026-11` | Average private rent around 263 foundation school towns. 214 have a figure | Confirmed |
| `den-rent-2026-11` | Average private rent for 12 dental regions. 10 have a figure | Confirmed |

**STEP dates** use the stage "I have my foundation school", because the form goes to that school. No new stage was made.

**WERO dates are marked confirmed.** The picture prints them, and they were read from it on 25 December. **The academic dates are marked as subject to change.** That picture does not say which posts it is for, and the page it sits on was not read again. Someone should check both with Health Education and Improvement Wales.

**Study days and allocation methods** are last year's. 32 of the 43 packs gave a study day. The process may belong to an earlier year than the pack, so the pack's own statement of the year is kept beside it. Abbreviations were written out, and nothing else in the wording was changed. The research notes were not used, because they hold venues and other free text.

**None of the 43 has a stated number of places.** The seven packs that state one are all for London or Kent, Surrey and Sussex, and none of those matches a scheme in our list. The numbers are on the review list.

**Rent** keeps the research's own wording for how each town was matched to an area. `matchKind` sorts it into four:

| Kind | Medicine | Dentistry | What a page should say |
| --- | --- | --- | --- |
| `firm` | 188 | 10 | The figure, its month and the area it covers |
| `approximate` | 26 | 0 | The same, and that the area was matched by name and is wide. All are in Scotland |
| `not-matched` | 11 | 2 | Not known |
| `no-position` | 38 | 0 | Not known, because we have no position for the town |

Belfast is in the first group because the research did not call its match approximate. Its figure is for a wide rental area and for September 2026. Every other figure is for November 2026. The wording rules for rent are in each release's own description.

## The checks, and what they found

The full lists are in [scripts/pathways/reports](../../scripts/pathways/reports/README.md). These are the results for the nine releases on 25 December 2026.

| Check | What it looks for | Found |
| --- | --- | --- |
| Structure | Missing, blank or wrong kinds of values | 0 |
| Same id twice | In one release, or in two | 0 |
| Same name and postcode | One place entered twice | 0 |
| Same place | Two names within 50 metres | 0 |
| Same published identifier | Two records for one original | 0 |
| Declared disagreement | A conflict recorded in the release | 0 |
| Ratio | A published ratio that does not follow from its own numbers | 0 |
| Date | One event with two dates | 0 |
| Region | A place well outside its region | 0 |
| Outside the UK or the stated nation | A wrong or swapped position | 0 |
| No precision | A position that does not say how exact it is | 1 note, covering 225 school towns |
| Source not used by any record | A fact that cannot be traced | 1 warning: the page with the first-preference ratios. The figures are right, but each school points to its own page instead |
| Age of source | More than 60 days since it was read | 0. The oldest is 1 day |
| Not allowed to publish, or no verdict | A licence problem | 0 |
| Newer copy | The file changed after the release was made | 0 |
| Registered but not used | A source no record needs | 14 notes. Ten belong to the held releases |
| Review list | Things the builder could not settle | 84 items: 38 towns with no position, 28 scheme packs with no match, 14 rows that are not about scheme packs, 2 changes to dental schemes, 1 list not yet published and 1 event with no date |

A gap is always reported as a gap. It is never counted as zero, and never against an option.

### Dates set against the research

The research session collected the dates separately. The report compares its tables with every date we publish for 2027. A difference would be shown with both dates and both addresses, and neither side would be changed.

- All 30 published events were found in the research and compared.
- 87 comparisons, 86 the same.
- The other is the dental upgrade deadline on 3 June 2027. One official page says 2pm and another says 4pm. The release says 2pm and says why.
- Five research events have no date printed at the source: two for Northern Ireland, one process in Scotland, the first publication of the Severn list, and the release of applicant ranks.
- 54 research events are not in the published lists, such as supervisor dates and tests for overseas graduates. They were not compared.

### Dental schemes that did not match

A pack is matched by the same rule that made our scheme ids, always with its region, and its length must agree. This is why some familiar names are on the list:

- **Two schemes are called Central.** The one in the North East matches. The one in the North West does not exist in our list.
- **Names changed.** The 2026 pack says "Bedfordshire". Our scheme from 2025 is "Bedfordshire and Luton". They may be the same, but nothing we hold says so.
- **Schemes were redrawn.** Kent, Surrey and Sussex had Kent, Surrey and Sussex schemes in 2025, and East Kent, North Kent, and Surrey and Sussex in 2026.
- **The West scheme in the North East has a one-year and a two-year version.** The two-year pack was not put on the one-year scheme.

A person who knows the schemes can settle these. The answer should be written into `dentistry.py`, with its source.

## Staging and published

| | Staging | Published |
| --- | --- | --- |
| Folder | `pathways/staging/` | `pathways/data/` |
| Who sees it | Only someone who has switched staging on | Everyone invited to the beta |
| Licence rules and checks | The same | The same |
| Offline copy and version number | No | Yes |

Staging is not a place for data we may not show. The repository is public, so held releases stay out of it.

### From staging to published

Publishing is the owner's decision. For each release:

1. Read its quality report and its review list.
2. Add its id to `PUBLISHED` in `scripts/pathways/ingest/research_csv.py`, and run that script. The file moves to `pathways/data/`.
3. Add its row to `pathways/data/index.json`, and its review items, if any, to `pathways/data/review.json`. Add its builder to `RELEASES` in `build.py`, so that the next full build keeps it.
4. Add the file to the offline list in `pathways/sw.js`. Run `stamp.py`, then `quality.py --write`.
5. Run every check. The page must also be ready to show this kind of record with staging off.

### Loading a release into the database

```bash
python3 scripts/pathways/ingest/to_database.py pathways/staging/medicine-rent-2026-11.json
```

This prints a script. It connects to nothing. The script loads the release as a draft, with its record of changes and its quality report, all in one step or not at all. A made-up release is refused.

## Licence rules

- `publish`: may be republished with its credit line.
- `facts-and-links`: single facts in our own words, with a link. No text is copied.
- `hold`: not published until the owner of the material agrees.
- **No recorded verdict means ask.** Nothing is built from such a source.
- No list of programmes or practices is published without permission.
- No names or contact details of people.

| Source | Class in staging | Why |
| --- | --- | --- |
| NHS England Dental Hub | `publish` | Open Government Licence v3.0, stated for the whole site. It was not checked file by file |
| Welsh and Northern Irish packs on that site | `facts-and-links` | They belong to other bodies, so the site's licence may not cover them |
| Health Education and Improvement Wales | `facts-and-links` | Its terms forbid republishing without permission |
| UK Foundation Programme Office | `facts-and-links` | No licence is stated |
| Office for National Statistics, rent | `publish` | Open Government Licence v3.0. The verdict is in the research's table of datasets, because its licence table covers only postcodes for this body |

## The pharmacy catalogue

`ingest/pharmacy.py` maps the catalogue to the general shape, to show that a profession with no tables of its own fits. The pharmacy app does not use it, and its files are only read. The full result can be written only to a path outside the repository. The totals are in `reports/pharmacy-catalogue.summary.json`.

| Found | Number |
| --- | --- |
| Programmes, in 12 regions | 4,064 |
| Sponsorship offered, not offered | 877, 3,187 |
| Published as 0 places, and kept as 0 | 64 |
| Salary, a year | £23,132 to £38,488 |
| Hours, a week | 35 to 45 |
| Different postcodes in the titles | 3,975, of which 760 have a position in the repository |
| Programmes with no full postcode | 14 |
| Employer names, and pairs that differ only in spelling | 1,548, and 1 |
| Training provider names, and those written in more than one way | 69, and 7 |

Every programme was compared with what the pharmacy app's own code reads. All values agree, apart from the two programmes whose employer is written in a second way.

The export does not say which place each rotation is at, so no rotation is given a site.

## Not done, and why

- **No official site was visited.** This sprint used only what is in the repository.
- **The published releases were not built again.** Their builders need the downloaded files, which are not in the repository. `fetch.py` and `build.py` were changed but have not been run for real.
- **Schools do not yet point to the page their ratios came from.** That needs a change to a published file.
- **Practice allocation dates for Wales, 14 to 16 June 2027, are not in staging.** The research holds them, but not among the rows it marks as verified on 25 December, and only those were built.
- **Rent is not refreshed by itself.** The next figures are due on 20 January 2027. The research has to make its tables again first.
