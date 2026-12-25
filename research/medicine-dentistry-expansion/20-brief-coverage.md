# 20. The brief of 25 December 2026, and where each part is answered

On 25 December 2026 the owner set a wider brief: investigate making Placement Atlas a platform for several healthcare professions, starting with medicine and dentistry. Most of that brief had already been answered by the documents in this folder and by the preview in `/pathways/`. This page maps each part of the brief to its answer, says what this pass added, and lists what is still thin.

Nothing here replaces an earlier document. Where a part is marked "added", the new file sits beside the old ones.

## Part by part

| Part of the brief | Answered in | State |
| --- | --- | --- |
| **A. Current-state audit**: product, architecture, datasets, maps, quiz, shortlist, swipe, ranking, analytics, what can be reused | [Architecture audit](../../docs/expansion/01-audit.md), [technical feasibility](15-technical-feasibility.md), [atlas_code_portability.csv](data/atlas_code_portability.csv), [product feature inventory](../../docs/PRODUCT_FEATURE_INVENTORY.md) | Done. Earlier commercial discussions are summarised in the owner's private file, not here |
| **B. Medicine**: schools, groups, programmes, rotations, hospitals, trusts, Preference Informed Allocation, prioritisation, linked applications, pre-allocation, priority programmes, local differences, history, timelines, geography, pay | [Medicine pathway](02-medicine-pathway.md), [regional differences](04-regional-differences.md), [data guide](05-data-guide.md), and the `ukfp_*` and `specialty_*` tables in [data/](data/) | Done |
| B. What applicants decide at each stage | [Medicine pathway, stage by stage](02-medicine-pathway.md#stage-by-stage), now also [spec/process_map_medicine.json](spec/process_map_medicine.json) | Done; machine-readable copy added |
| B. Which datasets are public, need permission, or cannot be had | [Coverage and limitations](11-coverage-and-limitations.md), [licensing](16-licensing.md), [dataset_inventory.csv](data/dataset_inventory.csv), [licensing_matrix.csv](data/licensing_matrix.csv), now also [spec/data_coverage.json](spec/data_coverage.json) | Done; machine-readable copy added |
| B. Re-verify the 2027 milestones | [milestone_reverification_2026-12-25.csv](data/milestone_reverification_2026-12-25.csv) | Added. See "Dates re-checked" below |
| B. Launch strategy around the milestones | [Effort and calendar](17-effort-estimate.md), [launch](../../docs/expansion/06-launch.md), [first release](14-first-release.md), now also [21-distribution-and-launch.md](21-distribution-and-launch.md) | Calendar done; the plan for reaching students added |
| **C. Dentistry**: recruitment, schemes, practices, supervisors, assessment, ranking, allocation, pay, hours, study days, core training, specialty progression, the four nations | [Dentistry pathway](03-dentistry-pathway.md), [regional differences](04-regional-differences.md), and the `dft_*` and `dental_*` tables | Done |
| C. How Placement Atlas could help dental applicants | [Dentistry pathway, last sections](03-dentistry-pathway.md#what-this-means-for-the-dentistry-companion), [first release](14-first-release.md#dentistry-dft-companion) | Done |
| **D. Competitors**, applicant frustrations, gaps, pricing | [Existing tools](09-competitors.md), [student needs](10-student-needs.md), [competitors_medicine.csv](data/competitors_medicine.csv), [competitors_dentistry.csv](data/competitors_dentistry.csv), [student_needs_matrix.csv](data/student_needs_matrix.csv) | Done from public pages. No rival has been used behind its sign-in |
| D. Distribution opportunities | [distribution_channels.csv](data/distribution_channels.csv), [21-distribution-and-launch.md](21-distribution-and-launch.md) | Added |
| E. Cost-of-living comparisons | [Cost of living](22-cost-of-living.md), with the rent tables in [data/](data/) | Added: rent can be shown honestly; a single cost score cannot |
| **E. Product design** for each profession | [Matching models](12-personalisation-models.md), [feature priorities](13-feature-priorities.md), [first release](14-first-release.md), now also [spec/features.json](spec/features.json) and [spec/owner_feature_list.json](spec/owner_feature_list.json) | Done; machine-readable copy added |
| **F. Commercial opportunities** | The owner's private file. The rules that any commercial work must keep are public: [spec/principles.json](spec/principles.json) | Private by the owner's earlier decision |
| **G. Distribution and partnerships**: societies, universities, publications, education companies | [distribution_channels.csv](data/distribution_channels.csv), [21-distribution-and-launch.md](21-distribution-and-launch.md). Outreach drafts are in the owner's private file | Added. Nothing has been sent |
| **H. Deliverables**: report, process maps, dataset registry, specifications, competitor analysis, commercial strategy, launch plan, machine-readable data | [Executive report](01-executive-report.md), the documents above, [spec/](spec/README.md) | Done, with the commercial strategy private |

## What this pass added

1. **Structured specifications** in [spec/](spec/README.md): seven JSON files lifted from the research tables by a script, so the build session reads the same facts as the documents.
2. **A re-check of every 2027 date** in the preview's two data files against the official pages.
3. **A register of ways to reach applicants**, by organisation, with the public contact route and the rules each community sets on promotion.
4. **A plan for reaching students**, tied to the official dates.
5. **A cost-of-living assessment** with rent tables, added later on 25 December.
6. **A handover file** at [docs/expansion/HANDOVER.md](../../docs/expansion/HANDOVER.md).

## What is still thin, in order

1. **No student has been asked.** Every statement about what applicants want rests on surveys from 2011 to 2021 and on public posts. The [interview kit](interview-kit/README.md) is ready: consent form, script, notes sheet, survey and sketches. The conversations run as product feedback, not research.
2. **No real 2027 Oriel export has been seen.** The import is tested on public spreadsheets and invented files only. The first real one can exist on 25 February 2027, in Northern Ireland.
3. **No rival has been tried behind its sign-in.** The gap described in [existing tools](09-competitors.md) is a judgement from public pages. A [45-minute checklist](23-rival-tools-checklist.md) says what to look for. One rival, FYRanker, was offline when tried on 25 December.
4. **Cost of living is now assessed in [document 22](22-cost-of-living.md),** with rent for 214 towns. Still missing: a figure for ten Northern Ireland towns and for the three schools whose town lists could not be read, and any evidence that applicants would use it.
5. **The 2027 dental scheme list is not published.** The preview shows earlier schemes, labelled by year.
6. **Reuse permission has been requested but not answered.** Seven requests went out on 25 December 2026. Replies are due about 27 January 2027. The routes are in [licensing](16-licensing.md#where-each-request-goes).
7. **Hospital and trust detail for medicine is school-level only.** Programme-level sites come from the applicant's own export, by design.
