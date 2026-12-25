# Data guide

## The short answer

The [data](data/) folder holds 29 CSV files: about 15,000 rows in all. They cover dates, rules, historical numbers, and where official lists can be found. **They hold no programme-by-programme or practice-by-practice rows.** Permission to reuse those lists differs by body, so they are described and linked instead.

Three things to know before writing any code:

1. **Read the "Traps" sections below.** Several columns look simple and are not.
2. **A year means the year training starts.** The column is called `recruitment_year`, `year`, `cycle` or `entry_year` depending on the file. "2027" means August 2027 for doctors and September 2027 for dentists.
3. **Never join medicine to dentistry.** They use different rules, lists and place names.

The tables were checked after collection. [verification_log.csv](data/verification_log.csv) holds 213 of the 243 claims tested. Across all 243, 163 were confirmed, 51 needed a qualification, 24 were wrong and 5 could not be checked. The other 30 concern the existing product or files that were left out. Most corrections were then made in the tables. The log describes what was wrong at the time, so some row numbers and values in it no longer match the current files.

Terms such as UKFP, DFT, group and scheme are explained in the [regional differences document](04-regional-differences.md).

## What each file holds

### Shared files

| File | Rows | What it holds |
|---|---|---|
| [source_register.csv](data/source_register.csv) | 1,140 | Every source used, with address, date, licence, reliability and limits |
| [document_inventory.csv](data/document_inventory.csv) | 467 | Downloaded documents, with file size and SHA-256. The files themselves are not in this folder |
| [dataset_inventory.csv](data/dataset_inventory.csv) | 195 | Structured datasets found, and how usable each one is |
| [recruitment_timeline.csv](data/recruitment_timeline.csv) | 313 | Dated events by profession, nation and year |
| [licensing_matrix.csv](data/licensing_matrix.csv) | 44 | Reuse terms for each body, with a verdict |
| [enrichment_datasets.csv](data/enrichment_datasets.csv) | 33 | Employer, place, travel, housing and quality data, each with a show or do-not-show verdict |
| [student_needs_matrix.csv](data/student_needs_matrix.csv) | 49 | What students need, with the type and strength of evidence |
| [competitors_medicine.csv](data/competitors_medicine.csv), [competitors_dentistry.csv](data/competitors_dentistry.csv) | 40, 32 | Existing tools |
| [atlas_code_portability.csv](data/atlas_code_portability.csv) | 47 | Which parts of the current code could be reused |
| [verification_log.csv](data/verification_log.csv) | 213 | Claims checked against primary sources |
| [milestone_reverification_2026-12-25.csv](data/milestone_reverification_2026-12-25.csv) | 96 | Every 2027 date, read again on the official page on 25 December 2026 |
| [distribution_channels.csv](data/distribution_channels.csv) | 142 | Organisations that could reach applicants, with promotion rules. No email addresses |
| [cost_of_living_datasets.csv](data/cost_of_living_datasets.csv) | 33 | Open sources on rent, council tax, tax, loans and housing rules, with a use or do-not-use verdict |
| [rent_by_school_town.csv](data/rent_by_school_town.csv), [rent_by_school_summary.csv](data/rent_by_school_summary.csv), [rent_by_dental_region.csv](data/rent_by_dental_region.csv) | 263, 18, 12 | Average private rent for the area of each town a foundation school lists, and for dental regions. Explained in the [cost of living document](22-cost-of-living.md) |

### Medicine: foundation programme

| File | Rows | What it holds |
|---|---|---|
| [ukfp_school_competition_2014_2026.csv](data/ukfp_school_competition_2014_2026.csv) | 254 | Places, first preferences and ratios for each school and year |
| [ukfp_allocation_by_preference_2023_2026.csv](data/ukfp_allocation_by_preference_2023_2026.csv) | 19 | Share of people who got their first, second, third choice and so on, added up |
| [ukfp_school_policies_2027.csv](data/ukfp_school_policies_2027.csv) | 18 | School rules on links, pre-allocation, F2 and welcome events |
| [ukfp_local_school_map_2027.csv](data/ukfp_local_school_map_2027.csv) | 43 | Which foundation school is local to each medical school |
| [ukfp_schools_england.csv](data/ukfp_schools_england.csv) | 60 | 15 English schools for 2024 to 2027, and whether a list is public |
| [ukfp_groups_england_2027_sample.csv](data/ukfp_groups_england_2027_sample.csv) | 18 | Group summaries for four schools with open lists |
| [ukfp_programme_list_schemas.csv](data/ukfp_programme_list_schemas.csv) | 19 | Which columns each English list contains |
| [ukfp_programme_code_persistence.csv](data/ukfp_programme_code_persistence.csv) | 14 | How many programme codes survive from one list to the next |
| [devolved_programmes_schema.csv](data/devolved_programmes_schema.csv) | 186 | Column layouts of 12 lists from Scotland, Wales and Northern Ireland |

