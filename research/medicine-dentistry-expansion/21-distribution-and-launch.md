# 21. Reaching applicants, and the launch plan by date

Written 25 December 2026. Proposals here are recommendations. Nothing should be sent without the owner's approval. **Update, later the same day:** the owner sent the first request, for testers and conversations, to nine medical societies: Southampton, Leeds, Aberdeen, Exeter, Glasgow, Warwick, UEA, Keele and Ulster. That is earlier than the 4 to 8 January planned below, so expect replies after the holidays. Allow one follow-up to each, not before about 11 January.

## The answer

1. **Open medicine in three small steps, each a few days before an official deadline.** Dates and school guide before 10 February; group pages before 25 February; import and ranking before 18 March. Dentistry follows before 7 April.
2. **Ask for help before asking for attention.** In January the request to student societies is for testers and conversations. A request to share comes only after something is open and has been tried by students.
3. **Go through organisations, once each.** University societies are the most direct route in both professions. Forums restrict promotion, and official bodies do not endorse third-party tools.
4. **Do not approach organisations that sell a competing ranking tool,** and take no sponsorship this cycle.
5. **No 2027 date has moved.** All 30 dates in the preview were confirmed against the official pages on 25 December.

## Dates re-checked on 25 December 2026

Every 2027 date in `pathways/data/medicine.json` and `pathways/data/dentistry.json` was read again on the official page it came from. The full table is [milestone_reverification_2026-12-25.csv](data/milestone_reverification_2026-12-25.csv), 96 rows.

| Result | Rows | Meaning |
| --- | --- | --- |
| Confirmed | 82 | The page states the date we hold. This includes all 14 medicine and all 16 dentistry dates in the preview |
| Changed | 0 | |
| Not stated | 5 | The page no longer gives the date, or never gave a day |
| New or missing from our files | 9 | On an official page, but not in our tables |

Points to act on:

- **The dental upgrade deadline on 3 June 2027 is still given two times.** The [offers page](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) says 2pm and the [timeline](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline) says 4pm. Keep showing both and treating 14:00 BST as safe.
- **One medicine date is missing from the preview's data file.** It has been added to [recruitment_timeline.csv](data/recruitment_timeline.csv). The form that passes a new doctor's support needs to their foundation school (called STEP) is open from 1 March 2027, 09:00, to 12 May 2027, 09:00. The UK Foundation Programme Office page was changed on 23 December. It belongs in the "after the match" dates.
- **Four Welsh dental dates were missing from our timeline table and have been added.** Shortlisting for the rural offer is on 2 and 3 March 2027, and for academic posts on 3 and 4 March. Allocation for both is on 19 March.
- **Eight rows in [recruitment_timeline.csv](data/recruitment_timeline.csv) held a day, a time or a quotation that the page does not print, and were corrected on 25 December.** Examples are a Scottish placeholder date given only as "approximately May" and a 17:00 that is not in the source. Each is now marked month-only, or has the unprinted part removed and a note in its place.
- **The 2027 dental scheme list is still not published.** The official page still says "by April 2027".
- The UK Foundation Programme Office helpdesk was down on 23 December and restored on 24 December. No recruitment date moved.

Two notes on how the check was done. The Northern Ireland training agency's pages failed a direct download and were read through a second tool, so those quotations are one step removed. The Welsh site asks automated visitors to wait 30 seconds between pages and to visit at night; five pages had been read before this was noticed, and none after.

## The launch plan, by date

