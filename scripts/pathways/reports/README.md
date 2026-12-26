# Data quality reports

Generated on 2026-12-25 by `python3 scripts/pathways/ingest/quality.py --write`. Do not edit by hand.

Each release has a full report beside this file. A gap is something the source did not say, or something not taken from it. It is never counted as zero, and never counted against an option.

- **Error**: the release must not be used until this is put right.
- **Warning**: a person should look.
- **Note**: worth knowing. Nothing to do.

| Release | About | Status | Errors | Warnings | Notes |
| --- | --- | --- | --- | --- | --- |
| `den-sample` | Fictional sample practices | fictional | 0 | 0 | 0 |
| `den-2027-schemes` | Dental schemes, pathways and dates | provisional | 0 | 0 | 3 |
| `med-sample` | Fictional sample programmes | fictional | 0 | 0 | 0 |
| `med-ukfp-2027-schools` | UK Foundation Programme 2027: schools and dates | confirmed | 0 | 1 | 39 |
| `den-rent-2026-11` | Average private rent by dental region, November 2026 | provisional | 0 | 0 | 0 |
| `den-2026-scheme-facts` | What the 2026 dental scheme packs said | historical | 0 | 0 | 42 |
| `den-2027-welsh-offers` | Wales: the rural offer (WERO) and academic posts, 2027 dates | provisional | 0 | 1 | 2 |
| `med-rent-2026-11` | Average private rent around foundation school towns, November 2026 | provisional | 0 | 0 | 0 |
| `med-ukfp-2027-step` | UK Foundation Programme 2027: the STEP form | provisional | 0 | 0 | 2 |

## Fictional sample practices

`den-sample`, dentistry, cycle sample. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| schemes | 1 |
| practices | 12 |
| schemePractices | 12 |

| Field | Given | Missing |
| --- | --- | --- |
| schemes: past results | 0 of 1 | 1 |
| practices: postcode | 0 of 12 | 12 |
| practices: map position | 12 of 12 | 0 |
| practices: facilities | 9 of 12 | 3 |
| practices: number of surgeries | 9 of 12 | 3 |

| Records by reuse | Records by licence |
| --- | --- |
| own work: 25 | own-work: 25 |

Made-up data, so there is no outside source to date.

No findings.

## Dental schemes, pathways and dates

`den-2027-schemes`, dentistry, cycle 2027. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| timeline | 16 |
| rules | 7 |
| pathways | 4 |
| schemes | 86 |

| Field | Given | Missing |
| --- | --- | --- |
| timeline: start date | 14 of 16 | 2 |
| timeline: end date | 8 of 16 | 8 |
| schemes: past results | 86 of 86 | 0 |

| Records by reuse | Records by licence |
| --- | --- |
| facts-and-links: 13, publish: 100 | none-stated: 13, ogl-3.0: 100 |

9 sources. The oldest was last read 1 day before this report, the newest 1 day. Read by the research session and not by the importer: 0. Read with no copy kept: 0. Not dated: 0.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| review.incomplete | note | 1 | 2027 schemes: The official list of schemes and post numbers for September 2027 is not out. It is due by April 2027. Schemes shown are those that took trainees in 2025. |
| review.structure-change | note | 2 | 2017 to 2020 popularity: The regions were redrawn before 2023, so these years cannot be lined up with today's schemes. The workbook is kept but not shown. |

## Fictional sample programmes

`med-sample`, medicine, cycle sample. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| schools | 1 |
| groups | 2 |
| programmes | 40 |
| programmes.posts | 240 |
| sites | 4 |

| Field | Given | Missing |
| --- | --- | --- |
| schools: linked medical schools | 0 of 1 | 1 |
| schools: past first preferences | 0 of 1 | 1 |
| programmes: number of places | 0 of 40 | 40 |
| programmes.posts: specialty | 240 of 240 | 0 |
| programmes.posts: site | 216 of 240 | 24 |
| sites: postcode | 0 of 4 | 4 |
| sites: map position | 4 of 4 | 0 |

| Records by reuse | Records by licence |
| --- | --- |
| own work: 47 | own-work: 47 |

Made-up data, so there is no outside source to date.

No findings.

## UK Foundation Programme 2027: schools and dates

`med-ukfp-2027-schools`, medicine, cycle 2027. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| timeline | 14 |
| rules | 6 |
| schools | 18 |
| schools.towns | 263 |

| Field | Given | Missing |
| --- | --- | --- |
| timeline: start date | 11 of 14 | 3 |
| timeline: end date | 9 of 14 | 5 |
| schools: linked medical schools | 18 of 18 | 0 |
| schools: past first preferences | 18 of 18 | 0 |
| schools.towns: map position | 225 of 263 | 38 |

| Records by reuse | Records by licence |
| --- | --- |
| facts-and-links: 38 | none-stated: 38 |

22 sources. The oldest was last read 1 day before this report, the newest 1 day. Read by the research session and not by the importer: 0. Read with no copy kept: 0. Not dated: 0.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| source.not-pointed-at | warning | 1 | ukfp-ratios is listed as a source, but no record points to it. Facts taken from it cannot be traced to it. |
| geography.no-precision | note | 1 | 225 mapped places in schools.towns do not say how exact the position is. |
| review.not-mapped | note | 38 | East of England: North Hertfordshire: This is an area, could mean more than one place, or was not found in the gazetteer. Listed but not drawn on the map. |

## Average private rent by dental region, November 2026

