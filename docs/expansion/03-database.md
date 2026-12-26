# 3. Database plan

**Nothing has been applied to Supabase.** The preview works without it. The SQL is in `supabase/expansion/`, outside the `migrations` folder so that no tool runs it by accident.

| File | What it does |
| --- | --- |
| `001_multi_profession.sql` | Adds the first tables, access rules and loader. Does not touch the pharmacy table. |
| `002_platform_model.sql` | Adds to 001: shared facts for any profession, fuller source records, safe corrections, and tables for each person's choices. Does not touch the pharmacy table. |
| `002_platform_model_down.sql` | Removes 002 and leaves 001 as it was. |
| `001_multi_profession_down.sql` | Removes 001. |
| `test.sh` | Runs all four on a temporary Postgres with 395 checks, then deletes it. |

```bash
bash supabase/expansion/test.sh
```

The number of checks grows when a staging or held release is added.

## Tables

Medicine and dentistry keep tables of their own. What every profession has is shared. A profession with no tables of its own uses the general ones.

**From 001**

- **Shared:** `professions`, `recruitment_cycles`, `data_releases`, `data_sources`, `timeline_events`, `allocation_rules`, `sites`
- **Medicine:** `foundation_schools`, `school_demand`, `programme_groups`, `programmes`, `programme_placements`
- **Dentistry:** `dental_schemes`, `scheme_results`, `dental_practices`, `scheme_practices`
- **People:** `profession_workspaces`, `beta_access`

**From 002**

| For | Tables |
| --- | --- |
| Places | `countries`, `regions` |
| How training works | `training_pathways`, `pathway_details`, `allocation_stages` |
| Any profession | `catalogue_items`, `item_rotations`, `item_sites`, `employers`, `specialties`, `compensation`, `working_hours`, `eligibility_rules` |
| Facts to read | `scheme_facts` (last year's dental packs), `area_facts` (rent) |
| Where facts came from | `record_lineage`, `data_conflicts`, `quality_reports`, and a private log of who loaded and published each release |
| People | `user_preferences`, `user_shortlist_items`, `user_rankings`, `user_ranking_items`, `user_saved_searches` |

Supervisors are not stored, because no source gives them in a form that can be checked, and they are named people.

**Does it fit a profession nobody planned for?** The test loads the whole pharmacy catalogue into the general tables: 4,064 programmes, 5,716 rotations, and pay, hours and a sponsorship rule for each. Its source is given as "on hold", so it loads as a draft, and the test checks that it cannot be published. It is made in a temporary folder and is never in the repository.

## Rules the database enforces

**Lists and facts**

- People can read a catalogue only if the profession is open to them and the release is published.
- Every record must name a source in the same release. Links cannot cross releases.
- Fictional data is refused.
- A release cannot be published if any of its sources is on hold, or has no recorded decision about reuse.
- Only one release of the same list can be published at a time.
- A published or withdrawn release cannot be edited, emptied or deleted. A correction is a new release.
- A draft tells visitors nothing, not even that a cycle exists.
- Ranks are refused for schemes with fewer than five trainees.
- Dates and figures are stored exactly as written, or refused. A missing value stays empty, and a published 0 stays 0.

**People**

- People can read and change only their own choices, and cannot invite themselves to the beta.
- When an invitation ends, a person can still read, export and delete what they saved. They cannot add to it.
- A loaded Oriel file cannot be saved to an account.
- A save from an out-of-date device is refused, not merged silently.
- A ranking belongs to one cycle, so last year's is still there next year. It has no gaps, and is saved whole.
- Limits for one person: 200 rankings, 5,000 options in one, 5,000 saved items, 200 saved searches, 100 sets of preferences, and 10 MB of text in each table.
- Deleting an account deletes everything it saved.

## Order of work

The full steps, with every command, are in [10-production-review.md](10-production-review.md#i-the-migration-plan). In short:

1. Back up the live database, and restore the copy to prove that it works.
2. Take fingerprints of the live tables.
3. Run 001, then 002, on a separate test project. Run Supabase's advisers. Load, publish and undo there.
4. Run both on the live project in a quiet hour. Both professions stay `off`, so nothing is visible. Compare the fingerprints.
5. Record both files in `supabase/migrations/`, and not before.
6. Load a release with the script from `to_database.py`, check it, then publish it.
7. Add people to `beta_access` and set the profession to `beta`.
8. Add sign-in to `/pathways/`, with a clear choice before device data is copied to an account.
9. Before that sign-in opens to anyone, add the new tables to the account export, account deletion and privacy page. `export_my_data` returns what the new tables hold, but not the pharmacy choices, profile, username or photo. Deleting an account already removes its rows.

## Correcting a published release

1. Give the corrected file a new id, and put the old id in `supersedes`.
2. Load it. It is a draft.
3. Replace the old one with it, in one step:

```sql
select atlas_private.supersede_release('new-id');
```

The old release is withdrawn and kept. If the correction was the mistake, go back in one step:

```sql
begin;
update public.data_releases set state = 'withdrawn' where id = 'new-id';
update public.data_releases set state = 'published', published_at = now() where id = 'old-id';
commit;
```

A draft that is not wanted is deleted. It cannot be withdrawn.

## To undo

Export what people saved, run `002_platform_model_down.sql`, then `001_multi_profession_down.sql`. The test confirms that undoing both leaves the database as it was. What each file deletes is in [10-production-review.md](10-production-review.md#j-the-rollback-plan).
