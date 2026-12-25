# Handover: medicine and dentistry expansion

Checkpoint written 25 December 2026 (UTC) so that a new session, or the same session on a different model, can carry on without repeating finished work. Read this first, then the two indexes it points to.

This file is in a public repository. It holds no commercial terms, no contact details and no named people. Those are kept privately by the project owner.

## Rules for whoever picks this up

1. **Do not restart, re-research or rebuild.** The research, the preview and the phone app already exist and are merged. Improve them.
2. **Do not touch the pharmacy product.** Everything for medicine and dentistry lives in `pathways/`, `scripts/pathways/`, `tests/pathways/`, `supabase/expansion/`, `docs/expansion/` and `research/medicine-dentistry-expansion/`.
3. **Check git and the open pull requests before writing any status.** Other sessions are working in this repository (see "Other sessions"). `main` moved once while this file was being written.
4. **Nothing is sent to anyone without the owner's approval.** Letters and outreach are drafts.
5. **Do not invent missing data.** Where a list, a date or a number is not published, say so.

## Where things are

| What | Where | State |
| --- | --- | --- |
| Research: 15 documents and 29 tables | [research/medicine-dentistry-expansion/](../../research/medicine-dentistry-expansion/README.md) | Merged in pull request 113. Checked by a second pass: 243 claims, corrections applied |
| How this brief maps onto that research | [20-brief-coverage.md](../../research/medicine-dentistry-expansion/20-brief-coverage.md) | Added in this session |
| Structured specifications for the build session | [research/medicine-dentistry-expansion/spec/](../../research/medicine-dentistry-expansion/spec/README.md) | Added in this session |
| Cost of living, with rent tables for foundation school towns | [22-cost-of-living.md](../../research/medicine-dentistry-expansion/22-cost-of-living.md) | Added in this session |
| Ways to reach applicants, and the launch plan by date | [21-distribution-and-launch.md](../../research/medicine-dentistry-expansion/21-distribution-and-launch.md), `data/distribution_channels.csv` | Added in this session. Nine medical societies were contacted on 25 December, and nobody else |
| Working preview of both professions | `/pathways/`, described in [README.md](README.md) | Merged in pull requests 115, 116, 118, 119 and 121. Open by invite link only |
| Phone app (iPhone and Android wrapper) | `mobile/`, `.github/workflows/mobile.yml`, `testflight.yml` | Merged in pull requests 117, 120, 122 and 123 |
| Database plan for accounts | `supabase/expansion/`, [03-database.md](03-database.md) | Written and tested locally. **Not applied** to the live project |
| Database migration history | `supabase/migrations/` | Pull request 124 merged on 25 December 2026. It records what the live project already had |
| Commercial assessment (document 18) and outreach drafts | Held privately by the owner | Not in this repository, by the owner's decision |

## Branches and pull requests on 25 December 2026

Re-check with `git fetch origin main && git log --oneline -5 origin/main` and the open pull request list. This table goes stale quickly.

| Branch | Owner | State |
| --- | --- | --- |
| `main` | | Pull request 126 (this handover, the specifications and the channel register) was merged on 25 December 2026. Deploys to the live site on every merge |
| `claude/intelligent-cori-civxg0` | This session | Restarted from `main` after pull request 126. Now holds the cost-of-living assessment. Research files only, no code |
| `claude/inspiring-hopper-6mkijb` | Architecture session | Pull request 125, a fix to the phone app check, was merged on 25 December 2026 |
| `claude/fervent-wright-5scjih` | Earlier research session | Merged. Nothing open |

Seventeen older pull requests (numbers 18 to 86) are also open. They are pharmacy work from November and are not part of this expansion. Leave them alone.

## Other sessions

| Session | What it owns | Coordination rule |
| --- | --- | --- |
| Placement Atlas multi-profession architecture | `pathways/` code, tests, the phone app, Supabase | Do not edit its files from a research session. It has said it will switch on account deletion in the live database now that pull request 124 is merged. That is its job, not this one's |
| Placement Atlas medicine/dentistry expansion (started 24 December) | The research documents and pull request 124 | Finished. Its documents are the base for this session |
| Placement Atlas engineering sprint (branch `claude/zealous-fermat-3ea7qg`, pull request 128) | A staging area (`pathways/staging/`), an import and data-quality layer (`scripts/pathways/ingest/`), new modules under `pathways/app/`, a second staged SQL file, and `docs/expansion/07` to `12` | It reads this folder's tables and specifications as inputs and does not edit them. This session does not edit its files. Tell it before touching `pathways/`, `scripts/pathways/`, `tests/pathways/` or `supabase/expansion/` |
| Placement Atlas multi-profession expansion (started from a phone on 25 December) | Not known | It can only be read from one of the owner's own devices. If it was given the same brief as this one, its output should be compared with this before either is merged |

Only one session should merge any given pull request. The owner tells one of them.

## Decisions already made (do not reopen without the owner)

