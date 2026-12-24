# 2. How it is built

```mermaid
flowchart LR
  S[Official pages and files] --> P[scripts/pathways<br>fetch, read, check, compare]
  P --> R[Release files<br>pathways/data]
  P --> H[Held releases<br>this computer only]
  F[Person's own Oriel file] --> I[Read in the browser<br>kept in IndexedDB]
  R --> C[Catalogue]
  H --> C
  I --> C
  C --> E[Shared engine<br>scoring, ranking, dates, export]
  M[Medicine rules] --> E
  D[Dentistry rules] --> E
  E --> U[Pages]
```

**A separate folder, not a change to the app.** `/pathways/` uses JavaScript modules and has its own style sheet, storage, offline worker and security policy. One pharmacy file changes: `sw.js`, the offline worker, now ignores `/pathways/`. Without that, a pharmacy user who lost connection on a first visit saw the pharmacy home page instead. A test checks that no other pharmacy file changes.

**A shared core with an extension for each profession.** Cycles, releases, sources, dates, rules and places are common. Schools, groups, programmes and placements belong to medicine. Schemes, practices and trainers belong to dentistry. Nothing is stored as an empty pharmacy column.

**Releases.** Each import is one file for one profession and one cycle, with the address, date and fingerprint of every source. Two cycles are never mixed. Identifiers are built from the cycle and the official code (`med:ukfp:2027:severn:…`), so a newer copy keeps a person's ranking.

**One version for every file.** Browsers keep a file for up to four hours, so each address in `/pathways/` ends in a version (`?v=…`) that all the files share. `scripts/pathways/stamp.py` writes it, and `build.py` runs that for new data. A page therefore asks only for files of its own release, and a correction reaches a returning visitor once the page itself refreshes, which takes up to about ten minutes. After undoing a release, run `stamp.py` again, because the earlier version's addresses may already hold newer files.

## Recommendations

Each person says what matters and how much. The engine then gives a range, not a single number.

- **Must-haves** remove an option, and say why. An option is never removed because something is unknown.
- **Unknowns count as neither for nor against.** They sit in the middle and widen the range. If more than half is unknown there is no score.
- **Scores are rounded to 5** and shown with a word such as "Good match".
- **Three things are kept apart:** fit with the person, training quality (never rated) and the chance of getting in (never estimated). Past demand is shown as a fact beside the score and never feeds into it.
- **A manual order always wins.** Suggest an order never moves what the person has placed by hand, and can be undone.
- **What if:** Compare shows how the order changes with other weightings.

## What is shared, and what is not

| Shared by every profession | Medicine only | Dentistry only |
| --- | --- | --- |
| `core/score.js` scoring and reasons | Schools, groups, programmes | Schemes, practices, trainers |
| `core/ranking.js` lists, undo, suggested order | F1 and F2 timeline | Scheme and practice shown as two steps |
| `core/csv.js`, `xlsx.js`, `import.js` files | Specialty mix | Past scheme ranks |
| `core/dates.js` deadlines and calendar export | Oriel spreadsheet import | Equipment and interests |
| `core/geo.js`, `ui/map.js` distance and maps | Two-pass allocation example | Scottish matching, seven trainers |
| `core/store.js`, `idb.js`, `flags.js` | Travel for each placement | Visit planner |
| `ui/parts.js`, page frame, compare, preferences | Group step skipped in Northern Ireland | Rank-order allocation example |

**Reused from pharmacy without change:** Leaflet, the Plus Jakarta Sans font, the globe mark and the light and dark palette. Medicine and dentistry differ from pharmacy by one accent colour each.

**Left in pharmacy:** swipe mode, the Oriel simulator, sponsorship guides, member profiles and the language packs.