Official dates are from the [UKFP 2027 timeline](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/ukfp-2027-application-timelines/) and the [DFT timeline](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline). The build calendar behind this is in the [effort estimate](17-effort-estimate.md#calendar-working-back-from-official-dates), and the interview plan is in the [validation questions](19-validation-questions.md#timetable). This table adds who is contacted and what they are asked.

| When (2027) | Official event | What is open | Who is contacted, and the ask |
| --- | --- | --- | --- |
| 4 to 8 January | | Invite link only | Ask the university whether interviews need ethics approval. Send reuse permission requests. Write to the first-wave medical societies and the national student committee: testers and conversations, not sharing |
| 11 to 22 January | 15 January, 12:00: last day to withdraw from one early route in England | Invite link only | Interviews. Pitch one article to a student publication. Ask forum moderators what is allowed |
| 22 January | | | **Decide:** do students want this beyond what they already use? |
| About 25 January | 27 January, 12:00: last day to withdraw from pre-allocation or local matching | **Step 1 opens to everyone:** dates, how places are decided, school guide | One note to each society that replied: the guide is open, share it if useful. Ask the careers pages that already list outside resources |
| 1 to 10 February | **10 February, 12:00: school ranking closes** | Step 1 | Leave final-year medical students alone. Write to the national dental student bodies and the independent dental map |
| 22 to 24 February | | **Step 2 opens:** group pages; import as a trial | A note to societies in all four nations. Ask for one volunteer in Northern Ireland with a real export |
| **25 February** | School results. Group ranking opens in England, Scotland and Wales. Programme ranking opens in Northern Ireland | Step 2 | Nobody. Fix what the first real file shows |
| 10 March, 12:00 | Group ranking closes | | |
| 15 to 17 March | | **Step 3 opens:** import, timeline, ranking, check and copy | A note to societies and near-peer teaching groups running "how to rank" sessions |
| **18 March, 15:00** | Group results. Programme ranking opens | Step 3 | Nobody new. Answer reports within two days |
| **31 March, 12:00** | Programme ranking closes | | |
| 29 March to 6 April | | **Dentistry opens:** dates, how offers work, preference planner | One note to each dental school society and the national bodies |
| **7 April** | Dental scheme ranking opens (subject to change) | Dentistry | |
| 14 April | Medicine programme results | | Short anonymous survey of medicine users |
| 6 May, 10:00 | Dental scheme ranking closes (subject to change) | Scottish visit planner by 7 May | Scottish dental societies, before visits open on 21 and 24 May |
| 18 May | First dental offers (subject to change) | | |

Each step opens only if its blockers in the [launch notes](../../docs/expansion/06-launch.md#release-blockers) are cleared, and each can be held back under the [stop conditions](14-first-release.md#stop-conditions). If the January interviews show little need, stop at step 1.

## Who to reach

The register is [distribution_channels.csv](data/distribution_channels.csv): 142 organisations, 88 for medicine and 54 for dentistry, each with its public contact route, any rule it sets on promotion, a suggested ask and timing. It names organisations only. Email addresses were left out; the linked page gives the current one.

### Medicine

| Order | Channel | Why | Caution |
| --- | --- | --- | --- |
| 1 | University medical societies. A first wave of about twelve, across all four nations | One post reaches final-years directly | No written rules on promotion were found. Two run sponsorship schemes and may expect payment. Ask, and offer none |
| 2 | Near-peer "how to rank your foundation programme" sessions run by junior doctors | They already teach this to final-years | The 2027 organisers have to be found by hand |
| 3 | A university careers page that already lists an outside resource | A free independent tool is a credible addition | One school found so far |
| 4 | The national medical students committee | A representative in every school. Good for review | It is a trade union committee and does not link outside tools. Never imply endorsement |
| 5 | Free education sites for junior doctors that accept contributed articles | One states an audience above 80,000 and is open to non-financial collaboration | Reach figures are the organisations' own |
| 6 | The UK medical student forum on Reddit | Probably where most ranking talk happens | Its rules could not be read. Ask the moderators first, and read the rules by hand |
| 7 | Medical school staff who give the application briefing | Every school has one | Slow, and likely to want evidence first |
| 8 | A student publication | National readership | Needs a real article with a declared interest, not a product piece |
| 9 | The UK Foundation Programme Office helpdesk and foundation schools | Not promotion: a courtesy note and questions about data accuracy | They will not endorse |

**Do not approach** the two organisations that sell a competing foundation ranking tool, or the locum agency that publishes school comparisons. An insurer that writes about ranking to sell financial products is not a neutral partner either.

### Dentistry

| Order | Channel | Why | Caution |
| --- | --- | --- | --- |
| 1 | The national dental students' association | The only body with a representative in every school | Its site must be opened by hand |
| 2 | The professional association's student committee | Representatives from each school, and it already publishes ranking advice | It keeps a test-preparation course for paying members |
| 3 | Dental school societies with a public contact route | One post each in the week scheme ranking opens | Sixteen schools have graduates in 2027. No society was found for one of them |
| 4 | A student journal that accepts submissions | A how-to-rank article fits | Editorial only |
| 5 | The independent dental training map | The closest existing tool. Link to it instead of copying it | Ask before publishing anything that overlaps |
| 6 | The council of dental schools | One route to final-year leads | Slow |
| 7 | Scottish societies and a Scottish trade magazine | Timed for practice visits from 21 and 24 May | Small audience |

**No sponsorship this cycle.** The three indemnity organisations sponsor student events and are sellers. The trade press sells sponsored content: use editorial routes only.

## Rules that limit promotion

| Place | Rule found | What to do |
| --- | --- | --- |
| The Student Room | Advertising is not allowed. Student surveys are encouraged if posted once, in the right forum. Seen as search results only, because the page blocks automated reading | Confirm by hand. Post a survey, not the tool |
| Reddit, medical and dental forums | Rules could not be read by the research tools | Read the sidebar by hand. Ask moderators before posting anything |
| Closed applicant groups on Facebook and messaging apps | Not public | Do not join. Ask a society representative to share |
| NHS England, the foundation programme office, and the Scottish, Welsh and Northern Irish training bodies | They do not link or endorse outside tools | Tell them the tool exists and ask how to report an error. Avoid their busiest weeks |
| This project's own rule | One post per society. No member lists. No messages to individuals found on forums | From the [validation plan](19-validation-questions.md#recruiting-through-societies) |

## What the owner can truthfully say

Checked on 25 December 2026 against the live site, the repository and the published article:

- Placement Atlas is free and independent, and is live for pharmacy foundation training with 4,064 programme listings across 12 regions of England and Wales, from an October 2026 Oriel export.
- Chemist+Druggist published an [interview about it on 8 December 2026](https://www.chemistanddruggist.co.uk/analysis/how-this-mpharm-student-built-a-pre-reg-comparison-tool-in-2-weeks-FW4WOK43QVFMDO4DKLJEMD7QPU/).
- A test version for medicine and dentistry is on the live site and opens by invite link.

No number of users has been verified, so none should be quoted. No NHS body, university or Oriel endorses the product. The medicine import has not been tried on a real 2027 file.

## Limits

- Nobody had been contacted when this was written, so every "why" above is a judgement from public pages.
- Ten medical school societies could not be verified and were left out, and several rows rest on search results because the page refused automated reading. The `evidence_level` column says which.
- No public figure for final-year reach exists for most societies.
- The people who run this year's near-peer sessions, and this year's closed applicant groups, are not known.
- Whether any channel will agree is unknown until it is asked.
