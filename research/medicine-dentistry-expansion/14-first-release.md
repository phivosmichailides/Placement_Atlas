# The first release for medicine and dentistry

Researched 24 December 2026, for doctors and dentists starting in 2027. This is a proposal. Targets, sizes and launch dates are judgement. Official dates can change, so check the linked page.

## The answer

- **Medicine first: a "UKFP companion".** Free, no account, nothing uploaded. It gives dates, explains school rules, helps compare groups, and turns the applicant's own Oriel export into a ranked list. The import should be ready for **25 February 2027** (Northern Ireland), or at the latest **18 March 2027, 15:00 GMT** (England, Scotland and Wales).
- **Dentistry second: a smaller "DFT companion".** Dates, a scheme guide, a preference planner and a private planner for Scottish practice visits. Target: **7 April 2027**, with the Scottish planner by 7 May.
- **The dates go out earlier**, because deadlines fall in late January and February: medicine with the school guide by about 25 January, dentistry by 1 February.
- **If the January interviews do not support the full ranking tool, ship only the dates and a plain import with an ordered list.** If they show no need at all, stop at the dates and school guide.

Terms: UKFP is the UK Foundation Programme, a new doctor's first two years (F1 and F2). DFT is Dental Foundation Training in England, Wales and Northern Ireland. VT is Scotland's separate Vocational Training. Oriel is the national website where applicants enter choices. WERO is the Welsh Enhanced Recruitment Offer for rural dental posts. ADFT is Wales's academic version of DFT. Both have separate applications.

