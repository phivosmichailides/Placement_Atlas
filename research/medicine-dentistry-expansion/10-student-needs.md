# 10. What applicants need, stage by stage

Retrieved 24 December 2026. Rules are for 2027 entry unless a line says otherwise. Dates can change, so check the official page.

## Short answer

1. **Medicine has two different decisions.** Applicants first order foundation schools, which are regions. Later they order groups and single programmes. Published studies suggest that people and place drive the first choice and that the content of the rotations matters more in the second. This is an inference from two studies of 2011 to 2015 that asked different questions.
2. **The strongest needs come from the rules, not from surveys.** The windows are short, Oriel (the NHS recruitment website) does not save by itself, and some programmes hide their employer. These facts are certain. How much they trouble applicants has mostly not been measured.
3. **Dentistry has little evidence.** The best is one study in England, published in 2021. Among 226 foundation dentists, [location was the main factor](https://doi.org/10.1038/s41415-021-2725-5) in choosing a training post. Nothing later was found, and nothing on Scotland. Interviews should come before any scheme-comparison feature.
4. **The same action has opposite effects in the two professions.** In medicine, leaving a programme unranked does not protect you from it. In dentistry, marking a scheme "Not wanted" does. One shared "reject" button would be unsafe.

## Terms

- **UKFP**: the UK Foundation Programme, the two years of work after a medical degree. The years are F1 and F2.
- **Foundation school**: a region that runs the programme. There are 18. A **group** is a cluster of programmes inside a school. A **programme** is one two-year job with several placements.
- **Placeholder**: a programme with no employer or rotations shown yet.
- **PIA**: Preference Informed Allocation, the UKFP method. It uses the applicant's order and a random computer rank.
- **DFT**: Dental Foundation Training in England, Wales and Northern Ireland. Applicants choose a **scheme** (an area with a study-day programme). The dental practice comes later. Applicants do not know their rank when they first order schemes.
- **SJT**: Situational Judgement Test. It decides the whole DFT ranking.
- **VT**: Vocational Training, Scotland's separate route. Applicants deal directly with practices.

## How the evidence is graded

Two questions are kept apart, because a certain rule is not proof of demand.

| Grade | Is the constraint real? | Is there proof that applicants want help? |
|---|---|---|
| Strong | Stated on a current official page | Several surveys, or one large one, asked about it |
| Moderate | Official, but undated or partial | One survey, or older or indirect studies |
| Weak | Seen in one unofficial source | Personal accounts, commercial pages or a tiny study |
| None | Not published | Nobody appears to have asked |

The full list, one row per need, is in [data/student_needs_matrix.csv](data/student_needs_matrix.csv). That file uses a single strength column, so its "strong" often means that the rule is certain. The tables below split the two.

## Medicine

### Stage 1: ordering the 18 foundation schools (closes 10 February 2027, 12:00 GMT)

Applicants [rank all 18 schools](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/how-to-apply-on-oriel/preferences/) and can reorder them until the [published deadline](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/).

| Need | Rule | Demand | Evidence |
|---|---|---|---|
| Compare regions by distance to a partner, family or friends | n/a | Strong, but old | Location mattered to [97.2% of 361 final-year students at 9 schools](https://doi.org/10.2147/AMEP.S134081) in 2013-14. Doctors from 33 schools mostly [preferred training near the family home](https://doi.org/10.1186/s12909-018-1414-9), more so if state-schooled, non-white or from lower-income backgrounds |
| Choose your own "home" point | n/a | Moderate | [45% of 2026 F2 respondents](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/10/2026-F2-Career-Destination-Survey-Report.pdf) said being near where they studied was important, 21% were neutral and 34% disagreed. "Near my medical school" is a poor default (inference) |
| Know what can and cannot be controlled | Strong | Moderate | In an online survey of 2,288 people who chose to take part, [76.3% felt they had lost control](https://doi.org/10.1093/postmj/qgaf071) |
| See past competition without false precision | Strong | Weak | The rank is [created only when allocation runs](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/allocation-to-a-foundation-school/) and is not shown during the process. No tool can honestly give a personal chance |
| Know if special routes apply, and their deadlines | Strong | None | Withdrawal from pre-allocation or a local matching scheme closes on [27 January 2027, 12:00 GMT](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) |
| Avoid old advice | Strong | None | Guides still circulate that use exam deciles or past cut-off scores. Neither has counted [under the present method](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/allocation-to-a-foundation-school/) |

### Stage 2: ordering groups (25 February to 10 March 2027, both 12:00 GMT; England, Scotland and Wales)

| Need | Rule | Demand | Evidence |
|---|---|---|---|
| Learn what a "group" means in the matched school | Strong | None | It can be an area, a trust or only a type of programme. Wessex lists [one large Foundation group plus specialised groups](https://wessex.hee.nhs.uk/wp-content/uploads/sites/6/2026/09/Website_Programme_Preferences.xlsx), while Thames Valley groups [name the F1 trust](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx) |
| Learn about places never visited | Moderate | Weak | One applicant guide describes [unfamiliar regions as the hard part](https://medcourse.co.uk/career/ukfpo/). UKFPO sends applicants to [separate school websites](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/) for trust details |
| Know if a linked partner stays linked | Strong | None | Links reach group stage [only in some schools](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/linking-applications-for-fp/). See [data/ukfp_school_policies_2027.csv](data/ukfp_school_policies_2027.csv) |
| Treat the Placeholder group correctly | Strong | Weak | UKFPO says to [rank it at the bottom](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/), and that a match to it is still possible |

Northern Ireland has [no groups](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/). Its applicants go straight to stage 3.

### Stage 3: ordering programmes

Dates: 18 March 15:00 GMT to 31 March 12:00 BST in England, Scotland and Wales. In Northern Ireland, 25 February 12:00 GMT to 31 March 12:00 BST. Source: [UKFPO timeline](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/).

| Need | Rule | Demand | Evidence |
|---|---|---|---|
| Turn a long list into an order in about 13 days | Strong | Weak | Accounts describe [sorting the Oriel export in Excel](https://medcourse.co.uk/career/ukfpo/). One writer was matched to roughly their 400th choice. **No measured figure for time spent was found** |
| Know that unranked programmes can still be given | Strong | None | If no ranked programme is free, Oriel [randomly allocates a vacant one](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/) |
| Work around Oriel | Strong | Weak | [No autosave, a 59-minute timeout, no smartphones, no second tab, no late changes](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/) |
| See F1 and F2 rotations separately | n/a | Moderate | In a Belfast survey of 2011-12, [56% said F2 placements were more influential, against 11% for F1](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3913402/) |
| Judge specialty content | n/a | Moderate | In that survey, of the 128 students who named one top factor, [57% named specialty and 17% location](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3913402/) |
| Keep options open | n/a | Strong | [48.9% of 3,141 F2 respondents](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/10/2026-F2-Career-Destination-Survey-Report.pdf) changed their intended path. Two thirds of F2 doctors did not reply, so say "about half of respondents" |
| Know when a workplace is not settled | Strong | Weak | In the Thames Valley 2027 file, [97 of 336 programmes](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx) have at least one blank or unconfirmed site (our count) |
| Know about a change of employer after F1 | Strong | None | In Northern Ireland only [18 of 363 programmes](https://www.nimdta.gov.uk/media/clmhxy0u/foundation-programmes-2027-2029-v1.pdf) keep the same trust in both years (our count) |
| Trust the list | Weak | Weak | A commercial tool says [school spreadsheets sometimes disagree with Oriel](https://medibuddy.co.uk/foundation/ranker/faqs/) |

Two findings should shape the display. A programme can have more or fewer than six placements: [Thames Valley](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx) lists four to seven, and two [Severn](https://southwest.pgmdeducation.nhs.uk/wp-content/uploads/sites/31/2026/12/F1-2027-F2-2028-FINAL-Website-Dec-2026.pdf) programmes list nine over three years. GP placements often show the host hospital instead of the surgery, so a commute worked out from the list can be wrong.

### Stage 4: after the match (from 14 April 2027)

| Need | Rule | Demand | Evidence |
|---|---|---|---|
| Plan housing and childcare when details are late | Strong | Moderate | There are [no swaps and no appeals, and rotations may change](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/). The BMA said [nearly 700 students got placeholders in 2025](https://bma.org.uk/media/ktroyauj/bma-letter-from-msc-to-wes-streeting.pdf) |
| Avoid explaining adjustments again at each placement | n/a | Moderate | In a self-selected BMA survey, of 73 students answering, [37% got all the adjustments they needed](https://www.bma.org.uk/news-and-opinion/reasonable-adjustments-shouldnt-reset-at-every-medical-placement) |

### What F2 doctors would tell students

In the Miah study, F1 specialties mattered to [43.5% of students and 79.8% of F2 doctors](https://doi.org/10.2147/AMEP.S134081). Partner was 52.1% against 85.7%, and money 43.8% against 71.4%. The students answered in 2013-14 and the F2 doctors in 2015. The F2 figures are advice to applicants and do not measure regret. They support one gentle prompt ("doctors further on gave these more weight"), dated and sourced.

## Dentistry

### DFT (England, Wales and Northern Ireland)

| Stage | Need | Rule | Demand | Evidence |
|---|---|---|---|---|
| Before 7 April 2027 | Know when schemes will be published | Strong, with a conflict | None | One page says [by April 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing), another [mid-year 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview). Preferencing opens on [7 April](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline), so plan for a late release |
| From 7 April to 6 May, 10:00 BST | Compare schemes when the practice is unknown | Strong | Weak | Practices are [allocated locally, after the scheme offer](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/post-offers-process). In the 2021 study, focus groups said that a scheme seen as better [sometimes won over location](https://doi.org/10.1038/s41415-021-2725-5) |
| Same | Find a place near friends or family | n/a | Moderate | [86% wanted this](https://doi.org/10.1038/s41415-021-2725-5). Cost, training facilities, transport links and closeness to dental school also mattered (226 of 588 invited replied; England only; read as an abstract) |
| Same | Know that a "Not wanted" scheme is not offered, and that few choices are risky | Strong | None | The guide warns about ["preferencing yourself out"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) of an offer |
| Same | Know how each area allocates practices | Moderate | Weak | The BDA says [regions differ](https://www.bda.org/news-and-opinion/blog/ranking-your-dental-foundation-training-schemes/). Some official packs describe the 2024 or 2025 process |
| Same | Choose between one and two years | Moderate | Weak | One small pilot reported [broader experience, and a need for better logistics and earlier information](https://doi.org/10.1038/s41405-026-00466-5) |
| 18 May offers | Decide within 48 hours | Strong | None | [Accept, accept with upgrades, or reject](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers). An upgrade cannot be reversed |
| To 3 June | Reorder between offer rounds | Strong | None | The upgrade deadline is given as [14:00](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) and as [16:00](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) BST. Act on 14:00 |
| June | Order practices in a few days | Strong | None | Wales allows [14 to 16 June 2027](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/dft-national-recruitment/) |

A separate Welsh rural offer, WERO, takes applications from [2 to 26 February 2027](https://emedia1.nhs.wales/HEIW2/cache/file/15F026F7-2E51-42B2-8280F7C8C1EAC639.png). Welsh academic posts use [the same dates](https://emedia1.nhs.wales/HEIW2/cache/file/15E6218D-DCEA-4431-A1E56BF3D9EF3924.png). These are the only DFT applications found still to open. Both need [the national DFT application, including the SJT](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/welsh-enhanced-recruitment-offer-wero/dental-foundation-training-dft-wero-1-year/).

A 2024 survey of 469 foundation dentists asked why they did DFT and what was hard. [It did not ask how they chose a scheme.](https://doi.org/10.1038/s41405-026-00433-0) Clinical exposure varies: in a study of one region published in 2019 [not all trainees did surgical extractions independently](https://doi.org/10.1111/eje.12446). No scheme list shows this.

### Scotland VT

VT is closer to a job search than a ranking task (inference). Applicants visit practices, are interviewed, and list [up to seven trainers, while trainers list applicants](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf).

| Need | Rule | Demand | Evidence |
|---|---|---|---|
| Plan visits in a two-week window | Strong | None | Rural practices open on [21 May 2027 and all others on 24 May](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/). Preferences close on 7 June at 14:00 BST |
| Remember each practice | Strong | None | The handbook [tells applicants to make notes after each interview](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf) |
| Understand the consequences | Strong | None | Rejecting a match, or missing the 48 hours, [withdraws the application](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf) |
| See the clash with DFT | Strong | None | DFT offers on 18 May need a reply in 48 hours, before Scottish visits begin. [Accepting one withdraws the other](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview) |

## Groups whose needs differ

| Group | What is known | What the tool should do |
|---|---|---|
| Disabled, long-term ill or neurodivergent applicants | Neurodiversity and many mental health conditions [do not qualify for UKFP pre-allocation](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/pre-allocation/criterion-3-health-condition-or-disability/) and are left to workplace adjustments. Survey evidence: moderate | Offer neutral settings: number of sites, travel limit, no driving. Never ask why |
| Parents and carers | Parents can be placed in [the school where they live](https://foundationprogramme.nhs.uk/important-update-to-ukfp-2027-applicant-guidance-pre-allocation-criterion-1-parent-or-legal-guardian/). Carers are normally limited to [the school local to their medical school](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/pre-allocation/faqs/). No study of their choices was found | A dated checklist with official links and no eligibility verdict |
| Applicants short of money | Among 442 medics [over 80% had worried about money](https://doi.org/10.1186/s12960-025-01008-0), and financial difficulty was more common with a disability or caring role. Among 103 dental students [60.2% reported financial difficulty](https://doi.org/10.1038/s41415-023-5531-4) | Let people type their own rent and travel figures |
| LGBTQ+ applicants | Some trans respondents [described avoiding places they felt were unfriendly](https://www.bma.org.uk/media/6340/bma-sogi-report-2-nov-2022.pdf). No study links this to school choice | No scores. Ask in interviews |
| Couples | UKFP uses [the lower-ranked partner's rank](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/linking-applications-for-fp/). No general couples option was found for DFT | Explain the rule first; build a couple mode later |
| International graduates | UKFP offers places [to the priority group first](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/prioritisation-faqs-main/prioritisation-faqs-allocation/). The 2027 DFT guide states no such rule | Neutral wording and official links. Do not decide anyone's status |
| Academic applicants | [Most of 303 students](https://doi.org/10.1186/s12909-022-03961-z) had received no targeted teaching on academic posts | A short explainer by nation |
| Surgery-minded applicants | In one region [ward work and rigid rotas blocked operating](https://doi.org/10.1016/j.surge.2026.04.010) | Do not claim that a surgical placement means theatre time |

## What this means for the first release

Recommendations, in order:

1. Dates by nation with time zones and a calendar file, plus a guide to the 18 school policies. Both are useful only if live by about 25 January.
2. Facts and links for comparing groups, then import of the applicant's own export, checks on it, and an ordered list to type into Oriel.
3. A warning about unranked programmes in medicine, and a different one about "Not wanted" in dentistry.
4. "Not known" shown as plainly as any fact, for sites, F2 details and practice allocation.
5. No time-saving claim until time has been measured.
6. Dental scheme comparison only if interviews show that schemes are hard to tell apart.

The full scope is in [14-first-release.md](14-first-release.md). The open questions are in [19-validation-questions.md](19-validation-questions.md). The scoring design is in [12-personalisation-models.md](12-personalisation-models.md).

## Limits

- The two studies on foundation choice date from 2011 to 2015, before PIA and before the Medical Training (Prioritisation) Act 2026. No survey was found of how applicants choose under the current rules.
- Research papers were found through PubMed. Many were read only as abstracts, including the 2,288-person online survey and the money, surgery, scheme-choice and dental pilot studies.
- BMA and online surveys were answered by people who chose to take part. They show that a problem exists, and cannot show how common it is.
- Searches returned no usable student forum threads, so forum views are missing.
- Counts marked "our count" come from indicative lists that may change before March 2027.