`den-rent-2026-11`, dentistry, cycle 2027. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| areaFacts | 12 |

| Field | Given | Missing |
| --- | --- | --- |
| areaFacts: one-bedroom rent | 10 of 12 | 2 |
| areaFacts: two-bedroom rent | 10 of 12 | 2 |

| Records by reuse | Records by licence |
| --- | --- |
| publish: 12 | ogl-3.0: 12 |

1 source. The oldest was last read 1 day before this report, the newest 1 day. Read by the research session and not by the importer: 1. Read with no copy kept: 0. Not dated: 0.

No findings.

## What the 2026 dental scheme packs said

`den-2026-scheme-facts`, dentistry, cycle 2026. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| schemeFacts | 43 |

| Field | Given | Missing |
| --- | --- | --- |
| schemeFacts: usual study day | 32 of 43 | 11 |
| schemeFacts: officially stated places | 0 of 43 | 43 |
| schemeFacts: how practices were allocated | 43 of 43 | 0 |
| schemeFacts: year the process belongs to | 35 of 43 | 8 |

| Records by reuse | Records by licence |
| --- | --- |
| facts-and-links: 8, publish: 35 | ogl-3.0: 35, ogl-unconfirmed: 8 |

43 sources. The oldest was last read 1 day before this report, the newest 1 day. Read by the research session and not by the importer: 43. Read with no copy kept: 0. Not dated: 0.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| review.not-used | note | 14 | All: Contracts with foundation-dentist activity (no scheme names): This row about how practices are allocated is not about a 2026 scheme pack. |
| review.unmatched-name | note | 28 | East of England: Bedfordshire Scheme: Not used, because no scheme that took trainees from 2023 to 2025 has this name in this region. The research has for it: study day Friday. |

## Wales: the rural offer (WERO) and academic posts, 2027 dates

`den-2027-welsh-offers`, dentistry, cycle 2027. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| timeline | 11 |
| rules | 2 |
| conflicts | 1 |
| conflicts.values | 2 |

| Field | Given | Missing |
| --- | --- | --- |
| timeline: start date | 11 of 11 | 0 |
| timeline: end date | 9 of 11 | 2 |

| Records by reuse | Records by licence |
| --- | --- |
| facts-and-links: 15 | no-republishing: 15 |

4 sources. The oldest was last read 1 day before this report, the newest 0 days. Read by the research session and not by the importer: 4. Read with no copy kept: 2. Not dated: 0.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| conflict.declared | warning | 1 | Sources disagree about start of den:dft:2027:date:wero-offers: 2027-03-23 (heiw-wero-dates); 2027-04 (heiw-wero). Not settled. |
| source.read-by-hand | note | 2 | heiw-academic-dates was not downloaded by the importer: The dates are only in a picture. The research session read them from it by eye. No copy was kept, so there is no fingerprint to compare a later copy with. |

## Average private rent around foundation school towns, November 2026

`med-rent-2026-11`, medicine, cycle 2027. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| areaFacts | 263 |

| Field | Given | Missing |
| --- | --- | --- |
| areaFacts: one-bedroom rent | 214 of 263 | 49 |
| areaFacts: two-bedroom rent | 214 of 263 | 49 |

| Records by reuse | Records by licence |
| --- | --- |
| publish: 263 | ogl-3.0: 263 |

1 source. The oldest was last read 1 day before this report, the newest 1 day. Read by the research session and not by the importer: 1. Read with no copy kept: 0. Not dated: 0.

No findings.

## UK Foundation Programme 2027: the STEP form

`med-ukfp-2027-step`, medicine, cycle 2027. Checked on 2026-12-25.

| Holds | Records |
| --- | --- |
| timeline | 1 |

| Field | Given | Missing |
| --- | --- | --- |
| timeline: start date | 1 of 1 | 0 |
| timeline: end date | 1 of 1 | 0 |

| Records by reuse | Records by licence |
| --- | --- |
| facts-and-links: 1 | none-stated: 1 |

1 source. The oldest was last read 0 days before this report, the newest 0 days. Read by the research session and not by the importer: 1. Read with no copy kept: 1. Not dated: 0.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| review.incomplete | note | 1 | Applicant ranks released: Not built. No date is printed at the source: no date published. The phrase first recorded here was not on the timeline page on 25 December 2026, so check the source by hand. |
| source.read-by-hand | note | 1 | ukfp-step was not downloaded by the importer: Read on the official page by the research session. No copy was kept, so there is no fingerprint to compare a later copy with. |

## Between releases

Compared 9 releases on 2026-12-25: the same id twice, the same event with two dates, and registered sources that nothing uses.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| source.not-used | note | 14 | dft-offers is registered, but no record in these releases points to it. |

## Dates set against the research

The research session collected the same dates separately, and read the official pages again on 2026-12-25. Comparisons made: 87. The same: 86. Different: 1. Research events with no date printed at the source: 5. Research events for this cycle that were not compared: 54. They are in no release, or only in a staging release made from the same research.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| conflict.official-pages | note | 1 | “Upgrades end”: the official pages give 2027-06-03T14:00 and 2027-06-03T16:00 for its end. The release says 2027-06-03T14:00, with the note: Official pages disagree: one says 2pm, another 4pm. Work to 2pm. |
| research.not-printed-at-source | note | 5 | England, “Severn 2027 programme list first published”: not printed at source on 2026-12-25 (https://southwest.pgmdeducation.nhs.uk/foundation/severn-foundation-school/severn-recruitment/two-year-programmes/). |
