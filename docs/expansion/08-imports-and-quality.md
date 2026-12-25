# 8. Imports and data quality

Written 25 December 2026. This describes what the import layer does today. [04-data.md](04-data.md) describes how the published releases were made.

## The short version

- Five new releases are in staging. Nothing published has changed.
- Every published and staging release passes the checker, and the quality reports hold no errors. There are two warnings. One is about data that was already published. The other is a date in Wales that two official pages give differently.
- 87 date comparisons were made against the research session's tables. 86 agree. The other is a deadline that two official pages print differently, and our page already says so.
- Only dates that were read twice, and that no other official page contradicts, are called confirmed. Of the 12 dates in staging, that is three.
- 28 of last year's 71 dental scheme packs could not be matched to one scheme. They were left out and listed. None was guessed.
- The pharmacy catalogue fits the general shape. The result is not in the repository, only its totals.

## How an import works

| Step | What happens | Where |
| --- | --- | --- |
| Register | Each source gets an entry with its address, publisher, licence and what we may do with it | `sources.json` |
| Fetch | The page or file is saved as it was, with a date and a fingerprint. `robots.txt` is obeyed and a refusal is final | `fetch.py` |
| Build | Records are made. Each points to its source. Each changed value is recorded with the original and the rule | `build.py`, `ingest/research_csv.py` |
| Check | A release that breaks a rule is refused, before any file is replaced | `validate.py`, `ingest/spec.py` |
| Review | Anything uncertain goes on a list for a person | the review files |
| Report | What is missing, repeated, old, in dispute or in an odd place | `ingest/quality.py`, `ingest/crosscheck.py` |

The five staging releases were made from the research session's tables. Those tables came from the same official pages, collected on 24 December 2026. The dates were read again on 25 December, and a few were first found that day. To make them again:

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
| Original identifier | `originalId` or `code` on the record | What the source calls it. Published dental scheme names were not kept in the older release |
| Published name | `publishedName` on a dental scheme fact | Empty today. See "Study days and allocation methods" below |
| Retrieval date | `retrieved` | The day the file was downloaded |
| First seen | `firstRetrieved` | Recorded from the next fetch onwards |
| Verification date | `verifiedOn`, `verifiedBy` | The day the page was read again, and by which role. Never a person's name |
| Fingerprint | `sha256` | Shows whether the file has changed since. The checker refuses one that nobody is recorded as having taken |
| How it was read | `accessNote` | Only for a page that was read and not saved. It then has no retrieval date and no fingerprint |
| Licence | `licence`, `licenceUrl`, `attribution` | The credit line goes with the data |
| Reuse class | `reuse` | See "Licence rules" |

`sources.json` holds 94 sources: 45 from before, and 49 that came with the staging releases. The 49 are marked `"from": "research"`. The importer does not ask for them again, because the research register holds their dates and fingerprints.

Three sources have no fingerprint, because no copy was kept when they were read. Two are pictures on the Welsh site, and the dates were read from them by eye. One is the page about the STEP form. Nothing we hold says that these addresses refuse tools, so they are marked `notYetSaved` in `sources.json`. The next `fetch.py` will ask for them, and will leave them alone if the site's `robots.txt` says no. The release goes on saying that they were read by eye until a person has compared the saved copy with it. The quality report gives a warning until then.

The title, publisher, address, licence and credit line of a source are decided in `sources.json`. A release that says anything else is refused.

**The next fetch will change every source block once.** Each published source gains a `firstRetrieved` date at the next build, even if no page changed. That is expected.

## What is in staging

| Release | Holds | Status |
| --- | --- | --- |
| `med-ukfp-2027-step` | The dates of the STEP form, which passes support information to a foundation school: 1 March to 12 May 2027, 9am to 9am | Provisional |
| `den-2027-welsh-offers` | 11 dates for two separate Welsh applications: WERO, for rural practices, and academic posts | Provisional |
| `den-2026-scheme-facts` | What 43 of the 2026 scheme packs said: usual study day and how practices were allocated | Historical |
| `med-rent-2026-11` | Average private rent around 263 foundation school towns. 214 have a figure | Provisional |
| `den-rent-2026-11` | Average private rent for 12 dental regions. 10 have a figure | Provisional |

**STEP dates** use the stage "I have my foundation school", because the form goes to that school. No new stage was made.

They are marked as subject to change. The page was first found on 25 December, so it has been read only once.

**Three of the six WERO dates are marked confirmed:** applications, ranking and interviews. They were read from the picture on two days. The other three are subject to change:

- Shortlisting and allocation were first recorded on 25 December, so they count as read once.
- **Offers are in dispute.** The picture gives 23 to 31 March. The page it sits on says places are known in April. Both are in the release, under `conflicts`, and nobody has settled it.

**The academic dates are all marked as subject to change.** That picture does not say which posts it is for, and the page it sits on was not read again. Someone should check the Welsh dates with Health Education and Improvement Wales.

A later reading that agrees will confirm a date that was read once. A row with only a month, or for another year, is put on the review list and never given a day.

