# Expanding Placement Atlas to UK medicine and dentistry: summary

Researched on 24 December 2026, for doctors and dentists starting in 2027. Proposals here are recommendations; anything marked (inference) is a judgement drawn from the sources. Dates can change, so check the linked official page before acting.

## The answer

1. **Build for medicine first, as a separate free companion.** The strongest first release helps an applicant read their own Oriel programme export on their own device, see each rotation as a timeline, and produce a ranked list. No account, and nothing uploaded.
2. **Do dentistry second and keep it small.** The audience is about a tenth of the size, and a capable free map already exists. Dates, a scheme guide and a preference planner are worth building. A practice directory is not.
3. **Do not reuse the pharmacy rules.** The three professions allocate places in different ways, and one difference is dangerous: see "The rule that must not be shared" below.
4. **Talk to students in January before building the ranking screens.** Tools already exist for almost every single feature. Interviews must show that the remaining gap matters.

## How the two professions work

**Medicine.** Final-year medical students apply to the UK Foundation Programme (UKFP), two years of rotations across hospitals and GP practices. For 2027 entry there were [11,369 applications](https://foundationprogramme.nhs.uk/uk-foundation-programme-2027-application-update/). Applicants rank foundation schools, then groups of programmes inside their school, then individual programmes. Northern Ireland has no group stage. Places are filled using a [random computer-generated rank](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/allocation-to-a-foundation-school/) and each person's preferences, so grades and test scores no longer count. Since March 2026 the law gives places [first to UK medical graduates and a defined priority group](https://www.legislation.gov.uk/ukpga/2026/7).

**Dentistry.** Final-year dental students apply for a year of supervised NHS practice. In England, Wales and Northern Ireland this is Dental Foundation Training (DFT), ordered [entirely by a situational judgement test](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers). Applicants rank schemes nationally, and the actual practice is settled locally afterwards. Scotland runs its own process, where trainees visit practices and both sides rank each other.

Full maps: [medicine](02-medicine-pathway.md), [dentistry](03-dentistry-pathway.md), [differences between nations](04-regional-differences.md).

## The rule that must not be shared

- **Medicine:** an applicant who runs out of ranked programmes is [given a vacant one at random](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/). Leaving a programme unranked does not rule it out.
- **Dentistry (DFT):** a scheme placed under ["Not wanted"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) is not offered while it stays there.

One shared "hide" button would mislead one group or the other.

## Dates that set the plan

| Date (2027) | Who | What happens |
|---|---|---|
| 2 to 26 February | Dentistry, Wales | Applications for the [Welsh Enhanced Recruitment Offer (WERO)](https://emedia1.nhs.wales/HEIW2/cache/file/15F026F7-2E51-42B2-8280F7C8C1EAC639.png), which covers rural posts, and for [Welsh academic posts](https://emedia1.nhs.wales/HEIW2/cache/file/15E6218D-DCEA-4431-A1E56BF3D9EF3924.png) |
| 10 February, 12:00 GMT | Medicine, UK | [School ranking closes](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) |
| 25 February | Medicine, UK | School results. Group ranking opens in England, Scotland and Wales until 10 March, 12:00 GMT. Programme ranking opens in Northern Ireland |
| 18 March, 15:00 GMT | Medicine, England, Scotland, Wales | Group results. Programme ranking opens |
| 31 March, 12:00 BST | Medicine, UK | Programme ranking closes |
| 7 April to 6 May, 10:00 BST (provisional) | Dentistry, England, Wales, Northern Ireland | [Scheme ranking](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide) |
| 18 May (provisional) | Dentistry, England, Wales, Northern Ireland | First offers |
| 3 June | Dentistry, England, Wales, Northern Ireland | Upgrade deadline. Official pages disagree: 14:00 and 16:00. Treat 14:00 as safe |

Every date found, with its source, is in [recruitment_timeline.csv](data/recruitment_timeline.csv).

## What already exists, and the gap

Medicine is crowded. Paid and free tools already rank programmes, import an Oriel file, or sort by distance. FYRanker is free and saves in the browser. Devify says it [ranks every group and programme](https://tools.doctordevify.com/foundation-ranker/ukfp-dates). MedRank imports an Oriel file for a fee and estimates drive times in England.

No tool was found that is free, needs no account, reads the applicant's own export without sending it anywhere, explains its scoring, and shows real travel to every placement across the UK. That combination is the opening (inference). Several rivals were judged from their public pages only, because their main features need an account. Using them by hand is the first job.

In dentistry, the free UK Dental Training Map covers schemes well. The gaps are the Scottish visit period, the conflicting deadlines, and help for the local practice stage. Details: [competitors](09-competitors.md).

## What applicants need

- Location seems to matter most when choosing a school, and rotation content when choosing a programme. This rests on two different surveys from 2011 to 2015, so it needs checking with today's applicants.
- [48.9% of second-year doctors who answered a 2026 survey](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/10/2026-F2-Career-Destination-Survey-Report.pdf) had changed their intended career during the programme. A tool that optimises for one specialty would serve them badly.
- In dentistry, one study in England published in 2021 found that [location was the main factor](https://doi.org/10.1038/s41415-021-2725-5) in choosing a training post. It had 226 replies from 588 people, and only its summary was read. Nothing was found on applicants under the current rules, or on Scotland.

Details: [student needs](10-student-needs.md) and [questions to validate](19-validation-questions.md).

## What the data allows

- **There is no single open UK list of medical programmes.** Some schools publish a 2027 spreadsheet, some only a web page, and some sites refuse automated access. Scotland had not published a 2027 programme list on the day checked. The applicant's own Oriel export is the only complete source, and nobody on this project has seen a 2027 one.
- **Most lists need permission before they are republished.** The national medical and dental hubs use an open licence. HEIW in Wales, NIMDTA in Northern Ireland and several English regions do not.
- **Many placements have no confirmed site.** GP placements are often listed under the host hospital, so a commute tool must be able to say "not known yet".
- **Programme codes change from year to year** in several schools, so history cannot simply be joined on the code.
- **Past competition is not a forecast.** A first-choice ratio, or the last rank that got a place, says nothing reliable about one person's chance.

Details: [coverage and limitations](11-coverage-and-limitations.md), [licensing](16-licensing.md), [data guide](05-data-guide.md).

## What to build

| | Medicine | Dentistry |
|---|---|---|
| First release | Dates by nation, school guide, group comparison, on-device import, rotation timeline, shortlist and ranking, checks before submitting | Dates with the conflict shown, scheme guide, preference planner, Scottish visit planner, Welsh rural and academic dates |
| Later | Travel per placement, comparison of two imports, linked applicants, specialty training | Commute at practice level after allocation, dental core training list |
| Do not build | Chance of allocation, unverified reviews, trainer or supervisor profiles | Trainer directory, practice ratings, chance of an offer |

Each app should live in its own folder, with its own saved data and its own offline cache, so that a fault there is less likely to reach the pharmacy product. All three would still share one pool of browser storage. Details: [features](13-feature-priorities.md), [first release](14-first-release.md), [matching models](12-personalisation-models.md), [technical plan](15-technical-feasibility.md), [effort](17-effort-estimate.md).

## The preview that already exists

A separate piece of work has built a first preview of both professions in [pull request 115](https://github.com/phivosmichailides/Placement_Atlas/pull/115), closed to the public. It keeps everything in one folder, `/pathways/`, with its own storage and offline cache, and includes on-device import. These documents were written without it and suggest two folders. **Keep the preview's single folder:** the separation that matters is between the rules, and it already keeps those apart.

Use these documents to decide what the preview should show first and what to check before opening it. It goes further than the first release proposed here, for example with match scores and distances. Student interviews should decide whether those stay. This research has read the preview's code but has not run or tested it.

## Next steps, in order

1. Try Devify, FYRanker and MedRank by hand, using invented preferences.
2. Interview medical applicants in January, and dental applicants in February.
3. Send the permission letters by 5 January. Replies can take 20 working days or longer.
4. Decide whether to build the import and ranking tool. If the interviews show only some need, build a plain import with an ordered list. If they show none, stop at the dates and school guide.
5. Test the import with a real export from a willing applicant as soon as one exists: 25 February in Northern Ireland, 18 March elsewhere.

## How reliable this is

A second, separate check tested 243 claims against the original sources: 163 were confirmed, 51 needed a qualification, 24 were wrong and 5 could not be checked. The corrections were carried into these documents, and most were made in the tables. The [published log](data/verification_log.csv) holds 213 of the claims. The others concern the existing product or files that were left out. No student was interviewed, no real medical or dental export was seen, and no rival product was tested behind its sign-in.
