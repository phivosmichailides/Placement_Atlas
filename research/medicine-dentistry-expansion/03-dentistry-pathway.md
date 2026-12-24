# Dentistry pathway: how a UK dental graduate gets a training place for September 2027

Checked on 24 December 2026. Dates can change, so check the official page linked beside each one. Times are GMT before 28 March 2027 and BST after. Points marked (inference) are judgements drawn from the sources.

## The answer

- A new dentist does one supervised year in an NHS practice before working independently in NHS primary care. There are **three main routes for 2027**: a national match for England, Wales and Northern Ireland; a rural offer in Wales; and a separate match in Scotland.
- The national match is decided by **one test score and one ranked list of schemes**. A scheme is a group of practices in one area. The practice itself is settled later, by the region.
- Scotland works the other way round. Applicants visit practices, and **both sides rank each other**.
- **The only dental foundation application windows found still to come are two small Welsh ones, both 2 to 26 February 2027.** One is the rural offer and one is for academic posts. Both need the national DFT application and the November 2026 test.
- **The two main routes collide in May.** National offers must be answered before Scottish visits begin.
- **One question has no published answer:** whether UK graduates are offered places before overseas graduates in 2027.

## Terms

| Term | Meaning |
|---|---|
| BDS | The dental degree |
| GDC | General Dental Council, the regulator. Dentists must be on its register |
| DFT | Dental Foundation Training, the year in England, Wales and Northern Ireland |
| DVT, VT or VTS | Dental Vocational Training, the Scottish equivalent |
| WERO | Welsh Enhanced Recruitment Offer, for rural practices in Wales |
| SJT | Situational judgement test: realistic work scenarios with scored answers |
| Oriel | The NHS website used for applications, ranking and offers |
| Performers list | The NHS list a dentist must join to treat NHS primary care patients |
| Educational supervisor, or trainer | The dentist in the practice who supervises the new dentist |
| HEIW, NIMDTA, NES | The training bodies for Wales, Northern Ireland and Scotland |

## The map

```mermaid
flowchart TD
    A["Final-year dental student or eligible dentist"] --> B["DFT application<br/>23 July to 26 Aug 2026, closed"]
    A --> S1["Scotland DVT application<br/>16 Sept to 9 Oct 2026, closed"]

    B --> C["SJT, 4 to 12 Nov 2026<br/>100% of the national rank"]
    C --> W1["Optional: WERO, rural Wales<br/>apply 2 to 26 Feb 2027<br/>(academic posts in Wales: same window)"]
    W1 --> W2["WERO only: rank 9 to 12 March<br/>online interview 16 to 18 March"]
    W2 --> W3["Offers 23 to 31 March<br/>48 hours to answer"]
    W3 -->|"Accepted"| Z["Training starts 1 Sept 2027"]

    C --> D["Rank DFT schemes<br/>from 7 April 2027<br/>closes 6 May, 10:00 BST"]
    W3 -->|"No Welsh local place"| D
    D --> E["First offers 18 May<br/>score and rank revealed"]
    E -->|"Offer"| F{"Answer within 48 hours"}
    E -->|"No offer"| R["Reserve list<br/>further matches in rank order"]
    R -->|"Later offer"| F
    F -->|"Accept"| G["Scheme held"]
    F -->|"Accept with upgrades"| U["Automatic moves up the list<br/>until 3 June, act by 14:00 BST"]
    F -->|"Reject or no answer"| X["Out of this DFT round"]
    U --> G
    G --> H["Details sent to regions 9 June"]
    H --> I["Practice allocated locally<br/>usually by national rank and preference"]
    I --> Z

    S1 --> S2["Visits and trainer interviews<br/>rural from 21 May, others from 24 May"]
    S2 -->|"Direct appointment"| Z
    S2 --> S3["Both sides rank up to 7<br/>28 May to 7 June, 14:00 BST"]
    S3 --> S4["Match result 9 June, 14:00 BST<br/>48 hours to answer"]
    S4 -->|"Accepted"| Z
    S4 -->|"Unmatched"| S5["Clearing opens 14 June"]
    S5 --> Z

    F -.->|"Accepting DFT withdraws the Scottish application"| S2
```

All 2027 dates in the Scottish route, and the DFT ranking and first-offer dates, are published as subject to change. Most dates are also in [recruitment_timeline.csv](data/recruitment_timeline.csv).

## Route 1: DFT in England, Wales and Northern Ireland

