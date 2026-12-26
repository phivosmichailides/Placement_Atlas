# Placement Atlas for medicine and dentistry

A preview that adds medicine and dentistry next to the pharmacy planner. It lives in `/pathways/`, is switched off on the live site, and changes one pharmacy file: the offline worker, so that it leaves these pages alone.

**Try it on your own computer** (Python 3 is enough):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/pathways/`.

**After changing anything in `pathways/`**, run this, or the tests fail. It gives the files a new version, so people who have visited before get the change:

```bash
python3 scripts/pathways/stamp.py
```

## Where each deliverable is

| | Deliverable | Where |
| --- | --- | --- |
| 1 | Architecture audit | [01-audit.md](01-audit.md) |
| 2 | Proposed architecture | [02-architecture.md](02-architecture.md) |
| 3 | Database migration plan | [03-database.md](03-database.md), `supabase/expansion/` |
| 4 | Reusable and profession-specific components | [02-architecture.md](02-architecture.md#what-is-shared-and-what-is-not) |
| 5 | Working imports | [04-data.md](04-data.md), `scripts/pathways/` |
| 6 | Medicine preview | `/pathways/#/medicine/overview` |
| 7 | Dentistry preview | `/pathways/#/dentistry/overview` |
| 8 | Screenshots | [screenshots.md](screenshots.md) |
| 9 | Test results | [05-testing-and-security.md](05-testing-and-security.md) |
| 10 | Data coverage | [04-data.md](04-data.md#coverage) |
| 11 | Security assessment | [05-testing-and-security.md](05-testing-and-security.md#security) |
| 12 | Roadmap | [06-launch.md](06-launch.md#roadmap) |
| 13 | Running costs | [06-launch.md](06-launch.md#running-costs) |
| 14 | Release blockers | [06-launch.md](06-launch.md#release-blockers) |
| 15 | Decisions for the owner | [06-launch.md](06-launch.md#decisions-for-the-owner) |
| 16 | Platform sprint: the plan, and what was built differently | [07-platform-design.md](07-platform-design.md) |
| 17 | Imports and data quality | [08-imports-and-quality.md](08-imports-and-quality.md) |
| 18 | How the match works, with an example to check by hand | [09-match.md](09-match.md) |
| 19 | Production review, migration plan and rollback plan | [10-production-review.md](10-production-review.md) |
| 20 | Preparing for the phone app | [11-native-preparation.md](11-native-preparation.md) |
| 21 | Sprint log, and everything still open | [12-sprint-log.md](12-sprint-log.md) |
| 22 | Staging preview | See below |

## How to see staging

Staging holds unfinished features and unpublished data. It is not for real decisions.

| Where | How |
| --- | --- |
| On your own computer | It is on by default. Start the server as above and open `http://localhost:8000/pathways/` |
| On the live site, after this work is merged | `https://placementatlas.co.uk/pathways/?beta=on&stage=on`. Both parts are needed the first time, and the browser remembers them |
| To turn it off, anywhere | "Turn staging off" in the bar at the top, or add `?stage=off` |

Someone with the invite link alone sees the pages they had before. Pictures are in [screenshots.md](screenshots.md#staging-preview).

**To go back:** the code before this work is commit `dccd509`. Deleting `pathways/`, `scripts/pathways/`, `tests/pathways/`, `supabase/expansion/`, `docs/expansion/` and `.github/workflows/pathways.yml` removes all of it, apart from the few lines about `pathways` in `sw.js`, which then do nothing.
