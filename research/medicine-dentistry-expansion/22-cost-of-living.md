# 22. Cost of living: what can be compared honestly

Written 25 December 2026. Proposals here are recommendations; anything marked (inference) is a judgement drawn from the sources. The earlier research looked at living costs only as part of relocation planning. This document assesses them on their own.

## The answer

1. **Show rent, and only rent, as a dated fact for each area.** It is the one cost that is open, recent, local and large enough to matter. A table of it for 214 foundation school towns is ready.
2. **Do not build a cost-of-living score or a "money left over" figure.** No recent official measure of local prices exists, take-home pay for a programme is not published, and the four nations differ in tax, contract and housing help.
3. **Rent varies more inside a foundation school than between schools.** In 11 of the 14 schools with enough figures, the dearest listed town costs at least £300 a month more than the cheapest for a one-bedroom home. One figure for each school would mislead.
4. **Keep it outside the match score.** Let the applicant set their own rent limit and see which towns are above it. Never hide a programme because of it.
5. **For dentistry, only a region-wide figure is possible before a practice is known,** and that is too broad to choose a scheme by. Offer the council figure after allocation, when the trainee enters their practice's area.

## What is open, and what is not

The full register is [cost_of_living_datasets.csv](data/cost_of_living_datasets.csv), 33 rows, each with its licence, latest period and the main way it could mislead.