**Study days and allocation methods** are last year's. 32 of the 43 packs gave a study day. The process may belong to an earlier year than the pack, so the pack's own statement of the year is kept beside it. Abbreviations were written out, and nothing else in the wording was changed. The research notes were not used, because they hold venues and other free text.

**The packs' own titles are not recorded.** The research has two tables of these packs, and they often name the same document differently. Some names also carry the owner's initials, which the research added. So `publishedName` is left out until a person has read the title in each pack. The name that was used for matching is in the record of changes.

**None of the 43 has a stated number of places.** The seven packs that state one are all for London or Kent, Surrey and Sussex, and none of those matches a scheme in our list. The numbers are on the review list.

**Rent is provisional.** The figures are copied as published. The matching of places to areas is our own, and nobody else has checked it. The Office for National Statistics also calls the series official statistics in development.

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
| Declared disagreement | A conflict recorded in the release | 1 warning: the date of the WERO offers |
| Ratio | A published ratio that does not follow from its own numbers | 0 |
| Date | One event with two dates, in one release or in two. This is an error, unless `conflicts` holds both dates and says what was decided | 0 |
| Region | A place well outside its region | 0 |
| Outside the UK or the stated nation | A wrong or swapped position. Jersey, Guernsey and the Isle of Man are allowed, because schools list towns there | 0 |
| Postcode in a sentence | Something that could be a person's address | 0 |
| Replaced release | A release that says it replaces another, but is a list of something else, or is published beside it | 0 |
| No precision | A position that does not say how exact it is | 1 note, covering 225 school towns |
| Source not used by any record | A fact that cannot be traced | 1 warning: the page with the first-preference ratios. The figures are right, but each school points to its own page instead |
| Age of source | More than 60 days since it was read | 0. The oldest is 1 day |
| Not allowed to publish, or no verdict | A licence problem | 0 |
| Newer copy | What the page or file says changed after the release was made. A code on the page that changes every time does not count | 0 |
| Registered but not used | A source no record needs | 14 notes. Ten belong to the held releases |
| Review list | Things the builder could not settle | 84 items: 38 towns with no position, 28 scheme packs with no match, 14 rows that are not about scheme packs, 2 changes to dental schemes, 1 list not yet published and 1 event with no date |

The checker also refuses a phone number, an email address, or a title followed by a name, such as "Dr" and a surname. **It cannot recognise every name, address or list.** A person still has to read the free text before a release is published.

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

1. Read its quality report, its review list and its free text.
2. Add its id to `PUBLISHED` in `scripts/pathways/ingest/research_csv.py`, and run that script. The file moves to `pathways/data/`.
3. Add its row to `pathways/data/index.json`, and its review items, if any, to `pathways/data/review.json`. Nothing needs adding to `build.py`: a full build makes everything in `PUBLISHED`, after the dental schemes.
4. Add the file to the offline list in `pathways/sw.js`. Run `stamp.py`, then `quality.py --write`.
5. Run every check. The page must also be ready to show this kind of record with staging off.

### Loading a release into the database

```bash
python3 scripts/pathways/ingest/to_database.py pathways/staging/medicine-rent-2026-11.json
```

This prints a script. It connects to nothing. The script loads the release as a draft, with its record of changes and its quality report, all in one step or not at all. It gives no script for a made-up release, for a source that is not registered, or for anything the checker refuses. The licence and credit line always come from `sources.json`.

The database accepts a mapped site or practice only from latitude 49.8, so it would refuse one in Jersey or Guernsey. None is in any release.

## Licence rules

- `publish`: may be republished with its credit line.
- `facts-and-links`: single facts in our own words, with a link. No text is copied.
- `hold`: not published until the owner of the material agrees.
- **No recorded verdict means ask.** Nothing is built from such a source.
- No list of programmes or practices is published without permission. The checker goes by the source and not by the name of the table. A public or staging file may hold up to 10 facts from a source that is not `publish`, and up to 40 dates and rules. General items and sites need a `publish` source for every record.
- A table that `spec.py` does not describe is refused in a public or staging file.
- No names or contact details of people.

| Source | Class in staging | Why |
| --- | --- | --- |
| NHS England Dental Hub | `publish` | Open Government Licence v3.0, stated for the whole site. It was not checked file by file |
| Welsh and Northern Irish packs on that site | `facts-and-links` | They belong to other bodies, so the site's licence may not cover them |
| Health Education and Improvement Wales | `facts-and-links` | Its terms forbid republishing without permission |
| UK Foundation Programme Office | `facts-and-links` | No licence is stated |
| Office for National Statistics, rent | `publish` | Open Government Licence v3.0. The verdict, "use", is in the research's table of datasets. Its licence table covers only postcodes for this body, so **a row for rent should be added there**. The credit line follows the wording in the research's licensing document |

## The pharmacy catalogue

`ingest/pharmacy.py` maps the catalogue to the general shape, to show that a profession with no tables of its own fits. The pharmacy app does not use it, and its files are only read. The full result can be written only to a path outside the repository, however that path is spelled. The totals are in `reports/pharmacy-catalogue.summary.json`. The database test also loads it into the general tables, in a temporary database, and checks that it cannot be published.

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
