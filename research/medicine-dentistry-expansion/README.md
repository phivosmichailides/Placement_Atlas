# Medicine and dentistry expansion: research

Research into extending Placement Atlas to UK medical and dental graduates starting in 2027. Nothing here changes the pharmacy product, and nothing here is part of the live app.

**Start with the [executive report](01-executive-report.md).**

Checked on 24 December 2026. Every 2027 date in the preview was checked again on 25 December, and none had moved. Many 2027 dates are provisional, so use the official page linked beside each one before acting.

| | Document |
|---|---|
| 1 | [Executive report](01-executive-report.md) |
| 2 | [Medicine recruitment pathway](02-medicine-pathway.md) |
| 3 | [Dentistry recruitment pathway](03-dentistry-pathway.md) |
| 4 | [Regional differences](04-regional-differences.md) |
| 5 to 8 | [Guide to the timeline, sources, documents and datasets](05-data-guide.md), with the tables in [data](data/) |
| 9 | [Existing tools](09-competitors.md) |
| 10 | [Student needs](10-student-needs.md) |
| 11 | [Coverage and limitations](11-coverage-and-limitations.md) |
| 12 | [Matching models](12-personalisation-models.md) |
| 13 | [Feature priorities](13-feature-priorities.md) |
| 14 | [First release for each profession](14-first-release.md) |
| 15 | [Technical feasibility](15-technical-feasibility.md) |
| 16 | [Licensing and republishing](16-licensing.md) |
| 17 | [Effort and calendar](17-effort-estimate.md) |
| 18 | Commercial assessment: kept by the project owner, not published |
| 19 | [Questions to validate with students](19-validation-questions.md), with a ready-to-use [interview kit](interview-kit/README.md) |
| 20 | [The brief of 25 December 2026, and where each part is answered](20-brief-coverage.md) |
| 21 | [Reaching applicants, and the launch plan by date](21-distribution-and-launch.md) |
| 22 | [Cost of living: what can be compared honestly](22-cost-of-living.md) |
| 23 | [Trying the rival tools by hand: a checklist](23-rival-tools-checklist.md) |
| | [Structured specifications for the build session](spec/README.md) |

A working preview, built separately, is in [pull request 115](https://github.com/phivosmichailides/Placement_Atlas/pull/115). The executive report explains how the two fit together.

## Using the tables

- No table holds individual programmes, practices, trainers or applicants. Those lists are described and linked, because permission to republish them differs by owner.
- Join foundation schools on `school_key`, not on the name.
- A competition ratio or a past rank is history. It is not a chance of getting a place.
- Medicine and dentistry follow different rules. In medicine, an unranked programme can still be given at random. In dentistry, a scheme marked "Not wanted" is not offered while it stays there.

## How it was checked

A second pass tested 243 claims against the original sources: 163 were confirmed, 51 needed a qualification, 24 were wrong and 5 could not be checked. Corrections were applied. The [log](data/verification_log.csv) lists 213 of them; the rest concern the existing product or files that were left out.

Some websites ask AI agents not to fetch them. A few pages and files had already been fetched from such sites before this was noticed. Programme data from them was left out of the tables, and the source register marks them "open by hand".
