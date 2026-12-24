# Medicine and dentistry expansion: research

Research into extending Placement Atlas to UK medicine and dentistry. Nothing here changes the live pharmacy site.

> **Status: UNVERIFIED early data drop, 24 December 2026.** Each row carries its source, but the independent check against primary sources has not run yet. Do not show these figures to users until this notice is replaced.

## Rules for using this data

- Medicine (UKFP) and dentistry (DFT, and VT in Scotland) use different allocation rules. Never apply one to the other.
- Every row has a recruitment year. Years before 2027 are history, not current rules.
- `provisional` dates can change. Link to the source beside any date shown to users.
- No programme-level rows, practice contact details or trainer names are included. Those lists were read, not republished, because reuse terms differ by body.
- Source documents are not stored here. `document_inventory.csv` gives the original filename, address, retrieval time and SHA-256 so each copy can be re-obtained and compared.

## Files in `data/`

| File | What it holds |
|---|---|
| `source_register.csv` | Every source, with format, dates, reliability, licence and limitations |
| `recruitment_timeline.csv` | Dated events by profession, pathway, nation and year |
| `document_inventory.csv` | Downloaded documents with hashes |
| `dataset_inventory.csv` | Structured datasets found, and how usable they are |
| `ukfp_school_competition_2014_2026.csv` | Places, first preferences and ratios per foundation school |
| `ukfp_school_policies_2027.csv` | School-level rules for 2027 (long answers shortened) |
| `ukfp_local_school_map_2027.csv` | Medical school to local foundation school |
| `ukfp_schools_england.csv`, `ukfp_groups_england_2027_sample.csv` | English schools; groups for the five schools whose public lists were summarised |
| `ukfp_programme_list_schemas.csv`, `ukfp_programme_code_persistence.csv` | Column layouts of public lists, and how far codes survive between years |
| `ukfp_allocation_by_preference_2023_2026.csv` | Share allocated to each preference |
| `dft_schemes.csv`, `dft_history.csv`, `dental_scheme_practice_lists.csv` | Dental schemes, past results, and where practice lists are published |
| `specialty_*.csv` | Later medical training stages |
| `enrichment_datasets.csv` | Employer, place, pay and quality datasets, with a show or do-not-show verdict |
| `student_needs_matrix.csv` | Student needs with evidence strength |
| `competitors_medicine.csv`, `competitors_dentistry.csv` | Existing tools |
| `atlas_code_portability.csv` | Which parts of the current code are reusable |