**A preview already exists** in [pull request 115](https://github.com/phivosmichailides/Placement_Atlas/pull/115), in one folder, `/pathways/`. Where this document says `/medicine/` or `/dentistry/`, read it as the medicine and dentistry parts of that folder. The acceptance checks below apply to it.

## Rules for both apps

1. Each app has its own folder (`/medicine/`, `/dentistry/`), saved data (`atlas-med-`, `atlas-dent-`), offline cache and data files. The pharmacy app changes in one place: its offline worker must ignore the two new folders.
2. No account and no cloud copy. A file opened in the app is read on the device and never sent.
3. Every rule shows profession, nation, entry year, source link and date checked.
4. No personal chance of a place, in any form.
5. No trainer or supervisor names.
6. "Unranked" in medicine and "Not wanted" in dentistry use different words, colours and warnings. No code or text is shared between them.

---

## Medicine: UKFP companion

### User story

> I am a final-year medical student. I have been matched to a group and have 13 days to order a long list of two-year programmes. I want to see the rotations clearly on my phone, sort and shortlist them, and end with an order I can type into Oriel on a computer without mistakes.

In Northern Ireland there is no group stage. Applicants rank all programmes in one window, [25 February, 12:00 GMT, to 31 March 2027, 12:00 BST](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/).

### Screens

| # | Screen | What it does | Size |
|---|---|---|---|
| 1 | Start | Asks for nation and stage, then shows the next deadline and one suggested action | S |
| 2 | Dates | Deadlines by nation, with time zone, status and source. Calendar file for each date or all | S |
| 3 | How allocation works | School, group and programme steps with a small worked example using invented people | S |
| 4 | Foundation schools | 18 entries: area, local medical schools, whether links between partners last beyond school stage, and first-choice ratios for 2024 to 2026 | M |
| 5 | Compare groups | For the applicant's matched school: published group facts, official links, private notes, and a group order | M |
| 6 | Open my list | Opens an XLSX or CSV, or pasted cells. Shows which column was read as what, and lets the user correct it | L |
| 7 | My programmes | Table and cards, search, filters for site and specialty, F1 and F2 separately, notes and shortlist | M |
| 8 | Timeline | Each programme as a row of placements in order. Unknown sites and undecided F2 years are labelled | M |
| 9 | Rank | Drag, move to a numbered position, undo. Optional starting order by months in liked specialties | M |
| 10 | Check and copy | Warnings, then a numbered list with code and title to tick off while typing into Oriel. Print, CSV and a backup file | S |

Sizes are explained in the [effort estimate](17-effort-estimate.md), which groups the same work into larger packages.

Screens 5 to 9 should work on a phone. [Oriel does not support ranking on a smartphone](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/), so screen 10 tells users to switch to a computer.

The same reader (screen 6) should open official spreadsheets that a user downloads, such as those for [Thames Valley](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx), [Wessex](https://wessex.hee.nhs.uk/wp-content/uploads/sites/6/2026/09/Website_Programme_Preferences.xlsx) or [Kent, Surrey and Sussex](https://kss.hee.nhs.uk/wp-content/uploads/sites/15/2026/09/Indicative-KSS-FP-SFP-FPP-Programmes-2027-2029.xlsx). This gives real test files in January. It also shows applicants programme detail during the group stage, when [programme export has not yet opened](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/) in England, Scotland and Wales. The app would not store or republish those files.

### Left out

| Out | Reason |
|---|---|
| Built-in UK programme list | Public 2027 lists cover only part of the UK, and most need permission |
| Travel time per placement | Site names and a UK travel table need checking first. Next |
| Weighted match score | Next, if interviews ask for it |
| Accounts, sync, couple mode, alerts | Later. The link rules for partners are in |
| Reviews and hospital quality scores | No plan to add them now |
| Control of the Oriel website | Never. The user types the order in |

### Data needed

| Data | Source | State on 24 December 2026 |
|---|---|---|
| Dates | [UKFPO timeline](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/); [cleaned table](data/recruitment_timeline.csv) | Published in stages, so recheck weekly |
| School policies | [UKFPO school pages](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/foundation-schools/); [table](data/ukfp_school_policies_2027.csv) | Collected. The English school rows need a second read |
| Ratios | [UKFPO 2024 to 2026](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/08/UKFP-First-preference-ratios-2024-%E2%80%93-2026.pdf); [table](data/ukfp_school_competition_2014_2026.csv) | Collected. Use the `ratio_for_trend` column, which counts priority applicants only in 2026 |
| Groups | [Sample table](data/ukfp_groups_england_2027_sample.csv), school pages | Partial. Several schools: link only |
| Programmes | The applicant's own file | No 2027 Oriel export seen. Column layout not published |
| Site names | [NHS organisation codes](https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations/RTH08), stored as a small extract | Optional. Show the site as written if there is no match |

### What the import must survive

| Case | Where seen | Required behaviour |
|---|---|---|
| Different number of placements | [Thames Valley](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx): four to seven. [Severn](https://southwest.pgmdeducation.nhs.uk/wp-content/uploads/sites/31/2026/12/F1-2027-F2-2028-FINAL-Website-Dec-2026.pdf): nine in two three-year posts | Read any number |
| Blank or "to be confirmed" site | 97 of 336 Thames Valley programmes | Show "not known yet" |
| Whole F2 year undecided | 35 of the same 336 | Say "F2 not known", never "same" or "different" employer |
| GP post listed at the host hospital | Kent, Surrey and Sussex; Thames Valley; Wessex | Note that the surgery may be elsewhere |
| Zero places | [Scotland says a 0 cannot be chosen](https://www.scotmt.scot.nhs.uk/foundation/explore-regions-groups-and-programmes/) | Keep it out of the ranking, with the reason shown |
| Meaning held in cell colour | Some school lists | Warn that shaded rows may be unavailable and should be checked in the original |
| Placeholder posts, codes ending PL | [UKFPO](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/) | Label them and suggest the bottom of the list |
| One value repeated down a column | [Severn's November list](https://southwest.pgmdeducation.nhs.uk/wp-content/uploads/sites/31/2026/11/F1-2027-F2-2028-FINAL-Website-18.11.26.pdf) | Warn that the file may be faulty |
| Formulas pointing to another workbook | [Wales 2027 list](https://emedia1.nhs.wales/HEIW2/assets/Wales-Foundation-Programmes-23.11.2026.xlsx) | Read the saved value, not the formula |

### Checks before copying

- Programmes in the file but not in the order: "You may still be given one of these at random if none of your ranked programmes is available" ([official rule](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/)).
- Placeholders ranked above confirmed programmes.
- Zero-place programmes, duplicate codes, and unknown sites near the top.
- Linked partners: the [lower rank of the two is used, and some schools end the link after school stage](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/linking-applications-for-fp/).
- A reminder that Oriel [does not autosave, times out after 59 minutes and should be open in one tab only](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/).

### Acceptance checks

| # | Check | Pass |
|---|---|---|
| 1 | Open the Thames Valley, Wessex, Kent, Surrey and Sussex and Wales files | Programme count and ten hand-picked rows match the file in each |
| 2 | Open files with 4, 6, 7 and 9 placements (an invented file for 9, since Severn's list is a PDF) | None dropped |
| 3 | Open a file with unknown headings | Column picker appears, no crash |
| 4 | Watch network traffic during an import | No file content leaves the device |
| 5 | Close, reopen, go offline | List, order and notes are intact |
| 6 | Rank 363 programmes, the size of [Northern Ireland's 2027 list (342 standard and 21 specialised)](https://www.nimdta.gov.uk/foundation-training/foundation-recruitment/), on a mid-range phone | Scrolling, moving and undo stay usable |
| 7 | Compare the final list with the app order | Same codes, same order, none missing |
| 8 | Leave ten programmes unranked | Warning shows the number and the random-allocation rule |
| 9 | Use a keyboard and a screen reader for ranking | Every action possible without dragging |
| 10 | Use pharmacy and medicine in one browser, online and offline | Neither changes the other's data or page |
| 11 | Open calendar files in three calendar apps | 31 March shows 12:00 BST; earlier dates show GMT |
| 12 | Search all text for "chance", "likely" and "probability" | No personal prediction |
| 13 | Open a real 2027 export from a willing applicant, on their device | Checks 1 and 7 pass |

Check 13 cannot happen before 25 February, and then only with a Northern Ireland applicant. Label the import "early version" until it passes.

### Launch dates

| Date (2027) | What goes live | Why then |
|---|---|---|
| By about Mon 25 January | Dates, how allocation works, school guide | Withdrawal from pre-allocation and local matching closes [27 January, 12:00 GMT](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/). School order can change until [10 February, 12:00 GMT](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) |
| Wed 24 February | Group comparison; import for Northern Ireland as an early version | Both stages open [25 February, 12:00 GMT](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) |
| Wed 17 March | Full import and ranking. No new features after 11 March, only fixes | Programme ranking opens [18 March, 15:00 GMT](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) in England, Scotland and Wales |
| 18 to 20 March | Same-day fixes against the first real exports | Layouts may differ from the public files |
| After 14 April | Review, then decide on "next" | [Results day](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) |

If the school guide is not ready by about 1 February, leave it out this year. It would arrive too late to help.

---

## Dentistry: DFT companion

### User stories

> **DFT:** I am a final-year dental student. I must order schemes before I know my rank or my practice. I want to understand what each scheme involves, avoid making my list too short, and never miss a 48-hour reply.

> **Scotland:** I have about two weeks to visit practices and list up to seven. I want one private place to plan visits, record what I asked and settle my order.

### Screens

| # | Screen | What it does | Size |
|---|---|---|---|
| 1 | Dates | DFT, WERO, ADFT and Scotland side by side, with clashes marked. Calendar files | S |
| 2 | How offers work | Worked example of rank order, a short list, 48-hour replies, upgrades and practice allocation | S |
| 3 | Schemes | Cards by region: length, study day and place, towns covered, how a practice is allocated, source year, past ranks with a warning | M |
| 4 | Region map | Broad practice area and study venue, marked "area, not your practice" | S |
| 5 | My preferences | Two columns, "Preference" and "Not wanted", with plain-English effects. A plan for each scheme: accept, accept with upgrades, or decline | M |
| 6 | Copy and check | Both columns, numbered, with a dated copy to keep. Reminder to log out and back in to confirm the save | S |
| 7 | Scotland planner | Practice, visit time, travel, questions, notes and an order of up to seven | M |

### Wording that must be right

- "Not wanted" means [you would not accept an offer from that scheme under any circumstances](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing). The app must never fill that column for the user.
- "Preferencing yourself out" means [your listed schemes were full, so you get no offer at that point](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing). Show this warning beside a short list, with no invented safe number.
- The 3 June upgrade deadline is [14:00 on one official page](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) and [16:00 on another](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline). Show both and advise 14:00 BST.
- DFT and Scotland can clash. First DFT offers are due [18 May, with 48 hours to reply](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers). Scottish visits start [21 May for rural practices](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/). [Accepting a post in one withdraws you from the other](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview).
- In Scotland, rejecting a match or missing the 48-hour reply [ends the application, with no further offers](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf).
- The last rank that joined a scheme is a record of one year. In 2025, 33 of 70 schemes in the [official ranks](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/dental-foundation-training-scheme-popularity) took someone with a rank number above 900.

### Left out

| Out | Reason |
|---|---|
| Practice directory | Most regions send lists only to allocated trainees |
| Trainer names or profiles | Personal data |
| Weighted match | Evidence is thin. Next |
| Chance of an offer; practice or trainer ratings | Not planned |
| A second detailed national map | The [Dental Training Map](https://dentaltrainingmap.co.uk/) already does this for free. Link to it |

### Data needed

| Data | Source | State on 24 December 2026 |
|---|---|---|
| Dates | [DFT timeline](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline), [WERO](https://emedia1.nhs.wales/HEIW2/cache/file/15F026F7-2E51-42B2-8280F7C8C1EAC639.png), [ADFT](https://emedia1.nhs.wales/HEIW2/cache/file/15E6218D-DCEA-4431-A1E56BF3D9EF3924.png), [Scotland](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/); [cleaned table](data/recruitment_timeline.csv) | DFT preferencing dates are marked subject to change. No opening time is given for 7 April |
| Schemes | 71 packs for 2026, on a site with an [open licence](https://dental.hee.nhs.uk/terms-and-conditions); [table](data/dft_schemes.csv) | Only 2026 exists. Official pages say 2027 details come [by April](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) or [mid-year](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview) |
| Practice allocation method | [Table by scheme](data/dental_scheme_practice_lists.csv) | Some packs describe older rounds, such as [South London, 2024](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/london/nhse-london---south-london-scheme.docx). Show the year |
| Past ranks | [Official popularity files](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/dental-foundation-training-scheme-popularity) | 2023 to 2025. No 2026 file yet |
| Scottish practices | None public | The user types their own |

A trainer needs the applicant's [Oriel PIN](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf) to list them. The planner should remind users of this, and never ask for or store the PIN.

### Acceptance checks

| # | Check | Pass |
|---|---|---|
| 1 | Compare ten scheme cards with their packs | Every fact matches, with "2026 information" visible |
| 2 | Load the 2027 list when it appears | 2026 cards are replaced or marked "not confirmed for 2027" |
| 3 | Create a list with two preferences | "Preferencing yourself out" warning appears, with no probability |
| 4 | Mark a scheme "Not wanted" | Text says no offer will come from it |
| 5 | Search the app for UKFP wording or the random-allocation rule | None found |
| 6 | View 3 June | Both times shown, 14:00 BST advised |
| 7 | Choose both DFT and Scotland | Clash and withdrawal rule shown |
| 8 | Search data files for people's names, phones and emails | None found |
| 9 | Repeat the medicine checks for offline use, keyboard, privacy and separation from pharmacy | All pass |

### Launch dates

| Date (2027) | What goes live | Why then |
|---|---|---|
| Mon 1 February | Dates page only | [WERO](https://emedia1.nhs.wales/HEIW2/cache/file/15F026F7-2E51-42B2-8280F7C8C1EAC639.png) and [ADFT](https://emedia1.nhs.wales/HEIW2/cache/file/15E6218D-DCEA-4431-A1E56BF3D9EF3924.png) applications both run 2 to 26 February. Both need the November DFT test ([WERO rules](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/welsh-enhanced-recruitment-offer-wero/dental-foundation-training-dft-wero-1-year/), [ADFT rules](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/adft/)). WERO also needs a link to Wales |
| Wed 7 April | Scheme guide, planner and offers explainer | [Preferencing opens](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) (provisional) and closes 6 May, 10:00 BST |
| Within days of publication | 2027 scheme details | Official date unclear |
| By Fri 7 May | Scotland planner | Visits open [21 May, 10:00 BST](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/) for rural practices and 24 May for others |
| After 9 June | Review | Trainee details [go to regions](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline); Scottish results arrive |

If medicine is late, dentistry shrinks to the dates page and the offers explainer.

---

## Measuring success without tracking individuals

No advertising tags, session recording, user identifiers or content from files. Use these instead:

| Measure | How | Target (judgement) |
|---|---|---|
| Can people finish? | Watched sessions with volunteers | At least 4 in 5 medical testers import and rank 20 programmes without help. At least 3 in 4 dental testers explain "Not wanted" correctly |
| Is the output correct? | Testers compare the copied list with the app | No order errors |
| Do they trust and need it? | Three-question anonymous form, opened by choice | Most say it replaced part of their own spreadsheet |
| Does the import work? | "This file did not open" button that shows a report of column headings only, sent by the user if they wish | Every reported layout fixed within two days during the window |
| Is it used at all? | Daily page totals from the host, with no cookie | A trend only. Too weak to judge value |
| Is it right? | Public error log with correction dates | Date errors fixed the same day |

The page totals and form need a short privacy notice of their own.

## Human time and what sets the calendar

Coding by an AI agent takes hours per app. People set the pace. All figures are judgement, and the full list is in the [effort estimate](17-effort-estimate.md).

| Task | Who | Rough time |
|---|---|---|
| Hand-test Devify, FYRanker and MedRank | Owner | 3 to 5 hours |
| Medical interviews, 8 to 10 in January | Owner, applicants and new doctors | 40 minutes each, 10 to 15 hours in all |
| Dental interviews, 6 to 8 in February | Owner, applicants and new dentists | 40 minutes each, 4 to 7 hours in all |
| Permission letters | Owner; replies from public bodies | 3 to 5 hours to send. 20 working days or more to answer |
| Real-phone and screen-reader testing | Owner and volunteers | 4 to 7 hours for medicine, 1.5 to 3 for dentistry |
| First real exports | Willing applicants | 25 February (Northern Ireland), 18 March elsewhere |
| Support on 18 to 31 March | Owner | A little each day. The window includes the Easter weekend |

## Stop conditions

| When | Stop or shrink if | Then |
|---|---|---|
| Before building the import | Devify, FYRanker or MedRank already does this free, without an account, on the device | Publish dates and rules, and link to the best tool |
| 29 January | Medical interviews miss the bar set in the [validation plan](19-validation-questions.md#the-two-decisions) | Ship dates and a plain import only, or stop at the dates and school guide if nobody names a need |
| 24 February | Any public test file loses or reorders programmes | Hold the import back. Offer the group and dates pages |
| 26 February | Dental interviews miss the bar in the same plan | Ship dates, offers explainer and Scotland planner only |
| 19 March, 18:00 GMT | A real export cannot be read, and pasted text does not work either | Remove the ranking tool for this year and say so on the page |
| Any time | NHS England or a national body objects to third-party reading of exports. [Oriel's terms](https://www.oriel.nhs.uk/Web/ContentManagement/GetSystemContent?reference=TermsOfUse) allow applicants personal use only | Take the import down while it is discussed |
| Any time | A wrong ranking, a leaked file or a wrong deadline is confirmed | Withdraw that screen until fixed |
| 30 March | No one is free to check the 2027 scheme list when it appears | Do not launch scheme cards |

## Limits

- No applicant has been interviewed yet, and the proposed screens are untested.
- The import design rests on public school spreadsheets. The real export may differ.
- www.hee.nhs.uk asks AI agents not to fetch it, so lists hosted there are not test files.
- A minister announced [a review of UKFP allocation](https://www.theyworkforyou.com/whall/?id=2026-04-22b.117.0) in April 2026, so rules after 2027 may change.
- Why each feature was chosen: [13-feature-priorities.md](13-feature-priorities.md).
