# 9. How the match works

Written 25 December 2026. It describes the staging preview. Read it with the code open: [recommend.js](../../pathways/app/core/recommend.js), [score.js](../../pathways/app/core/score.js), [criteria.js](../../pathways/app/core/criteria.js).

## The short version

- A person says what matters and how much. Each option is compared with those answers, and with nothing else.
- Answers fall into seven areas. A whole area can be turned up or down.
- Only a must-have can rule an option out. A preference can only move it.
- A gap in the published facts widens the range. It is never read as a bad answer.
- Every result can be opened to show what went into it.
- It is an order made from the person's own answers. It says nothing about where they will be placed, or how good the training is.

## The seven areas, and what is asked in each

This table comes from the code, not from the plan. "New" means staging only. "No question" means that we ask nothing about it for that list.

| Area | Medicine: schools | Medicine: programmes | Dentistry: schemes | Dentistry: practices |
| --- | --- | --- | --- | --- |
| Geography | Distance from home; Linked applications; Nation | No question | Region; Distance from home | No question |
| Commute | No question | New: Journey to each placement | No question | Distance from home |
| Salary | Not published | Not published | Not published | Not published |
| Lifestyle | Not published | Not published | Not published | Not published |
| Specialty exposure | No question | New: F1 placements; F2 placements; Breadth; and a must-have, Specialties you must have | No question | Clinical interests |
| Training environment | Staying in one place | New: Staying put | New, but not asked today: Study day; How practices are given out | Equipment; Practice size |
| Career goals | F2 abroad | No question | New: Preferred length | No question |

- **Medicine groups have no questions.** They are listed and ranked by hand.
- **The two dental questions marked "not asked today"** need facts about 2027 schemes. No scheme has them yet. A question that nothing in the list could answer is not asked. They will appear when the list has the facts.
- **Dental distance** for schemes uses practice lists. We hold none, so the page does not ask for it.
- **Salary and lifestyle** are shown as "Not published", with the reason. They cannot move anything. The parts that would score pay and hours are written and tested, but no profession uses them.

### What an invited tester has instead

The new programme and scheme questions take the place of older ones. Someone without staging still sees the older ones, unchanged.

| New question | Takes over from |
| --- | --- |
| Journey to each placement | Distance from home |
| F1 placements, F2 placements | Specialties you want; Specialties you would rather not do |
| Staying put | Staying in one place |
| Breadth | Mix of areas |
| Preferred length | Length |

Older answers are read by the newer questions until the person answers those. All together they count for as much as before. An older answer set to Ignore stays ignored. The page says that it has done this. Nothing saved is changed.

## Must-haves and preferences

| | A must-have | A preference |
| --- | --- | --- |
| What it can do | Rule an option out | Move an option up or down |
| If the fact is met | "Met" | Moves it up |
| If the fact is not met | "Not met", and the option is ruled out | Moves it down |
| If the fact is not published | "Not published, so it does not rule this out" | Does not move it. The range gets wider |
| If its area is turned off | It still applies | It no longer counts |

An option that is ruled out is not removed. It is shown under "Ruled out by you", with the reason.

| List | Must-haves at staging |
| --- | --- |
| Medicine: schools | Must be in (a nation) |
| Medicine: programmes | No placement further than; F1 must not include; F2 must not include; Must include |
| Dentistry: schemes | Must be (12 or 24 months) |
| Dentistry: practices | Must be within (a distance) |

## How a gap is treated: an example to check by hand

These are real published facts about real foundation schools, and the numbers the program gives. The home is in the BS2 postcode area. The person and their answers are made up:

| Answer | Weight |
| --- | --- |
| Within 50 miles of home is comfortable | 5, "a lot" |
| Both years in the same place | 3, "quite a bit" |
| The option of F2 abroad | 2, "a little" |

The weights add up to 10, so distance decides 50 of the 100 points, one place 30, and F2 abroad 20.

**Each fact gets a mark from 0 to 1.** For distance it is 1 up to 50 miles, and falls in a straight line to 0 at 150 miles, three times as far. A town 60 miles away gets 0.9.

### Wessex: two of its ten towns have no position

The Isle of Wight and Jersey are listed, but we could not place them. The other eight:

| Town | Miles | Mark |
| --- | --- | --- |
| Salisbury | 43.7 | 1.000 |
| Dorchester | 51.8 | 0.982 |
| Poole | 57.6 | 0.924 |
| Bournemouth | 59.7 | 0.903 |
| Winchester | 61.9 | 0.881 |
| Southampton | 64.2 | 0.858 |
| Basingstoke | 66.4 | 0.836 |
| Portsmouth | 79.7 | 0.703 |

The average is 0.886. Eight of the ten towns are known, so 80% of the distance question is known.

| Question | Sum | Points |
| --- | --- | --- |
| Distance, the known part | 50 × 0.8 × 0.886 | 35.4 |
| Distance, the part that is not known | 50 × 0.2 | 0 to 10 |
| One place: "some programmes move, some do not", which is worth half | 30 × 0.5 | 15 |
| F2 abroad: not allowed | 20 × 0 | 0 |

- **Lowest it could be:** 35.4 + 15 = 50.4
- **Highest it could be:** 50.4 + 10 = 60.4
- **Where it is placed:** in the middle, 55.4