| Cost | Open data? | Local enough? | Verdict |
| --- | --- | --- | --- |
| Private rent | Yes. [ONS Price Index of Private Rents](https://www.ons.gov.uk/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics), monthly, Open Government Licence | Council areas in England and Wales. 18 large areas in Scotland and 8 in Northern Ireland | **Use, with its date and its caveat** |
| Council tax | Yes for [England](https://www.gov.uk/government/statistics/council-tax-levels-set-by-local-authorities-in-england-2026-to-2027), [Wales](https://www.gov.wales/council-tax-levels-april-2026-march-2027) and [Scotland](https://www.gov.scot/publications/council-tax-datasets/), by council, for 2026-27 | Yes | **Later, with care.** Bands rest on property values from different years, and a tenant does not know the band until they have an address |
| Domestic rates, Northern Ireland | Yes: [rate in the pound by council](https://www.finance-ni.gov.uk/articles/rate-poundages) | Yes | **Do not compare.** A rate is not a bill, and the system differs from council tax |
| Prices of goods and services by region | Only for [2016](https://www.ons.gov.uk/releases/relativeregionalconsumerpricelevelsrrcpls), released in 2018, with the next release "to be confirmed" | Regions only | **Too old to use** |
| Income tax | Yes: [rest of the UK](https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027) and [Scotland](https://www.gov.scot/publications/scottish-income-tax-rates-and-bands/pages/2026-to-2027/) for 2026-27 | By nation | **State as a note.** See "Tax and loans" below |
| Student loan repayments | Yes: [thresholds by plan](https://www.gov.uk/repaying-your-student-loan/what-you-pay) | Does not depend on where you train | **Leave out of any area comparison** |
| London weighting for doctors | Yes: [£2,162 a year](https://assets.publishing.service.gov.uk/media/69c40af8471d520038d0f62f/DDRB_54th_Report_2026_Web_Accessible.pdf), unchanged since 2005 | London only | **State as a note** |
| Hospital accommodation | No national list was found in any nation | | **Say "ask the employer"** |
| Commuting cost | No usable open source. Rail fares data states no licence, and bus fares data is open but impractical | | **Do not build** |
| Energy and food by area | Nothing official below national level was confirmed | | **Do not build** |

Pay is covered in [regional differences](04-regional-differences.md#pay-basis-contract-relocation-and-housing), with the warning that the nations' figures are not like-for-like.

## What the rent figures show

The rent table joins each town that a foundation school lists to the latest average private rent for that town's area. Three files hold it:

| File | Rows | What it holds |
| --- | --- | --- |
| [rent_by_school_town.csv](data/rent_by_school_town.csv) | 263 | Each town a school lists, the area it was matched to, how it was matched, and the average rent for all homes, one bedroom and two bedrooms |
| [rent_by_school_summary.csv](data/rent_by_school_summary.csv) | 18 | For each school, the cheapest and dearest listed town for a one-bedroom home |
| [rent_by_dental_region.csv](data/rent_by_dental_region.csv) | 12 | Each dental region in the preview, matched to an ONS region or country where the names agree |

Of the 263 towns, 214 have a figure. In 38 cases the preview has no position for the town, and 11 could not be matched to an area.

**Average monthly rent for a one-bedroom home, November 2026, in the towns each school lists:**

| Foundation school | Towns with a figure | Cheapest listed town | Dearest listed town | Gap |
| --- | --- | --- | --- | --- |
| East of England | 19 of 22 | £593 (Great Yarmouth) | £1,274 (Watford) | £681 |
| Kent, Surrey and Sussex | 18 of 19 | £711 (St Leonards-on-Sea) | £1,238 (Erith) | £527 |
| Leicestershire, Northamptonshire and Rutland | 4 of 4 | £686 (Kettering) | £757 (Northampton) | £71 |
| London | 36 of 45 | £770 (Harwich) | £2,687 (Chelsea) | £1,917 |
| North West of England | 26 of 30 | £469 (Burnley) | £1,015 (Manchester) | £546 |
| Northern | 13 of 17 | £411 (Hartlepool) | £823 (Newcastle) | £412 |
| Thames Valley (Oxford) | 10 of 11 | £984 (Milton Keynes) | £1,351 (Oxford) | £367 |
| Peninsula | 5 of 5 | £592 (Barnstaple) | £911 (Exeter) | £319 |
| Scotland | 26 of 31 | £422 (Dumfries) | £1,038 (Lothian area, which includes Edinburgh) | £616 |
| Severn | 8 of 8 | £697 (Taunton) | £1,244 (Bristol) | £547 |
| Wales | 18 of 18 | £506 (Port Talbot) | £908 (Cardiff) | £402 |
| Wessex | 8 of 10 | £736 (Dorchester) | £1,033 (Winchester) | £297 |
| West Midlands Central | 4 of 4 | £682 (West Bromwich) | £865 (Solihull) | £183 |
| Yorkshire and Humber | 18 of 19 | £459 (Grimsby) | £886 (York) | £427 |

Source: Office for National Statistics, Price Index of Private Rents, published 16 December 2026, under the Open Government Licence v3.0. The matching is ours.

Four schools are not in the table. Northern Ireland has a figure only for Belfast: £844 in September 2026. Trent, West Midlands North and West Midlands South have no town positions in the preview, because their pages could not be read.

What this means:

- **The school stage is not where rent is decided.** A London applicant could be placed where a one-bedroom home averages £770 or £2,687. The group and programme stages settle it.
- **The cheapest town in one school is often cheaper than the dearest town in a "cheaper" school.** Great Yarmouth, in the East of England, is below Cardiff, York and Newcastle.
- **One existing tool already shows rent for each school.** The [competitor table](data/competitors_medicine.csv) records this from its public page. A range by town is the more honest form (inference).

## Tax and loans

These are our own sums from the official 2026-27 rates, with no pension contribution and the standard personal allowance. They are illustrations, and they are not advice.

- **Income tax differs little at foundation year 1 pay.** On £41,226, the Scottish bands take about £77 a year more than the bands used in the rest of the UK. Wales uses the same rates as England for 2026-27.
- **The difference grows with pay.** Scotland's 42% band starts at £43,662. On £47,610, the Scottish bands take about £970 a year more.
- **Loan repayments follow where you studied, not where you train.** On £41,226, a year's repayment is about £1,066 on Plan 2, £669 on Plan 4, £1,289 on Plan 1 and £1,460 on Plan 5. Which plan applies [depends on the funding body and start date](https://www.gov.uk/repaying-your-student-loan/which-repayment-plan-you-are-on).
- **London weighting does not cover London rent.** The supplement is £2,162 a year. The average one-bedroom rent in London is £1,774 a month against £1,207 for England, a gap of about £6,800 a year.

The pay figures used are the starting basic rates in [regional differences](04-regional-differences.md#pay-basis-contract-relocation-and-housing). Extra hours and out-of-hours pay are added on top and are not published for each programme, so a true take-home figure for a programme cannot be worked out.

## Housing rules worth one line each

| Nation | Rule | Source |
| --- | --- | --- |
| England | A deposit is capped at five weeks' rent where the annual rent is under £50,000. Since 1 May 2026 a landlord may ask for at most one month's rent in advance, and none before the tenancy is signed | [Deposits](https://www.gov.uk/guidance/renting-out-your-property-guidance-for-landlords-and-letting-agents/rent-payments-and-deposits), [Renters' Rights Act](https://www.gov.uk/guidance/renters-rights-act-overview-for-tenants) |
| Northern Ireland | A deposit is capped at one month's rent | [Department for Communities](https://www.communities-ni.gov.uk/articles/section-4-6-private-tenancies-act-northern-ireland-2022) |
| Wales | A holding deposit is capped at one week's rent. Whether a limit on the main deposit has been set was not confirmed | [The 2019 Act](https://www.legislation.gov.uk/anaw/2019/2/schedule/1) |
| Scotland | A cap of two months' rent was seen in search results only. Confirm on the [official page](https://www.mygov.scot/tenancy-deposits-tenants) | Not opened |
| Wales, doctors | Hospital accommodation is free for foundation year 1 for 12 months, and taxed as a benefit. The 2026 guide names two sites with none | [Regional differences](04-regional-differences.md#pay-basis-contract-relocation-and-housing) |

The UK Foundation Programme Office tells applicants with a placeholder post [not to arrange housing yet](https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/application-process/programme-match/). Any rent screen should repeat that.

## What to build

| | Medicine | Dentistry |
| --- | --- | --- |
| First | On each school page: the range of one-bedroom rent across its listed towns, with the month and source. Size: small, because the table exists | A note in the scheme guide that rent differs within a region, with a link to the ONS figures |
| Next | On each programme from the applicant's own file: the rent for the area of each placement town, where the town can be matched. An optional "my monthly rent limit" that marks towns above it | After allocation: the trainee enters the area of their practice and sees its figure |
| Later | Council tax for the area, once the applicant has an address in mind | Rural allowance and grant conditions beside the rent figure |
| Do not build | One cost-of-living score. Money left after rent. A ranking of nations or schools by cost. Hiding or down-weighting a programme by rent without the applicant choosing to | A rent figure for a scheme, because a scheme covers many towns |

Rules for the wording:

1. Always show the month, the area the figure covers, and "average for existing and new tenancies in the whole area, not the asking rent for a new home".
2. Show one-bedroom and two-bedroom figures. Many trainees share (inference), and the two-bedroom figure halves into a sharer's cost.
3. Say "not known" where a town is not matched. In Scotland, say the figure covers a wide area.
4. Rent stays outside the match score unless the applicant turns it on, as pay does in the [matching models](12-personalisation-models.md).
5. Refresh monthly. The next release is due on 20 January 2027. The steps are in [build_rent_tables.py](spec/build_rent_tables.py).

## Whether applicants want this

Nothing in the [student needs research](10-student-needs.md) shows that applicants choose by living costs. The surveys found location, and being near family and friends, to be the main factors. Add two questions to the January interviews:

1. "When you compared places, did you look up what it costs to live there? Where?"
2. "Would a rent figure for each placement town have changed your order?"

If fewer than two of eight medical interviewees say yes to the second, keep the school-page range and build nothing further (judgement).

## How the table was made

1. The towns are the ones each foundation school lists, with the positions already in `pathways/data/medicine.json`.
2. For England and Wales, the council area at each town's position was looked up, and the rent row for that council was taken. 187 towns.
3. For Scotland, the council was matched to a broad rental market area only where the area's name contains the council. 26 towns. Moray is named in no area, so Elgin has no figure. These matches are marked "approximate", because rental areas do not follow council boundaries exactly.
4. For Northern Ireland, only Belfast was matched, by name. The other ten towns need a lookup from town to rental area that was not found. Northern Ireland positions were not sent to the postcode service, because its Northern Ireland data may not be republished without a further licence.
5. Checks: the table was built twice, by two separate scripts, with identical results. Twelve towns were then looked up in the workbook directly, and all twelve agreed.

## Limits

- A council average covers a large area. Rent near a teaching hospital can be well above it.
- The figures mix existing and new tenancies, so a new tenant should expect to pay a different amount. The ONS labels the series "official statistics in development".
- The town lists come from school pages and are incomplete. A school may place trainees in towns it does not list.
- The Scottish average council tax, the Scottish deposit cap and the outer London supplements were seen in search results only. Two pay circulars and one data licence page refused automated reading. The register marks each.
- One figure in the first draft of the register was wrong and was corrected against the circular itself: Scottish foundation year 1 basic pay is £39,649, as the earlier research said.
- Nobody has been asked whether they would use any of this.
