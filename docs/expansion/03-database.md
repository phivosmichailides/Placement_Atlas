# 3. Database plan

**Nothing has been applied to Supabase.** The preview works without it. The SQL is in `supabase/expansion/`, outside the `migrations` folder so that no tool runs it by accident.

| File | What it does |
| --- | --- |
| `001_multi_profession.sql` | Adds the new tables, access rules and loader. Does not touch the pharmacy table. |
| `001_multi_profession_down.sql` | Removes all of it. |
| `test.sh` | Runs both on a temporary Postgres with 32 checks, then deletes it. |

## Tables

- **Shared:** `professions`, `recruitment_cycles`, `data_releases`, `data_sources`, `timeline_events`, `allocation_rules`, `sites`
- **Medicine:** `foundation_schools`, `school_demand`, `programme_groups`, `programmes`, `programme_placements`
- **Dentistry:** `dental_schemes`, `scheme_results`, `dental_practices`, `scheme_practices`
- **People:** `profession_workspaces`, `beta_access`

Employers are a field on each placement, and supervisors are not stored, because no source gives them in a form that can be checked. Both can become tables later without changing these.

## Rules the database enforces

- People can read a catalogue only if the profession is open to them and the release is published.
- People can read and change only their own choices, and cannot invite themselves to the beta.
- Every record must name a source in the same release. Links cannot cross releases.
- Fictional data is refused.
- Ranks are refused for schemes with fewer than five trainees.
- A loaded Oriel file cannot be saved to an account.
- A save from an out-of-date device is refused, not merged silently.

## Order of work

1. Back up the database and test a restore.
2. Run `001_multi_profession.sql` on a separate test project. Run `test.sh` and Supabase's security adviser.
3. Run it on the live project. Both professions stay `off`, so nothing is visible.
4. Load a release with `atlas_private.load_release`, check it, then publish it.
5. Add people to `beta_access` and set the profession to `beta`.
6. Add sign-in to `/pathways/`, with a clear choice before device data is copied to an account.
7. Before that sign-in opens to anyone, add the new tables to the account export, account deletion and privacy page. Deleting an account already removes its rows.

**To undo:** export `profession_workspaces`, then run the down file. The test confirms that this leaves the database as it was.
