# 17. Effort estimate and calendar

**Every size, hour and internal date here is judgement, made on 24 December 2026.** Official dates are linked. They can change, so check the official page.

## Answer first

- **Medicine first release: about 5 to 13 hours of AI coding agent working time**, plus about 35 to 60 hours of people's time.
- **Dentistry first release: about 2 to 7 further agent hours**, plus about 13 to 25 hours of people's time.
- **Coding does not set the calendar.** Interviews, permission replies, real-phone tests, a real 2027 Oriel file and the official opening dates do.
- **Medicine goes out in three steps:** dates and the school guide by about 25 January (school ranking closes on 10 February), group help and file import for Northern Ireland by 25 February, and file import elsewhere by 18 March.
- **Dentistry goes out in two:** a dates page by 1 February for the Welsh applications, and the rest by 7 April, except the Scottish visit planner, due by 7 May.
- **If January's interviews do not support the full plan, ship dates and file import only:** about 3 to 7 agent hours. If they show no need at all, stop at the dates and school guide.

Agent hours mean time spent writing code, running tests and fixing faults. They exclude waiting for a person. They can be spread over many days. UKFP is the UK Foundation Programme, the first two years after medical school. DFT is Dental Foundation Training, and VT is Scotland's version, Vocational Training. Oriel is the national recruitment website. What each release contains is set out in [14-first-release.md](14-first-release.md).