### Medicine: specialty training

| File | Rows | What it holds |
|---|---|---|
| [specialty_overview.csv](data/specialty_overview.csv) | 96 | Specialties, entry level, lead body and 2026 ratio |
| [specialty_competition_ratios_2019_2026.csv](data/specialty_competition_ratios_2019_2026.csv) | 566 | Applications and posts |
| [specialty_fill_rates_2019_2026.csv](data/specialty_fill_rates_2019_2026.csv) | 8,126 | Posts and acceptances by specialty and region |
| [specialty_indicative_posts_2027.csv](data/specialty_indicative_posts_2027.csv) | 231 | Provisional 2027 post ranges |

### Dentistry

| File | Rows | What it holds |
|---|---|---|
| [dft_schemes.csv](data/dft_schemes.csv) | 539 | One row per scheme and year, with historical ranks where published |
| [dft_history.csv](data/dft_history.csv) | 1,943 | The same scheme ranks in long form, plus national totals |
| [dental_scheme_practice_lists.csv](data/dental_scheme_practice_lists.csv) | 85 | Where practice lists are, how many entries they have, and how practices are chosen |
| [dental_competition.csv](data/dental_competition.csv) | 205 | Applications and posts for dental core and specialty training |
| [dental_posts_lists.csv](data/dental_posts_lists.csv) | 16 | Where core and specialty post lists are published |

## Data dictionary: columns that are easy to misread

Plain columns such as `school` or `source_url` are not listed.

### ukfp_school_competition_2014_2026.csv

Source: the official ratio tables and yearly statistics reports, linked in each row. The newest is the [2024 to 2026 ratios PDF](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/08/UKFP-First-preference-ratios-2024-%E2%80%93-2026.pdf).

| Column | What it really means |
|---|---|
| `places` | Places in that year's published table. For 2026 it is people placed on 12 March 2026. The 476 later placements from the reserve list are not split by school |
| `ratio` | First preferences divided by places, for **all** applicants |
| `ratio_for_trend` | The column to use in a chart over time. For 2026 it counts only applicants with legal priority. It is blank for 2016, 2021 and 2022, when the figures are not comparable |
| `ratio_after_prealloc` | Ratio once pre-allocated people are removed, for all applicants, 2023 to 2025 |
| `ratio_primary_only`, `ratio_primary_only_after_prealloc` | 2026 only. "Primary" means applicants with priority under the 2026 Act |
| `allocated_to_first_pref`, `allocated_to_top5` | 2022 only. People who **got** that choice. It is a floor on demand and must never be used as demand |
| `lowest_score_excl_prealloc` | 2022 only, from an old scoring system that has ended |
| `basis`, `note` | Read both before using any number in the row |
| `school_key` | Blank in 52 rows for areas that no longer exist |
| `later_school_key` | The present school or schools that cover the old area. It can hold two keys separated by a semicolon |

**Traps**

- **A ratio is popularity. It is not a chance of getting in.** Placement is by random rank and preference.
- Total places and total applicants were nearly equal from 2023 to 2025. Only the spread between schools carries meaning.
- The 2016 ratios look about 10% too high. The 2021 ones look about 7% too low (inference).
- The Oxford and Peninsula figures for 2019 were corrected, because the official report contradicts itself.
- London, West Midlands Central and several other areas were redrawn over time. Do not draw one unbroken line through them. "West Midlands Central" in 2014 was a larger area.

### ukfp_allocation_by_preference_2023_2026.csv

