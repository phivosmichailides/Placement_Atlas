# Structured specifications

Machine-readable versions of the research, for the session that builds the product. Written on 25 December 2026.

**The documents are the source.** These files are lifted from their tables by [build_spec.py](build_spec.py), so the two cannot drift apart by hand. After changing a research document, run this from the repository root:

```bash
python3 research/medicine-dentistry-expansion/spec/build_spec.py .
```

| File | What it holds | Lifted from |
| --- | --- | --- |
| [principles.json](principles.json) | The rules the product must keep: independence from payment, safety, privacy, sources | The owner's brief and documents 1, 12, 13, 14 and 16 |
| [process_map_medicine.json](process_map_medicine.json) | The ten stages of the UK Foundation Programme: what the applicant decides, who decides the outcome, what they know at that point | [Document 2](../02-medicine-pathway.md) |
| [process_map_dentistry.json](process_map_dentistry.json) | The three dental routes, step by step, and the rule that links them | [Document 3](../03-dentistry-pathway.md) |
| [features.json](features.json) | Every idea assessed with its verdict, the build order, the first-release screens, the stop conditions and the success measures | Documents [13](../13-feature-priorities.md) and [14](../14-first-release.md) |
| [owner_feature_list.json](owner_feature_list.json) | The functions the owner listed on 25 December, each tied to its assessment | The brief and `features.json` |
| [launch_calendar.json](launch_calendar.json) | The build calendar, working back from official dates | [Document 17](../17-effort-estimate.md) |
| [data_coverage.json](data_coverage.json) | What is known, partly known and unknown, by nation | [Document 11](../11-coverage-and-limitations.md) |

[build_rent_tables.py](build_rent_tables.py) is a second script. It rebuilds the three rent tables in [data/](../data/) from the ONS rents workbook, and is described in the [cost of living document](../22-cost-of-living.md#how-the-table-was-made).

## How these join to the preview

- `timeline_ids` in the two process maps are the `id` values in `pathways/data/medicine.json` and `pathways/data/dentistry.json`. Dates are not repeated here, so there is one place to correct them.
- Rule wording for applicants lives in the same two data files, under `rules`.
- The tables in [data/](../data/) are already machine-readable. The [data guide](../05-data-guide.md) explains each column.

## Limits

- `preview_status` in `features.json` was filled from the screenshots in `docs/expansion/`, not by running the preview. Blank means "not confirmed in this pass", not "missing".
- The dental process map was written out by hand from document 3, because that document describes the route in prose. Check it against the document if either changes.
- Nothing here is a forecast. No file holds individual programmes, practices, trainers or applicants.
