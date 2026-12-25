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

9 sources. The oldest was last read 1 day before this report, the newest 1 day. Read by a person: 0. Not dated: 0.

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

22 sources. The oldest was last read 1 day before this report, the newest 1 day. Read by a person: 0. Not dated: 0.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| source.not-pointed-at | warning | 1 | ukfp-ratios is listed as a source, but no record points to it. Facts taken from it cannot be traced to it. |
| geography.no-precision | note | 1 | 225 mapped places in schools.towns do not say how exact the position is. |
| review.not-mapped | note | 38 | East of England: North Hertfordshire: This is an area, could mean more than one place, or was not found in the gazetteer. Listed but not drawn on the map. |

## Between releases

Compared 4 releases on 2026-12-25: the same id twice, the same event with two dates, and registered sources that nothing uses.

| Finding | Severity | How many | First one |
| --- | --- | --- | --- |
| source.not-used | note | 14 | dft-offers is registered, but no record in these releases points to it. |