The page says "From 50 to 60 of 100", because figures are shown to the nearest 5. It also says that distance from home is what widens the range, by about 10 points.

### Trent: none of its towns have a position

Trent lists three counties and no towns, so its distance is not known at all.

- Lowest: 0 + 15 + 0 = 15
- Highest: 50 + 15 + 0 = 65
- Placed at the middle: 40

It is marked "Needs your decision", because the range is wider than 40 points.

### Where that leaves them

| School | What is known | Placed at |
| --- | --- | --- |
| Severn | Everything. Every town is within 50 miles, both years are in one place, and F2 abroad is allowed | 100 |
| Wessex | Most of it | 55.4 |
| Trent | Half of it | 40 |
| Yorkshire and Humber | Nearly all of it. Its towns are far away | 16.7 |

**Trent, half unknown, is above Yorkshire and Humber, which is well known and a poor fit for this person.** If the gap had counted as 0, Trent would have scored 15 and been below it.

### When too little is known

If less than half of what someone asked about is known, the option gets no place in the order. It is under its own heading, "Not enough known to place", which says that it is not below the others. One at a time says when it gets to these.

## What every result shows

Open "Why it is here" on a card, an item page, Saved or One at a time.

| Part | What it says |
| --- | --- |
| A summary | What is for and against, in the person's own terms |
| The range | The lowest and highest it could be, and what widens it |
| Must-haves | Met, not met, or not published |
| What you said matters | For each answer: the fact, how much of it is published, how much weight it has, which way it moved the option, and a link to the source |
| What is not known | Every gap, and the areas that nobody publishes |

Two marks can appear beside a row. They never change the order.

- **Too close to call:** its range overlaps with the one next to it.
- **Needs your decision:** its range is wider than 40 points.

The preferences page shows all seven areas and "What would change your top choice". It tries each answer one step more and one step less, and each area one setting up and down. If several options share the top place, it says so. With more than 1,000 options it waits for a button.

### The fixed statements

These four sentences are always in view beside a result. They are never folded away.

> This is an order made from your own answers and published facts. It is not a chance of being allocated. It is not a judgement of training quality. Missing information widens the range. It does not count against an option.

## What is never part of the match

| Never used | Examples |
| --- | --- |
| What other people did | First choices, ratios, past ranks, number of applicants |
| Who the person is | Age, sex, ethnicity, religion, disability, health, nationality, medical or dental school |
| Whether they are eligible | No verdict is given. Eligibility is a fact to read, with its source |
| Named people and opinions | Trainers, supervisors, ratings, reviews |
| Money changing hands | Sponsorship of a listing, promotion, payment |
| Facts that are only there to read | Last year's scheme packs, and rent |

The full list is `FORBIDDEN_INPUTS` in [recommend.js](../../pathways/app/core/recommend.js). These tests in [recommend.test.mjs](../../tests/pathways/recommend.test.mjs) and the browser test prove it:

| Test | How |
| --- | --- |
| "no question ever reads past demand, ranks, money received, or anything about the person" | It watches every field that every question reads |
| "the watch would catch a question that did" | It plants a question that breaks the rule |
| "take away past demand, ranks and rent, and every score, every reason and the order on the page are the same" | It removes those facts and compares everything |
| "last year's scheme packs and rent are there to read, and the match cannot see them" | It uses the real staging files, with and without them |
| "with every past figure and every rent turned round, both lists are in the same order" | The same, in a real browser |

To run the first four:

```bash
node --test tests/pathways/recommend.test.mjs
```

"Filled earliest in 2025" is still a way to sort dental schemes, as it was before. A person has to choose it. It sorts by last year's ranks and does not use the match.

## What is staging only

- The new questions in the first table, and the new must-haves that come with them.
- Turning a whole area up or down.
- "Why it is here", the two marks, the fixed statements and "What would change your top choice".
- The separate headings for options that cannot be placed or are ruled out.
- Guided set-up and One at a time.

An invited tester without staging has the same match as before the sprint. A must-have to include a specialty was corrected for everyone: a programme with no published placements is no longer ruled out by it.

## What was not built, and why

The research marks these as "do not build", in [features.json](../../research/medicine-dentistry-expansion/spec/features.json) and [13-feature-priorities.md](../../research/medicine-dentistry-expansion/13-feature-priorities.md).

| Not built | Reason |
| --- | --- |
| A figure for the chance of a place, or a personal simulator | Past years are not a forecast. In dentistry it would need a rank that is hidden until offers day. The teaching example uses invented people |
| A career questionnaire | It steers people without evidence. In the survey the research cites, 48.9% of 3,141 F2 doctors had changed their career plan |
| A list or profile of trainers | They are named people |
| Ratings or reviews of practices and trainers | With one supervisor and one trainee, both can be identified |
| Dental "specialty exposure" | Nobody publishes it, so it would be a guess from the type of practice |
| Dental "schools", and dental schemes or practice matching in medicine | Each profession has its own steps. Mixing them would mislead |
| A cost-of-living score, or "money left over" | [The research](../../research/medicine-dentistry-expansion/22-cost-of-living.md) advises against both. Rent is shown to read, with its month and area |
| A quality score for hospitals | Not planned |
| Journey times by road or train | We have straight-line miles only, and the page says so |