### Who can apply

The [application window](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) closed on 26 August 2026 at 10:00 BST. [Late applications are not accepted](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/applying), so anyone who missed it waits for 2028 entry.

| Requirement | 2027 rule |
|---|---|
| Degree | BDS or equivalent [by 2 June 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/eligibility). For offers, the cut-off is [12:00 BST that day](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) |
| Registration | [Full GDC registration](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/eligibility) by 1 September 2027. Temporary registration is not accepted |
| Performers list | Join [at the start, or exceptionally within three months](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/eligibility) |
| Dentists who qualified outside the UK and the European Economic Area (EEA) | Must have [passed ORE Part 2 or LDS Part 3](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/dental-foundation-training-dft-person-specification/dental-foundation-training-(dft)-person-specification-2027), confirmed before offers go out. These are the UK exams for such dentists |
| Previous DFT | Someone who gave up or was removed from DFT needs [supported permission to reapply](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/eligibility) |

### The test

The SJT is the only assessment. It ran from 4 to 12 November 2026, with [56 questions in 105 minutes](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/situational-judgement-test). Fifty questions count. The other six are pilot questions used to break ties. If a tie remains, [scores in the test's four domains](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) decide it. There is no interview.

### Ranking schemes

- The window opens on 7 April 2027, with [no opening time published](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline), and closes on 6 May at 10:00 BST. Both dates are subject to change.
- Applicants do not see their rank during this window. Score and rank arrive [on offers day](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers), so they are known when preferences reopen later.
- Each scheme goes under "Preference" or "Not Wanted". ["Not Wanted"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) means the applicant would not accept it under any circumstances, and it is not offered while it stays there. Everything under "Preference" can be.
- Someone who lists only a few schemes can end up with no offer even with a good rank. The guide calls this ["preferencing yourself out"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing).
- An applicant who saves no preferences is [left out of the match](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers).

The computer takes applicants [strictly in rank order](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) and gives each their highest listed scheme with a space. So an ambitious first choice costs nothing, and schemes can be listed in true order of preference (inference).

The 2027 scheme list is **not published yet**. There were [about 71 schemes](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview) for 2026. An independent site counts [932 indicative places](https://dentaltrainingmap.co.uk/dft/) across the 71 schemes. This is not an official total, and Scotland is not in it. Two-year schemes, which add a hospital-based core training year, are [in the same list](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing).

Applicants with approved special circumstances get [priority for a region, not a scheme](https://dental.hee.nhs.uk/dental-trainee-recruitment/special-circumstances), and no guarantee of an offer. No option for couples to link their applications was found in the 2027 guide.

### Offers and upgrades

- First offers are due on [18 May 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline). No time of day is given.
- There are [48 hours](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) to accept, accept with upgrades, or reject. There is no option to hold. Silence counts as rejection, and rejection ends DFT offers for the round.
- **Upgrades are automatic and cannot be undone.** The old scheme is lost at once. Applicants should rank above their offer [only schemes they would definitely take](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing). They can [opt out of further upgrades](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) later.
- Someone without an offer stays on the reserve list. Declined places are re-offered in rank order [until details go to regions](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers), which is due on 9 June.
- **The upgrade deadline is 3 June 2027, but official pages disagree on the time.** The [timeline](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) says 16:00 and the [offers page](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) says 14:00. Act on 14:00 BST. It is earlier, and its page was reviewed more recently (5 November against 4 August 2026).
- Swaps between applicants are not allowed.

### Getting an actual practice

National recruitment allocates a scheme. The region then allocates the practice [after the upgrade deadline](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/post-offers-process). In most schemes the trainee ranks practices and the national rank decides who goes first.

| Area | Local process, from the latest official document found |
|---|---|
| Wales, 2027 | Rank practices [14 to 16 June](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/dft-national-recruitment/). Allocation on 16 June, by national rank |
| Northern Ireland, 2027 | Rank Schemes A, B and C, then rank [every supervisor in the allocated scheme](https://www.nimdta.gov.uk/media/e3ghdvip/es-applicants-guide-27-28.pdf). 48 hours to answer. Rejecting ends offers in Northern Ireland |
| East Midlands, 2026 | [Online form ranking all practices](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/east-midlands/east-midlands---derbyshire-scheme.docx). Late forms are handled last |
| Yorkshire and the Humber, 2026 | Rank practices in the area. [All allocations are final](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/yorkshire-and-the-humber/nhse-yh---area-1-scheme.docx) |
| East of England, 2026 | Review practice information online, then rank. [Results within two weeks](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/east-of-england/nhse-east-of-england---bedfordshire-dft-scheme.docx) |
| Thames Valley and Wessex, 2026 | Practices send presentations, trainees rank, then [confirm within 48 hours](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/thames-valley-and-wessex/thames-valley-and-wessex-berkshire-scheme.docx) |
| South West, 2026 | By national rank. At least one scheme [encourages visits before ranking](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/south-west/nhs-england---south-west---bath-and-west-scheme.docx) |

Three cautions apply.

- These documents may change for 2027. Only 39 of the 71 packs published for 2026 say they describe the 2026 process. The rest describe an earlier year or give none. The North London pack, for example, [describes 2024](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/london/nhse-london---north-london-scheme.docx).
- Some two-year schemes come with [a stated practice](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/thames-valley-and-wessex/nhs-england---thames-valley-and-wessex-oxfordshire-bloxham-24-month-dental-foundation-training-scheme.docx) or describe no trainee choice.
- Many practice lists go only to trainees already allocated to the scheme. Where a map is public, [the practices may change](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/east-of-england/nhse-east-of-england---bedfordshire-dft-scheme.docx). In April and May an applicant usually knows an area, a study centre and some towns, and cannot see the exact commute (inference).

## Route 2: WERO in rural Wales

WERO is a [local recruitment scheme](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/welsh-enhanced-recruitment-offer-wero/dental-foundation-training-dft-wero-1-year/) for specific rural practices in West, North and Central Wales. It gives an answer before national scheme ranking starts. A two-year version is marked [only "coming soon"](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/welsh-enhanced-recruitment-offer-wero/wero-longitudinal-2-years/).

- **Who:** people who took part in the national DFT round, including the November SJT, and who have an existing link to Wales. Living, studying or having studied there, or speaking Welsh, all count. Family or other strong links are [considered case by case](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/welsh-enhanced-recruitment-offer-wero/dental-foundation-training-dft-wero-1-year/).
- **Pay:** [£50,125 in total](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/welsh-enhanced-recruitment-offer-wero/dental-foundation-training-dft-wero-1-year/), made up of £48,625 basic pay and a £1,500 rural grant.
- **Dates:** published only as [an image](https://emedia1.nhs.wales/HEIW2/cache/file/15F026F7-2E51-42B2-8280F7C8C1EAC639.png), so they are easy to miss.

| Step | 2027 dates |
|---|---|
| Apply on Oriel, as a separate vacancy | 2 to 26 February |
| Longlisting and shortlisting | 2 to 3 March |
| Applicants rank posts | 9 to 12 March |
| Online interviews | 16 to 18 March |
| Allocation | 19 March |
| Offers, with 48 hours to accept or decline | 23 to 31 March |

No closing time is shown, so apply before the last day. The page text says places are known "in April", while the image shows offers from 23 March. Watch Oriel and email from then. The pages checked do not say what happens to a national DFT application after a WERO place is accepted. Ask HEIW.

**Academic posts in Wales use the same window.** Academic DFT adds research or teaching to the foundation year, and it is [a separate Oriel application](https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/adft/) for people who sat the November SJT. Its dates are also [in an image](https://emedia1.nhs.wales/HEIW2/cache/file/15E6218D-DCEA-4431-A1E56BF3D9EF3924.png): apply 2 to 26 February, shortlisting 3 to 4 March, online interviews 16 to 18 March, offers 23 to 31 March, with 48 hours to answer. It shows no ranking step. England has [no separate academic recruitment](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/eligibility) for DFT.

## Route 3: Scotland, a two-way match

Applications [closed on 9 October 2026](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/) at 12:00 BST. The [2027 applicant handbook](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf) sets out a process with no national rank and no SJT.

| Step | 2027 date, subject to change |
|---|---|
| Rural practices open for visits | [21 May, 10:00 BST](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/) |
| All other practices open for visits | 24 May, 10:00 BST |
| Ranking on Oriel | 28 May, 10:00 BST to 7 June, 14:00 BST |
| Match results, with 48 hours to answer | 9 June, 14:00 BST |
| Clearing opens | 14 June, by 16:00 BST |
| Start | 1 September |

- Applicants contact trainers, visit or meet online, and are interviewed. They pay their own travel.
- A trainer can offer a [direct appointment](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf) during the visit period. This bypasses the ranking.
- Everyone else ranks up to seven trainers, and trainers rank up to seven applicants. Mutual first choices are matched first. The trainer's preference settles a tie.
- Rejecting a match, or missing the 48 hours, withdraws the application with no further offers.
- Unmatched applicants go to clearing while posts remain.
- Eligibility includes at least [three months' continuous clinical experience](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf) in the last two years.

A list alone does little: being on a trainer's list depends on contact and interview. The handbook warns that listing fewer trainers lowers the chance of a match.

Pay is [£42,733](https://www.publications.scot.nhs.uk/files/pcs-dd-2026-02.pdf) from April 2026. A trainee in an eligible rural or shortage area can claim [£12,500 more](https://www.scottishdental.nhs.scot/wp-content/uploads/2026/12/Amendment-No.-171-to-the-SDR-GP234-deadline-10-December-2026.pdf), with conditions. It must normally be repaid in full if they are not met.

## The clash between DFT offers and Scottish visits

An applicant may apply to both, but [accepting a post in one withdraws the other application](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview).

| Date, 2027 | DFT | Scotland |
|---|---|---|
| 18 May | First offers | Practices not yet open to visits |
| About 20 May | 48 hours run out | Still not open |
| 21 May | | Rural visits begin |
| 24 May | | All other visits begin |
| 3 June | Upgrades end | Visits and ranking under way |
| 9 June | Details sent to regions | Match results |

So someone with a first-round DFT offer must answer **before seeing a single Scottish practice through the official visits**:

- **Accept, with or without upgrades:** the Scottish application is withdrawn.
- **Reject or let it lapse:** DFT is over for the round, and the applicant depends on Scotland alone.

The guide describes the two processes as ["aligned"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers), but the published 2027 dates leave no time to compare offers from both (inference). Someone still on the DFT reserve list can make Scottish visits, and may then receive a DFT offer with its own 48-hour limit.

Applicants to both should decide before 18 May what they would do if the DFT offer came first. A tool should present that decision without advising which to pick.

## The unanswered question: are UK graduates placed first in DFT?

**Not established for 2027.** The evidence is:

| Source | What it says |
|---|---|
| [Slides for 2023 entry](https://heiw.nhs.wales/files/dft-202324-dental-dean-presentation/) | UK dental school applicants "will be given priority", because they had no other way onto the performers list |
| [Meeting minutes, July 2023](https://copdend.org/wp-content/uploads/2023/12/Confirmed-Minutes-18.07.2023.pdf) | Refer to a separate "List B" of remaining candidates |
| [2027 ranking page](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) | Describes one national ranking. States no priority by place of qualification |
| [2027 eligibility page](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/eligibility) | UK dental schools will be asked to confirm eligibility of international students, called "international cap candidates". It does not explain the effect |
| [Medical Training (Prioritisation) Act 2026](https://www.legislation.gov.uk/ukpga/2026/7/pdfs/ukpga_20260007_en.pdf) | Covers doctors. The BMA says [dental posts are not included](https://www.bma.org.uk/advice-and-support/career-progression/training/what-the-new-law-means-for-uk-graduate-prioritisation) |

Silence in the 2027 guide does not prove the old practice ended. The official 2027 webinar was not checked, because no transcript was available. Two groups need a direct answer from the recruitment office through its [Applicant Support Portal](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview): graduates of overseas dental schools, and international students at UK dental schools.

Recommended wording for a tool: "Earlier rounds gave UK graduates priority. The 2027 guide does not say whether this continues. Ask the recruitment office."

**Scotland does publish its rule, and it is different.** Graduates of UK schools and of schools outside the European Economic Area are [considered first](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf). Graduates of EEA schools wait, and are considered only if posts remain after clearing. That rule does not apply to DFT.

## Old methods to ignore

| Older information | Position for 2027 |
|---|---|
| A [75% SJT and 25% communication station](https://heiw.nhs.wales/files/dft-202324-dental-dean-presentation/) split, an option for 2023 entry | Not in the 2027 rules |
| "National ranking interviews", still mentioned in some [2026 scheme packs](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/south-west/nhs-england---south-west---bath-and-west-scheme.docx) | Leftover wording (inference). National DFT has no interview. WERO and Welsh academic DFT do |
| Replacing SJT ranking with [preference-informed allocation](https://copdend.org/wp-content/uploads/2023/12/Minutes-11.10.2023.pdf) | Discussed in 2023. Not adopted for this cycle |
| Joint two-year posts [only in the North East and Yorkshire](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/joint-dental-foundation-core-training) | Out of date. Government evidence says they are now [in all English regions](https://assets.publishing.service.gov.uk/media/6ad22804dfa45fcb6753cb1e/ddrb-pay-review-body-written-evidence-2027-to-2028.pdf) |
| Medicine's rules, including random placement in an unranked programme | Do not apply to DFT |

## Smaller conflicts in the official pages

| Topic | Conflict | Safer reading |
|---|---|---|
| Ranking opens | [7 April 2026](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) or [7 April 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) | 2027. The other is a typing error (inference) |
| 2027 scheme list | [By April](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) or [mid-year](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview) | April fits the ranking window, but plan for it being late |

## After the first year: only what expansion needs

| Stage | How it works | Fit for a later tool |
|---|---|---|
| **Dental Core Training (DCT)**, mostly hospital posts of 12 months, at levels 1 to 3 | One UK-wide round. The test and each of two online interview stations [count equally](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-core-training-dct/dental-core-training-recruitment/ranking-offers-and-feedback), then one ranked list of named posts. [Portfolios are not used in 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-core-training-dct/dental-core-training-recruitment/situational-judgement-test-sjt-and-interviews) | Best candidate. The [2026 post file](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-core-training-dct/dental-core-training-recruitment/dental-core-training-dct-posts) had 697 rows, 665 places and a unique code per post. The 2027 file is not out |
| **Dental specialty training (DST)**, such as orthodontics or oral surgery | Entry normally follows [the second core year](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-specialty-training/dental-specialty-training-dst/eligibility-for-specialty-training). Few posts. For at least one specialty, exact posts appear [only after applications close](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-specialty-training/special-care-dentistry/overview-of-special-care-dentistry/vacancies-and-preferencing) | Poor. Dates and links are enough |
| **Oral and maxillofacial surgery (OMFS)**, surgery of the face, mouth and jaws | A medical specialty that needs [both degrees](https://medical.hee.nhs.uk/medical-training-recruitment/medical-specialty-training/person-specifications/person-specifications-2027/oral-and-maxillo-facial-surgery-st1-2027). It follows the [medical timetable](https://medical.hee.nhs.uk/medical-training-recruitment/medical-specialty-training/surgery/oral-and-maxillofacial-surgery-omfs-st1/overview-of-oral-and-maxillofacial-surgery-omfs-training-st1/recruitment-timelines-omfs) and falls under the [medical priority rules](https://www.bma.org.uk/advice-and-support/career-progression/training/what-the-new-law-means-for-uk-graduate-prioritisation) | Belongs with medicine. Link to it from dentistry |

DCT applications for 2027 run from [7 January, 10:00 GMT to 28 January, 16:00 GMT](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-core-training-dct/dental-core-training-recruitment/dct-recruitment-timeline). Applicants need [12 months' clinical experience](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-core-training-dct/person-specifications-for-dental-core-training-dct-recruitment/dental-core-training-dct1-person-specification) by the start, so this round does not suit someone graduating in 2027.

The [new early-years curriculum](https://copdend.org/wp-content/uploads/2026/10/EYDT-CURRICULUM-SEPT-2026-VERSION-01092026.pdf) gives the first-year core certificate after a 24-month scheme only if the review panel agrees. The scheme guide should label every scheme as 12 or 24 months (recommendation).

## What this means for the dentistry companion

The proposed screens are in [14-first-release.md](14-first-release.md). This pathway adds four recommendations:

1. Publish the Welsh dates by 1 February 2027, and keep them at the top of the dates page until 26 February.
2. Keep DFT and Scotland as separate planners, but ask early whether the user applied to both, then show the May clash.
3. Warn before any scheme is placed above an accepted offer, because an upgrade is automatic.
4. After 3 June, switch to a local-stage view: region, national rank, practice deadline and notes the user types in.

## Limits

- Scheme names, places and local dates for 2027 were not published for England. Northern Ireland's trainee ranking dates were not found.
- Local processes for England come from packs for 2026, some of which describe older years.
- National pay for September 2027 starters has not been published. The Scottish figure is the 2026/27 rate, and the WERO figure is what HEIW advertises for its 2027 posts.
- Oriel itself was not seen from the inside, so screen wording may differ.
- Past ranks and place numbers are history. None of them is a chance of getting in.