| Decision | Why | Where recorded |
| --- | --- | --- |
| Medicine first, dentistry second and smaller | About ten times the audience; a capable free dental map already exists | [Executive report](../../research/medicine-dentistry-expansion/01-executive-report.md) |
| One `/pathways/` folder for both professions, with its own storage and offline worker | A fault there must not reach pharmacy. The separation that matters is between the rules | [02-architecture.md](02-architecture.md) |
| Closed by default; open by invite link (`?beta=on`) | Merging is deploying | [06-launch.md](06-launch.md), `pathways/app/core/flags.js` |
| Free, no account, the applicant's own Oriel export read on their own device | No open national programme list exists, and most lists need permission to republish | [16-licensing.md](../../research/medicine-dentistry-expansion/16-licensing.md) |
| The "hide" rule is never shared between professions | In medicine an unranked programme can still be given at random. In dentistry a "Not wanted" scheme is not offered | [Executive report](../../research/medicine-dentistry-expansion/01-executive-report.md) |
| No chance-of-allocation figure, no reviews or ratings, no trainer or supervisor profiles | Past competition is not a forecast; the others carry clear harm | [13-feature-priorities.md](../../research/medicine-dentistry-expansion/13-feature-priorities.md) |
| No contact details or named people in published data | Pull request 114 removed them from the pharmacy catalogue | Commit `31658e9` |
| Sites that ask AI agents not to fetch them are opened by hand only | Respect for the site's stated wishes | `access_note` in `source_register.csv` |
| The commercial assessment stays out of the public repository | Owner's decision | [Research README](../../research/medicine-dentistry-expansion/README.md), row 18 |
| Recommendations stay independent. Payment never changes a ranking | Owner's instruction in the brief of 25 December | [spec/principles.json](../../research/medicine-dentistry-expansion/spec/principles.json) |

## What was checked in this session, and how

Run on 25 December 2026 on `main` at `38d7b57`:

| Check | Result |
| --- | --- |
| `python3 scripts/pathways/validate.py` | 4 release files pass |
| `python3 scripts/pathways/stamp.py --check` | Version is up to date |
| `python3 -m unittest discover -s tests/pathways` | 13 of 13 pass |
| `node --test tests/pathways/*.test.mjs` | 54 of 54 pass |
| `python3 scripts/check_asset_versions.py` | 129 versioned files match |
| Live site, opened in a browser | `/pathways/` says "Not open yet" for medicine and dentistry. With the invite link, the medicine overview opens and shows the test-version notice |
| All 30 dates in the preview's two data files, against the official pages | All confirmed. Details in [21-distribution-and-launch.md](../../research/medicine-dentistry-expansion/21-distribution-and-launch.md#dates-re-checked-on-25-december-2026) |

**Not run in this session, so taken from [05-testing-and-security.md](05-testing-and-security.md) as written:** the browser tests (137 checks), the accessibility checks, the database tests, and the pharmacy test suites. That document lists three pharmacy test failures that were already present before the expansion.

**Not checked by anyone yet:** a real 2027 Oriel medicine export, real phones other than through the automated app check, Safari and Firefox, screen readers with real users, and any student's opinion. No competitor has been tried behind its sign-in.

## What is outstanding

In the order the calendar forces. Dates are in [recruitment_timeline.csv](../../research/medicine-dentistry-expansion/data/recruitment_timeline.csv) and were re-checked on 25 December (see [data/milestone_reverification_2026-12-25.csv](../../research/medicine-dentistry-expansion/data/milestone_reverification_2026-12-25.csv)).

| By | Task | Needs the owner? |
| --- | --- | --- |
| Before any payment, prize or grant is accepted | Read the three checks at the top of the owner's private commercial file | Yes |
| Build session | Add the support-needs form window (1 March to 12 May 2027) and the four Welsh dental dates to the preview's data files. They are already in `recruitment_timeline.csv`, and the engineering session (pull request 128) is taking them into staging first | Owner decides when they go live |
| About 27 January 2027 | Replies are due to the seven reuse permission requests, which the owner sent on 25 December 2026. Routes are in [16-licensing.md](../../research/medicine-dentistry-expansion/16-licensing.md#where-each-request-goes). Until a body agrees, keep its lists out of published data | Yes: the owner reads the replies |
| 5 January | Try the rival medicine tools by hand, using the [checklist](../../research/medicine-dentistry-expansion/23-rival-tools-checklist.md). One was offline on 25 December and one asks AI agents not to read it | Yes: needs a person and accounts |
| From 4 January | Answer replies from the nine medical student societies written to on 25 December: Southampton, Leeds, Aberdeen, Exeter, Glasgow, Warwick, UEA, Keele and Ulster. Send the invite link to anyone who offers to test. **Do not write to these societies again before about 11 January, and then once only** | Yes: the owner replies |
| From 11 January | Interview medical applicants, using the [interview kit](../../research/medicine-dentistry-expansion/interview-kit/README.md). These run as product feedback, not research, as decided on 25 December | Yes |
| 22 January | Decide whether students want this beyond what they already use | Yes |
| Before 10 February | Open the medicine dates, rules and school guide to everyone, after the three release blockers in [06-launch.md](06-launch.md) | Yes: decision to open |
| 25 February | Test the import with a real export from a volunteer in Northern Ireland | Yes: finding a volunteer |
| 18 to 31 March | Programme ranking. Fixes only | |
| By 7 April | Load the 2027 dental scheme list if it is published | |
| Before accounts | Apply `supabase/expansion/001_multi_profession.sql` to a test project first | Yes |

## Active processes

None are left running by this session. The research helpers it started on 25 December have finished and their results are in the files listed above. No server, watcher or scheduled task was started.

## Exact next action

1. `git fetch origin main && git log --oneline -5 origin/main`, then list open pull requests, and correct the tables above if anything has moved.
2. Open [20-brief-coverage.md](../../research/medicine-dentistry-expansion/20-brief-coverage.md). Its last section lists what is still thin, in order.
3. Take the first item there. Do not start from the brief again.