| Column | What it really means |
|---|---|
| `cum_pct_fp2023` to `cum_pct_fp2025` | A **running total**. The row for preference 3 means "first, second or third choice" |
| `cum_pct_fp2026_main_allocation_only` | Covers the 10,810 priority applicants placed on 12 March 2026. It leaves out [738 people on the reserve list](https://foundationprogramme.nhs.uk/2026-foundation-programme-allocation/) |

First-choice results were 71.02%, 75.42%, 83.78% and 82.27% for 2023 to 2026, from the [official comparison](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/08/FP-2026-Comparison-of-FP-allocation-results.pdf). They describe past groups of people. Do not show them as anyone's chance.

### Other UKFP files

| File and column | What it really means |
|---|---|
| `ukfp_schools_england` `places` | Mixes numbers with text such as "not published". For 2027 it can be a count of list rows |
| `ukfp_schools_england` `programme_list_public` | A sentence. It is not yes or no |
| `ukfp_groups_england_2027_sample` `programmes_with_zero_places` | Rows still on the list but not on offer. Exclude them from "available" counts |
| `ukfp_groups_england_2027_sample` `pct_f1_f2_same_main_employer` | Same main employer only. The hospital site can still change |
| `ukfp_programme_code_persistence` `pct_of_earlier_codes_kept` | Share of the **earlier** list's codes found again. It says nothing about whether the jobs are the same: read `content_note` |
| `ukfp_programme_list_schemas` yes or no columns | Whether a list has such a column. A "no" for travel or accommodation can still mean details in free text |
| `devolved_programmes_schema` `rows` | Rows in the **source list**, repeated on each line. Never add it up |
| `ukfp_school_policies_2027` | Free text, with long answers shortened. The Wales row says no FPP, but the [Welsh list](https://emedia1.nhs.wales/HEIW2/assets/Wales-Foundation-Programmes-23.11.2026.xlsx) has nine |
| `ukfp_local_school_map_2027` | Two rows have no `school_key`. Nottingham and Lincoln were added from the [Trent page](https://foundationprogramme.nhs.uk/trent-foundation-school/), because the national list leaves them out |

### recruitment_timeline.csv

| Column | What it really means |
|---|---|
| `date_precision` | `day`, `month`, `year` or `none`. A value such as "2027-03" is only a month. Do not turn it into 1 March |
| `start`, `end` | `start` is blank in 16 rows, where no date is published |
| `time_note` | Clock times and warnings. Time zone is GMT before 28 March 2027 and BST after |
| `status` | `confirmed` or `provisional`: how certain the date is. It does **not** say whether the event has passed. Work that out from the date |
| `profession` | `medicine`, `dentistry`, `both` or `general` |

The clearest trap is the DFT upgrade deadline on 3 June 2027. Official pages give 14:00 and 16:00. The row keeps both in `time_note`. Show 14:00 BST as the safe time.

### dft_schemes.csv and dft_history.csv

The ranks come from popularity files on the [NHS England dental hub](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training).

| Column | What it really means |
|---|---|
| `year` | 2017 to 2020 and 2023 to 2026. There are no scheme ranks for 2021 or 2022 |
| `median_rank_accepted` | The middle rank among people who accepted. It is the safest historical figure |
| `last_rank_accepted` | The lowest-placed person who accepted. **It is not a cut-off.** One late offer can move it a long way |
| `official_stated_places` | Filled in only seven rows. Blank means not published. It does not mean zero |
| `accepted_offers` | People who accepted. It is not the number of places |
| `scheme` | Printed name. Names change between years and there is no scheme key. "Central Scheme" in 2026 is two different schemes, so always add `region` |
| `usual_study_day` | Filled only for 2026, in 55 of 71 rows. It can change each year |
| `notes` | Empty throughout |
| `dft_history` `metric`, `value`, `scope` | Long form. Filter by all three. National, regional and scheme rows sit together |
| `dft_history` `source_reliability` | Some rows are derived, media or student sources. Filter to official rows before showing anything |
| `dft_history` `entry_year` | One row covers "2019-2021 combined", so the column is text |

The two files overlap. 1,872 rows in `dft_history` repeat `dft_schemes`. Use one or the other and never add them together. The 71 rows for 2026 have no ranks, because no results by scheme were found for that round. `applicants_per_place_derived` is our own arithmetic.

### Other dental files

| File and column | What it really means |
|---|---|
| `dental_scheme_practice_lists` `public` | A sentence. It is not yes or no |
| `dental_scheme_practice_lists` `year` and `process_year` | `year` is the list's year. `process_year` is the year the described process belongs to. Some 2026 packs describe 2024 or 2025. Ten Midlands rows come from a map titled 2023 |
| `dental_competition` `applications` | Applications. One person can make several |
| `dental_competition` `note` | Bases differ between rows. There is no official ratio for core training |
| `dental_posts_lists` `rows` | Rows in the file. The 2026 core training list has 697 rows but 665 places |

### Specialty files

| File and column | What it really means |
|---|---|
| `competition_ratio`, `ratio_recomputed` | As published, and our division. Where `published_figure_inconsistent` is set (four rows), the two disagree |
| `applications` | Applications, not people. One person can apply to several specialties |
| `specialty_fill_rates` `table_heading` | A region or a national total. **Both sit in the same column.** Adding everything counts posts twice |
| `specialty_fill_rates` `table_index` | Position of the table on the web page. It has no other meaning |
| `specialty_fill_rates` `value_note` | 2,958 rows say the value was not in the published table. That is missing, not zero |
| `specialty_indicative_posts_2027` `posts_min`, `posts_max` | A provisional range. Real numbers can fall outside it |

Five fill-rate rows are flagged as inconsistent. A few 2023 regional rows do not add up to the national figure, so do not build one from the other. Ratios from before 2026 also pre-date the [2026 priority law](https://www.legislation.gov.uk/ukpga/2026/7).

### source_register.csv, document_inventory.csv and dataset_inventory.csv

| Column | What it really means |
|---|---|
| `evidence_level` | `opened` (1,089 rows), `snippet` (50) or a dead link (1). Do not quote a snippet as fact |
| `reliability` | Nine labels, from official primary to student community |
| `access_note` | If filled, open the page by hand and do not automate it. 43 rows in the register carry this |
| `recruitment_year`, `region`, `publication_date` | Mixed formats and many blanks. Good for reading, poor for filtering |
| `sha256` | A fingerprint of the exact file. Blank in 106 register rows, where nothing was stored or matched |
| `source_id` in `document_inventory` | Blank in 186 rows. The register does not list every downloaded file |
| `stored` | Always says the file is not redistributed. Download it again from `url` and compare the fingerprint |
| `rows` in `dataset_inventory` | Sometimes a sentence |

## The school_key lookup

Foundation schools are spelt several ways. Join on `school_key` and never on the name.

| school_key | Current name | Other spellings and older areas |
|---|---|---|
| `east-of-england` | East of England | East Anglia; EBH |
| `kent-surrey-and-sussex` | Kent, Surrey and Sussex | KSS; part of South Thames |
| `leicestershire-northamptonshire-and-rutland` | Leicestershire, Northamptonshire and Rutland | LNR |
| `london` | London | North Central, North East and North West Thames; North West London; North Central and East London; part of South Thames |
| `north-west-of-england` | North West of England | Mersey; North Western |
| `northern` | Northern | |
| `northern-ireland` | Northern Ireland | NIFS; NIMDTA |
| `oxford-thames-valley` | Thames Valley (Oxford) | Oxford; Thames Valley Oxford; TV; TVO |
| `peninsula` | Peninsula | |
| `scotland` | Scotland | |
| `severn` | Severn | |
| `trent` | Trent | |
| `wales` | Wales | |
| `wessex` | Wessex | |
| `west-midlands-central` | West Midlands Central | Larger area in 2014 |
| `west-midlands-north` | West Midlands North | Staffordshire |
| `west-midlands-south` | West Midlands South | Coventry and Warwick |
| `yorkshire-and-humber` | Yorkshire and Humber | YH |

There is no matching key for dental schemes. **Recommendation:** create one by hand from nation, region and scheme name before joining years.

## Known quirks in the source files

These matter for anyone writing an importer.

- **Northern Ireland, Thames Valley and Severn lists are laid out differently.** The first and last are PDFs. Thames Valley allows eight placement slots, where most lists have six.
- **Zero places.** Kent, Surrey and Sussex and Wessex keep programmes on the list with 0 places.
- **Meaning held in colour.** Northern marks unavailable programmes with yellow. Thames Valley used grey in 2026. A plain CSV export loses this.
- **Formulas.** The Welsh spreadsheet uses formulas that point to another workbook. Read the saved values.
- **Several rows for one job.** Many programmes are the same placements in a different order.
- **Host hospital shown as the GP site.** The true practice is often unknown.
- **Codes are not identities.** Key every programme by year and code. Never link two years by code alone.
- **Corrupt versions.** An 18 November version of the Severn PDF had garbled text. Use the December file.

## How the data was collected

Collection took place on 24 December 2026, from public pages only. No login was used and nothing was taken from inside Oriel.

- **Fingerprints.** Each stored file has a SHA-256 value. If a new download gives a different value, the file has changed.
- **Robots rules.** The collection script read each site's `robots.txt` file and kept to its crawl delays. That file tells automated visitors what they may fetch.
- **Refusals were final.** Where a site showed a bot check or an error, it was recorded and left alone. This applied to the regional sites for London, East of England, the East Midlands, the North West and the older Yorkshire site. It also applied to england.nhs.uk, gmc-uk.org, digital.nhs.uk, nature.com and WhatDoTheyKnow.

**Some sites ask AI agents, by name, not to fetch them.** The script at first checked only the general rule. Before that was corrected:

- About 20 pages and files on `www.hee.nhs.uk` were fetched. They included Yorkshire and Humber programme spreadsheets.
- One West Midlands file was fetched once, through a link with a doubled slash that slipped past the check.

The contents of those Yorkshire and West Midlands lists were then left out of the programme, group and column-layout tables. The script now checks AI agent names and tidies such links first. A few other sites make the same request and are marked in `access_note`. The register still lists the addresses, so a person can open them.

Facts taken from `www.hee.nhs.uk` were also removed from the tables. Its addresses remain only as places for a person to open by hand.

A few small requests to public data services, such as the NHS organisation lookup and a postcode service, were also made before their robots files were checked.

## Licences in brief

| Source | What the terms allow |
|---|---|
| [Medical hub](https://medical.hee.nhs.uk/terms-and-conditions) and [dental hub](https://dental.hee.nhs.uk/terms-and-conditions) | Republish with credit, under the Open Government Licence (OGL). Logos and photographs are excluded |
| [CQC](https://www.cqc.org.uk/about-us/transparency/using-cqc-data), [NHS Business Services Authority](https://opendata.nhsbsa.net/dataset/english-contractor-monthly-general-dental-activity), NHS organisation codes, Public Health Scotland, OpenDataNI | Republish with credit, under the OGL |
| [Thames Valley](https://thamesvalley.hee.nhs.uk/copyright-disclaimer-tcs/) and Wessex | OGL is likely, but the linked terms could not be read. Ask first |
| UKFPO; Kent, Surrey and Sussex; South West | No licence stated. Ask |
| [North East](https://madeinheene.hee.nhs.uk/Terms) and [West Midlands](https://www.westmidlandsdeanery.nhs.uk/terms) | "All rights reserved". Ask |
| [Scotland (NES)](https://www.nes.scot.nhs.uk/legal-and-site-information/terms-and-conditions/) | Free for educational purposes, no commercial use. Ask whether this project counts |
| [Wales (HEIW)](https://heiw.nhs.wales/use-of-site/terms-of-use/) | No republishing without permission |
| [Northern Ireland (NIMDTA)](https://www.nimdta.gov.uk/) | All rights reserved. Ask |
| COPDEND, [GDC](https://www.gdc-uk.org/terms-and-conditions), GMC | Link to them and state facts in your own words |
| [Great Britain postcodes](https://www.ons.gov.uk/methodology/geography/licences) | OGL, with Ordnance Survey and Royal Mail credits. Northern Ireland (BT) postcodes need separate permission |
| [Oriel exports](https://www.oriel.nhs.uk/Web/ContentManagement/GetSystemContent?reference=TermsOfUse) | For the applicant's private use. A tool should read the file on the user's own device and never publish or pool it |

The detail is in [licensing_matrix.csv](data/licensing_matrix.csv) and the [licensing document](16-licensing.md).

## How to refresh for 2027/28 (recommendations)

Months are based on when this year's versions appeared, so treat them as a guide.

| When | What to do |
|---|---|
| January 2027 | Reread the [UKFP timeline](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) and [local schemes page](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/local-matching-schemes/) |
| February to March 2027 | Collect final English lists, Peninsula's first 2027 list, and Scotland's programme spreadsheets |
| From April 2027 | Look for the new DFT scheme packs. Official pages say both "by April" and "mid-year". Replace the 2026 study days |
| May 2027 | Check for the dental core training post list. Check the DFT deadline conflict again |
| After offers close | Look for the new DFT popularity file |
| July to September 2027 | Collect new ratios, the preference comparison, pay circulars, and first indicative lists for 2028 |
| November 2027 | Collect the Welsh list and compare it with last year's |

Steps for each file:

1. Check `robots.txt`, including rules that name AI agents. If the site objects, open it by hand or ask the owner.
2. Download from the stored `url` and compare the SHA-256.
3. If it changed, add a **new row** with the new year. Do not overwrite the old one.
4. Map the school name through the lookup. Stop if a name is not in it.
5. Look for any column that holds the same value in every row. That is a common sign of a misread PDF.
6. Recalculate ratios and totals, and compare them with the published ones.
7. Move last year's dates to history. Never roll a date forward by a year.
8. Check a sample of rows by eye against the source page.

## Limits

- The tables describe one day, 24 December 2026.
- The four claims marked "could not check" in the published log and the 50 snippet-only sources are weaker than the rest.
- Free-text columns are uneven and need cleaning before a filter can use them.
- The licence notes summarise published terms. They are not legal advice.
- If a row disagrees with its source link, trust the source and correct the row.
