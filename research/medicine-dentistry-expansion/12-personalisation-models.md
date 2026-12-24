# 12. Personalisation models for UKFP, DFT and Scotland VT

Checked on 24 December 2026, for 2027 entry. Everything here is a recommendation unless it carries a source link. Check the official page before acting.

UKFP is the UK Foundation Programme, a new doctor's first two years (F1 and F2). DFT is Dental Foundation Training in England, Wales and Northern Ireland. VT is Scotland's separate Vocational Training. SJT is the Situational Judgement Test, which sets the DFT rank. Oriel is the national website where applicants enter their choices. A placeholder is a guaranteed job whose details are not yet known.

## Short answer

- **Medicine (UKFP)** gets a scored order of the applicant's own imported programmes. Nothing is thrown away, because [an unranked programme can still be allocated at random](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/).
- **Dentistry (DFT)** starts with one question per scheme, "Would you accept this?", and scores only the schemes that pass. A scheme marked ["Not Wanted"](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing) is not offered.
- **Scotland VT** gets a visit tracker and a list of up to seven. It has no national ranking to model.
- All three use a sum that a person can redo by hand. Unknown facts widen the result into a range. They are never quietly counted as zero.
- The model orders a list by the user's own answers. It never says how likely a result is.

**Timing.** The [first release](14-first-release.md) has no score in either app. Medicine gets import, filters, checks and hand ranking. Dentistry gets a preference planner. The scores described here are a second step, to be switched on only if they pass the tests below and interviews with applicants support them (see [19-validation-questions.md](19-validation-questions.md)). The pharmacy app's fit score must not be reused: a trial with invented medical data gave a meaningless number.

## The shared arithmetic

1. The user gives each factor a **weight** from 0 ("ignore") to 5 ("matters most").
2. Each option gets **points** from 0 to 100 on each factor, by a published rule.
3. Total = sum of (weight × points) ÷ sum of weights.
4. **If a fact is missing, the total is worked out twice.** The low end gives the missing part 0 points and the high end gives it 100. The user sees both ends, for example "57 to 91".
5. The list is ordered by the middle of the range. The app says so in words: "Part of this is not published. We placed it at the middle of its possible range."
6. The wider the range, the more of the user's priorities is unknown or unsettled. If it is wider than 40 points, the option goes to a **"Needs your decision"** tray and gets no position until the user gives it one.
7. If the ranges of two neighbours in the list overlap, the app shows "too close to call" beside them.

Weights start equal. The app never fills them in from the user's profile.

## How the two professions differ

| | UKFP | DFT |
|---|---|---|
| What is ordered | Groups, then programmes in the matched group (Northern Ireland: programmes only) | Schemes. The practice comes later |
| How places are given | [Two passes in random rank order. The first looks only at first choices](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/allocation-to-a-foundation-school/) | [Each round of offers goes once down the SJT rank order. Each person gets their highest choice still open](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) |
| Effect of leaving something out | It can still be given | It is not offered while left out |
| Hard exclusion | None, except posts with 0 places | "Not Wanted", chosen by the user |
| What is usually unknown | Placement sites, F2 details, placeholders | The practice, for almost every scheme |
| Output | One complete order, dislikes last | An ordered list, a "Not Wanted" list, and a plan for offers |

