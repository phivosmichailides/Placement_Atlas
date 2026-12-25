# 12. Sprint log and checkpoints

The newest entry is at the bottom. Each checkpoint is a pushed commit on `claude/zealous-fermat-3ea7qg`, so the work
can be picked up from there if a session ends.

## Checkpoint 0: before any change (25 December 2026)

**Code.** `main` at `38d7b57` when the baseline was taken, `642a6cc` when work began. Either commit restores the
site exactly; nothing in this sprint changes a pharmacy file.

**Live database.** Read only, at 10:35 UTC. Nothing was changed. One minute later the architecture session added the
account deletion function, which is its own work.

| Check | Result |
| --- | --- |
| Tables | `oriel_user_workspaces`, `atlas_member_profiles`, `atlas_member_handles`. Row level security on for all three |
| Rows | 6 accounts, 5 saved workspaces, 3 profiles, 3 usernames, 1 photo |
| Fingerprints | workspaces `8e326524aceda894926f79f1021b5e15`, profiles `99cd4dc4d9c6f3631118159d537e5b37`, usernames `df35a17aaf89a655f6cb5f8042063d76` |
| Security adviser | One warning: leaked-password protection is off |
| Performance adviser | Nothing |

A fingerprint is the MD5 of every row's MD5 in a fixed order. It shows whether saved data has changed without
copying anyone's data out of the database. The query is in `10-production-review.md`. A fingerprint changes when a
person saves, so compare it straight before and straight after a migration.

This is not a copy of the data. The project has no copy outside Supabase that this sprint can vouch for, and people's
saved choices do not belong in a public repository. Taking a real backup before the first migration is in the
migration plan, and is the owner's step.

**Tests before any change.**

| Test | Result |
| --- | --- |
| Medicine and dentistry rules and data | 54 of 54 |
| Import pipeline | 13 of 13 |
| Release files | 4 of 4 |
| Database rules, staged file 001 | 32 of 32 |
| Account deletion, pending file | 5 of 5 |
| Medicine and dentistry in a browser, with accessibility | 137 checks |
| Pharmacy unit tests | 123 of 125. The two failures are in `visa-map-regression.test.cjs` and were already recorded |
| Pharmacy asset versions and catalogue snapshot | Pass, 4,064 programmes |
| Pharmacy in a browser, local server | Pass: static pages, map navigation, learning guide, 25 languages on a phone, swipe mode restore, shortlist badge. Fail, as already recorded: `browser-smoke.cjs` (Undo button). Fail here and not caused by this work: `reliable-map-smoke.cjs` (36 of 4,064 map points without a network) |