**These estimates assume starting from nothing.** The preview in [pull request 115](https://github.com/phivosmichailides/Placement_Atlas/pull/115) already covers much of the building work, so the agent hours left should be lower. The people's time and the calendar still apply.

## Sizes

| Size | Meaning |
|---|---|
| S | One clear job with few unknowns. Usually under 45 minutes of agent time |
| M | Several linked parts, or data that needs checking. Usually 30 minutes to 1.5 hours |
| L | Many cases, unknown inputs, or repeated testing. Usually 1 to 2 hours |

## Medicine first release

| # | Work package | Size | Agent hours | What drives the size | Depends on | Main risk |
|---|---|---|---|---|---|---|
| M0 | Pharmacy baseline, `sw.js` guard, upgrade and offline tests | S | 0.3 to 0.7 | A small change with careful testing. A trial already worked in one browser | Owner's approval to change one live file | Safari behaves differently |
| M1 | App shell: layout, storage, backup file, offline worker, privacy page | M | 0.5 to 1.2 | Three storage types and restore on another device | M0 | Lost rankings if storage is wrong |
| M2 | Dates by nation with calendar export, and how allocation works | S | 0.2 to 0.5 | Time zones and official conflicts | Date check by a person | A wrong date harms someone |
| M3 | Foundation school guide: 18 schools, policies, past competition with caveats | M | 0.5 to 1.0 | The data exists but the basis changes between years | Person checks each school against its page | Past figures read as a chance of getting in |
| M4 | Group stage helper: facts, links and notes for one school's groups | M | 0.3 to 0.8 | Coverage differs by school | M1, M3 | Some schools publish little |
| M5 | File import: Excel, CSV or pasted cells, column matching, warnings | L | 0.8 to 2.0 | Any number of placements, missing groups, shaded rows, no known official layout | M1 | The real file looks different |
| M6 | Programme table, filters, rotation timeline, notes, shortlist | L | 0.8 to 2.0 | Phone and laptop layouts, long lists | M5 | Too much on a small screen |
| M7 | Ranking without needing to drag, checks, ordered list for Oriel | M | 0.5 to 1.2 | Keyboard use, saved versions, unranked warning | M6 | An error in the order |
| M8 | Links to an outside map, and an optional simple school map | S | 0.2 to 0.5 | Kept small on purpose | M3 | Wrong pins for GP placements |
| M9 | Accessibility, browser and privacy tests, then fixes | M | 0.5 to 1.5 | Number of faults found | M1 to M8 | Faults found late |
| M10 | Fixes after student testing and the first real files | M | 0.5 to 2.0 | Unknown until seen | Real people and files | No volunteer on the day |
| | **Total** | | **5.1 to 13.4** | | | |

## Dentistry first release

| # | Work package | Size | Agent hours | Depends on | Main risk |
|---|---|---|---|---|---|
| D1 | Copy the shell, with separate storage and offline worker | S | 0.2 to 0.5 | M0, M1 | Medicine wording left behind |
| D2 | Dates: DFT, the Welsh enhanced offer (WERO), Welsh academic DFT, Scottish VT | S | 0.2 to 0.4 | Date check | Provisional dates move |
| D3 | Scheme guide from the openly licensed official scheme packs | M | 0.7 to 2.0 | Person spot-checks 71 schemes | Many packs describe an older process. Remove trainer names |
| D4 | Past ranks, with caveats | S | 0.2 to 0.5 | D3 | Scheme names change every year |
| D5 | How offers work, and a preference builder that explains "Not wanted" | M | 0.3 to 0.8 | D3 | The 2027 scheme list may arrive late |
| D6 | Region-level map of areas and study days | S | 0.2 to 0.5 | D3 | Looks more exact than it is |
| D7 | Scotland: visit planner for practices the applicant adds | M | 0.3 to 0.8 | D1 | Clashes with DFT offer dates |
| D8 | Tests and fixes | M | 0.3 to 1.0 | All | Few testers |
| | **Total** | | **2.4 to 6.5** | | |

## The smaller fallback

Ship M0, M1, M2, M5, a plain table and the ordered list. Leave out the group helper, timeline, map and drag ranking, and the school guide unless it is already live. Estimate: **3 to 7 agent hours and 20 to 35 human hours**. This still meets 18 March. Decide by 29 January.

## Later work

| Item | Size | Agent hours | What people must do first |
|---|---|---|---|
| Public transport times for Great Britain | L | 2 to 6, plus machine time to run the journey calculation, which was not tested | Open accounts for bus and rail timetables, read their terms, check a sample of journeys |
| Compare two imports and show what changed | M | 0.5 to 1.0 | Obtain two versions of a list |
| Two-person mode for couples | M | 0.7 to 1.5 | Interview linked applicants. Rules differ by school |
| Accounts and sync | M | 1.0 to 2.5 | Decide whether one account covers all professions. Update the privacy notice |
| Published programme lists, per organisation | M | 0.3 to 1.0 each | Written permission first |
| Notifications | M | 1.0 to 2.5 | Decide on email or phone. Agree who checks changes each day |
| Specialty training after the Foundation Programme | L | Not estimated | Separate research and interviews |

## Human time

| Task | Medicine | Dentistry | Who |
|---|---|---|---|
| Decisions and approvals | 1 to 2 h | 0.5 to 1 h | Owner |
| Hands-on tests of Devify, FYRanker and MedRank | 3 to 5 h | 1 to 2 h (existing dental map) | Owner |
| Permission requests | 3 to 5 h | Included | Owner |
| [Interviews](19-validation-questions.md): 8 to 10 medicine in January, 6 to 8 dentistry in February | 10 to 15 h | 4 to 7 h | Owner and students |
| Check dates, rules and guide against official pages | 5 to 9 h | 3 to 6 h | Owner, with a second reader if possible |
| Real phones and laptops, plus one screen reader user | 4 to 7 h | 1.5 to 3 h | Owner and testers |
| Watched student tests: 6 to 10 medicine, 3 to 4 dentistry | 6 to 10 h | 2 to 4 h | Owner and students |
| Review releases, be available on opening days | 3 to 7 h | 1 to 2 h | Owner |
| **Total** | **35 to 60 h** | **13 to 25 h** | |

Over the ten weeks from 5 January to 18 March, the medicine figure is roughly 3 to 6 hours a week. The owner is also a student, so exams may affect the plan more than any coding task.

## Calendar, working back from official dates

GMT applies until 28 March 2027, and BST after. Medicine dates come from the [UKFP 2027 timeline](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/). DFT dates come from the [DFT timeline](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline).

| Date | Official event | What must be ready |
|---|---|---|
| By Tue 5 Jan | | Permission requests sent. Interviews booked. Competitor tests started |
| 5 to 22 Jan | | Medicine interviews from 11 Jan. Agent builds M0 to M3 and an import prototype on invented files. M0 is released first |
| Fri 22 Jan | | **Gate 1.** Do students want this beyond what they already use? |
| Mon 25 Jan | | Dates, how allocation works and the school guide live |
| Fri 29 Jan | | Choose the full plan or the fallback |
| Mon 1 Feb | | Dental dates page live. Last useful day for the school guide: if it is not ready, leave it out this year |
| Tue 2 Feb | [WERO](https://emedia1.nhs.wales/HEIW2/cache/file/15F026F7-2E51-42B2-8280F7C8C1EAC639.png) and [Welsh academic DFT](https://emedia1.nhs.wales/HEIW2/cache/file/15E6218D-DCEA-4431-A1E56BF3D9EF3924.png) applications open, closing 26 Feb | 20 working days since 5 Jan end about now. Dental interviews run this month |
| **Wed 10 Feb, 12:00 GMT** | School ranking closes, UK | |
| Fri 12 Feb | | **Gate 2.** Import, table and ranking pass on invented files and phones. Student tests start |
| **Thu 25 Feb** | School results, no time published. At 12:00 GMT group ranking opens in England, Scotland and Wales, and programme ranking opens in Northern Ireland | Group helper live, and import live as a trial, the day before. **First chance to test a real 2027 file**, with a volunteer in Northern Ireland |
| 25 Feb to 9 Mar | | Fix what the real file shows. Second round of student tests |
| Wed 10 Mar, 12:00 GMT | Group ranking closes | |
| Thu 11 Mar | | **Gate 3.** Stop adding features. Only fixes after this |
| **Thu 18 Mar, 15:00 GMT** | Group results. Programme ranking and export open in England, Scotland and Wales | Owner and agent free from 15:00 to the end of Saturday 20 March. Test files from public lists |
| **Wed 31 Mar, 12:00 BST** | Programme ranking closes, all four nations | No risky changes after 24 March. Easter falls inside the window (26 to 29 March). Remind users to save a backup |
| Thu 1 Apr | | Dentistry ready for final checks, apart from the Scottish visit planner |
| **Wed 7 Apr** | DFT scheme ranking opens (provisional, no time published) | Dentistry live, apart from the Scottish visit planner. Add the 2027 scheme list if published |
| Wed 14 Apr | UKFP programme results | Short survey of users |
| Thu 6 May, 10:00 BST | DFT scheme ranking closes (provisional) | Scotland visit planner live by 7 May |
| Tue 18 May | DFT first offers (provisional) | Offer reminders |
| Fri 21 May, 10:00 BST | [Scottish rural practice visits open](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/) (provisional) | |
| Thu 3 Jun | DFT upgrade deadline. Official pages say [14:00](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) and [16:00](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) | Show both and treat 14:00 BST as safe |

Three points decide this calendar:

1. **Northern Ireland opens three weeks early.** Its applicants can probably supply the first real test. Oriel's layout may differ by nation, so this does not prove the others.
2. **Dental building overlaps medicine's busiest fortnight.** Prepare dentistry before 11 March or after 24 March. Medicine fixes come first.
3. **The DFT scheme list may be late.** Official pages say both [by April 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) and [mid-year 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview). Launch with 2026 schemes clearly labelled as last year's.

## What depends on permission

Nothing in the first medicine release needs a programme list to be republished. A late or negative reply delays only later lists. The standard limit for a public-sector re-use request is [20 working days](https://www.legislation.gov.uk/uksi/2015/1415). It can be extended, and some training bodies may fall outside those rules.

## What would double the estimate

Agent hours could double if:

- Oriel's real file differs by nation or school, or has no clear placement columns.
- PDF lists must be read as well as Excel files.
- Transport times or accounts move into the first release.
- Medicine and dentistry are built inside the pharmacy app. Every shared script would need changing and testing again.
- A shared code core is extracted first.
- All 28 pharmacy languages are required at launch.
- Safari handles offline storage badly and needs a different design.

The calendar could slip by weeks, or miss this cycle, if:

- No applicant can test a real file on 25 February or 18 March.
- Medicine interviews slip past 22 January, or show that existing free tools are good enough.
- The owner has exams or placements in March.
- Launch is made to wait for published programme lists.

The estimate falls if the fallback is chosen, or if a past applicant can describe the export's column headings. Ask for headings only, not the file.

## Main risks and responses

| Risk | How likely | Response |
|---|---|---|
| Real export does not match | Medium to high | Column matching that the applicant can correct. Paste option. Free time on opening days |
| Applicant loses saved work | Medium | Backup prompts, saved versions, and a printed list |
| Wrong rule or date shown | Low to medium | Second reader, source link and last-checked date on each item |
| Pharmacy is disturbed | Low | The checks in [document 15](15-technical-feasibility.md#proving-pharmacy-is-unchanged) |
| Little added value over existing tools | Medium | Test competitors first. Gate 1 can stop the work cheaply |

## Limits

- Agent hours are not based on a timed trial of these packages. After M0 to M3, compare actual time with this table and correct the rest.
- Human hours assume volunteers answer promptly. Finding them may take longer than interviewing them.
- Hosting, map and travel service costs are outside this estimate.