**A caution about first choices in medicine.** Because pass 1 looks only at first choices, popularity affects the value of a first choice. The app should explain this and leave the decision to the applicant. It must not suggest a tactical order. In DFT, putting schemes in true order of preference is not penalised (inference from the [published method](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers); the [BDA](https://www.bda.org/news-and-opinion/blog/ranking-your-dental-foundation-training-schemes/) gives similar advice).

---

## Model A: UKFP

### Questions asked

1. Which places matter to you? Add up to three, such as home or a partner's work. Leave blank if none.
2. What one-way journey is comfortable, and what is too long?
3. Will you drive?
4. Mark each specialty in your list: want, fine, or rather not. Do this for F1 and F2 separately if you wish.
5. Do you prefer one hospital for two years, or a change?
6. Do you want a wide mix of specialties?
7. How much does each of these matter, 0 to 5?

### Inputs

| Input | Source | If absent |
|---|---|---|
| Programme code, placements, sites, specialties, places | The applicant's [own Oriel export](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/), read on the device | The app lists which columns it could not find |
| Journey minutes per site | Typed by the user at first. Calculated times come later | Unknown |
| Specialty marks | The user | "Fine", and the screen says so |
| Group facts and links | [data/ukfp_school_policies_2027.csv](data/ukfp_school_policies_2027.csv) and official school pages | "Not published" |

The column layout of the Oriel export is [not published](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/). The model must accept any number of placements: public lists show [four to seven](https://thamesvalley.hee.nhs.uk/wp-content/uploads/sites/5/2026/09/Programme_Preference_indicative-TV.xlsx), and [nine in two three-year programmes](https://southwest.pgmdeducation.nhs.uk/wp-content/uploads/sites/31/2026/12/F1-2027-F2-2028-FINAL-Website-Dec-2026.pdf).

### Factors and points

| Factor | Points |
|---|---|
| Journey | Each placement: 100 at or under the comfortable time, 0 at or over the limit, a straight line between. Average by months. The longest journey is always shown beside it |
| F2 rotations | Want 100, fine 50, rather not 0. Average by months |
| F1 rotations | Same rule |
| Staying put | One main hospital 100, two 67, three 33, four or more 0. Reversed if the user prefers a change |
| Breadth | Number of different specialty families ÷ number of placements × 100. Off unless chosen |

F1 and F2 are separate because applicants seem to weigh them differently: [56% of Belfast students surveyed found F2 placements more influential and 11% F1](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3913402/). That was one school in 2011-12 (149 replies), so it does not justify a preset. Breadth is offered because [48.9% of those who answered the 2026 F2 survey](https://foundationprogramme.nhs.uk/wp-content/uploads/sites/2/2026/10/2026-F2-Career-Destination-Survey-Report.pdf) had changed their intended career path. About a third of F2 doctors answered.

GP placements sometimes name the host hospital instead of the surgery. Their journey counts as unknown until the user confirms the place.

### Limits and preferences

A **filter** hides rows from view and never deletes them. A banner keeps count: "38 hidden programmes still need a position."

A **limit** ("no placement over 75 minutes") moves a programme down. It cannot remove it. The final order has four zones:

1. Programmes scored in order, with "Needs your decision" items placed by hand.
2. Programmes that break a limit, fewest breaks first.
3. Placeholders, which UKFPO says to [rank at the bottom](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/).
4. Posts with 0 places, kept out of the order. [Kent, Surrey and Sussex says a 0 means the programme cannot be chosen](https://kss.hee.nhs.uk/training/kss-foundation/new-starters-recruitment/kss-sfp-programmes/).

The user can move anything. The app will not produce the final list until every available programme has a position, or the user has confirmed "I understand that unranked programmes can still be given to me".

### Group stage

Before a group result, the user can compare groups. Where there is permission to show a list, or the user has their own copy, the app scores every programme in each group and shows the lower quarter, middle and upper quarter. It orders groups by the middle value. Where there is no list, the user marks each group from 0 to 5 after reading the linked pages, and the app says that the order rests on those marks alone.

### Worked example (invented applicant, places and programmes)

Sam is comfortable with 30 minutes and will not go over 75. Weights: journey 5, F2 rotations 4, staying put 3, F1 rotations 2, breadth 1. Total 15. All placements last four months.

| | INV/001 | INV/002 | INV/003 |
|---|---|---|---|
| Journeys (minutes) | 25, 25, 25, 50, 50, 50 | 25, 25, 25, 25, unknown, unknown | 35, 35, 35, 35, 85, 35 |
| Journey points | 77.8 | 66.7 to 100 | 74.1 |
| F2 rotations | want, fine, want: 83.3 | want, fine, unknown: 50 to 83.3 | want, want, want: 100 |
| Staying put | two hospitals: 67 | one to three: 33 to 100 | two hospitals: 67 |
| F1 rotations | rather not, fine, want: 50 | fine, fine, want: 66.7 | want, want, fine: 83.3 |
| Breadth | 100 | 83.3 to 100 | 67 |
| **Total** | **74.9** | **56.6 to 91.1** (middle 73.9) | **80.3** |

Check for INV/001: (5 × 77.8 + 4 × 83.3 + 3 × 67 + 2 × 50 + 1 × 100) ÷ 15 = 74.9.

INV/003 scores highest but has an 85-minute placement, so it goes to zone 2. INV/001 and INV/002 are too close to call. A fourth, INV/004PL, is a placeholder and goes to zone 3.

If Sam lowers F2 rotations from 4 to 3, INV/002 moves ahead (74.4 against 74.3). The app shows this kind of swap, so that nobody reads one decimal place as a fact.

### Explanation text

> **INV/001 is 1st of 4.** Helped by: F2 rotations you marked "want", and a 25-minute journey in F1. Held back by: a 50-minute journey in F2.
>
> **INV/002 is 2nd, too close to call with 1st.** Two F2 sites and one F2 rotation are not confirmed. Its score could be anywhere from 57 to 91.
>
> **INV/003 is 3rd** because one placement is 85 minutes away and you set a limit of 75. Without that limit it would be 1st.
>
> **INV/004PL is last.** Its employer and rotations are not known yet.
>
> This order reflects your answers. It does not show how likely you are to be matched.

---

## Model B: DFT

### Questions asked

1. For each scheme: would you accept a place here, anywhere in its area? Yes, no, or not decided.
2. Which places matter to you, and what journey is too long?
3. How long a journey to the study-day venue is acceptable? Study days are [mandatory](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/post-offers-process).
4. Do you want one year, two years, or either?
5. Do you want to help choose your practice, or would you rather know it in advance?
6. How much does each matter, 0 to 5?
7. If you were offered this scheme, would you accept and stop, or accept and ask for upgrades?

### Inputs

Scheme areas, towns, study venue, study day, length and allocation process come from the official scheme packs in [data/dft_schemes.csv](data/dft_schemes.csv) and [data/dental_scheme_practice_lists.csv](data/dental_scheme_practice_lists.csv). The packs are for 2026/27, and some describe an older process. The 2027 list is due [by April 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing), or [mid-year 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview) on another page. Until then, each fact is labelled "last year's pack". Scheme names change almost every year, so records must not be carried over by name.

### Factors and points

| Factor | Points |
|---|---|
| Area journey | Always a range: the low end uses the farthest main town in the pack, the high end the nearest. Same straight line as UKFP |
| Study-day journey | Same line, using the stated venue |
| Length | Preferred length 100, the other length 50 if the user would accept it |
| Practice process | Matches the user's wish 100, does not match 0, not described: a 0 to 100 range |

Most schemes [let trainees rank practices, taken in national rank order](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/post-offers-process). A few two-year schemes [fix the practice in advance](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/thames-valley-and-wessex/nhs-england---thames-valley-and-wessex-oxfordshire-bloxham-24-month-dental-foundation-training-scheme.docx), and some do not describe a choice. The North London one-year pack describes [an earlier year's process](https://dental.hee.nhs.uk/binaries/content/assets/dental/2026-schemes-by-region/london/nhse-london---north-london-scheme.docx).

Pay is shown as a dated fact outside the score, because nations have published rates for different years. NHS England's [past accepted ranks](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/dental-foundation-training-scheme-popularity) also stay outside the score, on a separate history page. They are ranks of people who accepted, and they are not cut-offs: Greater Manchester South in 2025 had a median of 159 and a last rank of 1,050.

### Hard filters and preferences

Only the user's own "no" sends a scheme to "Not Wanted". The app may point out a broken limit, but it never moves a scheme there itself. If only the farthest town breaks a journey limit, the text says: "You may be placed beyond your limit. You will not know until practices are allocated."

Two warnings are always visible:

- "Schemes marked Not Wanted will not be offered to you while they stay there."
- "You have said yes to 4 schemes. The official guide warns that [ranking few schemes can leave you without an offer](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing). No minimum number is published."

"Not decided" schemes must be settled before the list can be copied.

### Worked example (invented applicant and schemes)

Priya is comfortable with 30 minutes and will not go over 75. She prefers one year, would accept two, and wants to help choose the practice. Weights: area 5, study day 3, length 2, practice process 2. Total 12.

| | Harbour | City (two years) | Vale | Moorland |
|---|---|---|---|---|
| Would accept? | Yes | Yes | Yes | No |
| Area, nearest to farthest | 20 to 50 min: 55.6 to 100 | 25 to 40 min: 77.8 to 100 | 35 to 70 min: 11.1 to 88.9 | |
| Study day | 35 min: 88.9 | 30 min: 100 | 60 min: 33.3 | |
| Length | 100 | 50 | 100 | |
| Practice process | ranks practices: 100 | not described: 0 to 100 | ranks practices: 100 | |
| **Total** | **78.7 to 97.2** (middle 88.0) | **65.7 to 91.7** (middle 78.7) | **46.3 to 78.7** (middle 62.5) | **Not Wanted** |

Order: Harbour, City, Vale. Harbour and City overlap, and so do City and Vale, so both pairs are too close to call.

> **Vale is 3rd of 3, too close to call with City.** Practices in this scheme may be 35 to 70 minutes away, and you will not know which until June. The study day is an hour away.
>
> **Moorland is under Not Wanted** because you said you would not accept it. You will not be offered it unless you move it.

### Offers and upgrades

First offers are due on [18 May 2027](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline), and each offer gives [48 hours to reply](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers). The app keeps the answer to question 7 beside each scheme. If the user accepts with upgrades, it shows only the schemes ranked above the offer and asks "Would you definitely give up your current offer for each of these?", because [upgrades are automatic and cannot be undone](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/posts-and-preferencing). For the 3 June deadline it shows 14:00 BST as the safe time, since official pages give both [14:00](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers) and [16:00](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/recruitment-timeline).

---

## Model C: Scotland VT

There is no scheme score. Applicants visit practices, and [both sides list up to seven](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf). In a tie, the trainer's preference is used.

**Before visits.** The user plans dates around rural visits from [21 May 2027 and all others from 24 May](https://www.nes.scot.nhs.uk/our-work/dental-vocational-foundation-training/), both 10:00 BST. The practice prospectus opens to applicants only then, so the app starts empty and the user types in practices.

**After each visit.** The user marks six points from 1 to 5: journey, suitable equipment, type of work, support when stuck, how the day is organised, and "could I work here for a year?". Unanswered questions show as "ask", and the total is a range as above. A practice with fewer than four answers is not placed.

**The list.** Up to seven, in the user's order. Checks: more than seven, fewer than seven (the handbook says [fewer trainers means less chance of a match](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf)), any trainer who is a close relative, and any practice the user would not work in. The handbook says to leave both of those out.

**Warnings.** Accepting a direct appointment means [any preference list is disregarded](https://www.nes.scot.nhs.uk/media/zsgd0ssq/dvt-applicant-handbook-2026-2027-intake.pdf). Rejecting a match, or missing the 48 hours after 9 June, withdraws the application. A first DFT offer on 18 May needs a reply before Scottish visits begin, and [accepting one route withdraws the other](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/overview).

**Example.** After two invented visits, Craig Practice has six answers and averages 4.3 out of 5. Loch Practice has four answers, adding up to 15. The two gaps could each be anything from 1 to 5, so its average is between 2.8 and 4.2. The app says: "Ask Loch about support when stuck and how the day is organised before you compare them."

Notes about a practice can mention a real person. They stay on the device, are left out of any shared file, and the app offers to delete them after the process.

---

## What must never be used

| Never | Why |
|---|---|
| A chance, odds or likelihood of allocation | The UKFP rank is random and [hidden until recruitment ends](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/allocation-to-a-foundation-school/). DFT rank is [released with offers](https://dental.hee.nhs.uk/dental-trainee-recruitment/dental-foundation-training/applicant-guide/ranking-offers-and-post-offers), after the main window closes |
| Past ratios or ranks as points | They describe other people's choices in other years |
| Protected characteristics, or guesses at them | Ethnicity, religion, disability, pregnancy, sexual orientation and the rest must not be asked for, inferred or scored |
| Stand-ins for them | Name, medical or dental school, school type or home-area deprivation must not affect an order |
| Trainer or supervisor reputation | Trainer names are personal data, opinions cannot be checked, and a wrong one harms a person |
| Eligibility verdicts | Pre-allocation, priority status and special circumstances are official decisions |
| Paid placement | The order must come from the user's answers alone |

## Accessibility and safeguards

- Any drag action needs [an alternative that needs no dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), such as "move up", "move to position" and number entry.
- Zones, unknowns and warnings use words as well as colour. Screen readers announce rank changes.
- Needs are met by neutral settings: longest journey, number of sites, no driving. The app never asks for a reason. Health information has [extra protection in law](https://www.legislation.gov.uk/eur/2016/679/article/9).
- Answers and imported files stay in the browser. The app says this at the point of entry, saves as the user works, and offers one-tap deletion.
- The app never writes to Oriel. It gives an ordered list and reminds the user to [press save](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/group-and-programme-preferencing/) and check that it saved.
- Every rule shows its nation, entry year and the date it was checked.

## How to test the model

Do these before any applicant relies on it.

| Test | Pass mark |
|---|---|
| **Hand sums.** The two scored examples above, plus ten more worked out on paper | Exact match to one decimal place |
| **Logic.** Improving one fact never lowers a total. Zero-weight factors change nothing. Filling in an unknown keeps the total inside the earlier range | No failures in 10,000 random cases |
| **Nothing lost.** Every programme in the import is in one of the four zones, whatever the filters | No missing or doubled rows |
| **Awkward files.** 4 to 9 placements, blank sites, 0 places, missing groups, colour-only signals | Correct result, or a clear warning |
| **DFT exclusion.** No path moves a scheme to "Not Wanted" without the user's action | None found |
| **Stability.** Change each weight by one | Any move of the top choice is shown to the user |
| **Agreement.** Ten people order 12 invented programmes by hand, then see the score | It agrees on at least 75% of clear pairs, and beats sorting by journey alone |
| **Understanding.** Ask "What does 75 mean?" and "What happens to the ones at the bottom?" | At least 8 of 10 answer correctly, and nobody reads it as a chance |
| **Access.** Keyboard only, screen reader, 200% zoom, real phones | Whole task completed |
| **Privacy.** Watch network traffic during import and scoring | No answer or file content leaves the device |

If the agreement or understanding test fails, release filters, marks and hand ranking without the number.

## Limits

- This research found no test of a scoring model with UK foundation or dental applicants.
- The point rules, the 40-point tray and the test marks are design judgements.
- No real 2027 Oriel export has been seen. Factors may be dropped if its columns do not support them.
- The DFT and VT question lists rest on official process pages and little student evidence. A 2021 paper on how foundation dentists chose their DFT scheme found [location was the main factor](https://doi.org/10.1038/s41415-021-2725-5), which supports asking about places first. It had 226 replies from 588 people, and only its summary was read.
