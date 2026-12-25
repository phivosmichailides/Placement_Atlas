# 6. Launch

## Roadmap

| When | What | Needs |
| --- | --- | --- |
| January 2027 | Owner reviews the preview. Ask for reuse permission. Usability test with a few final-year students. | Decisions 1 and 2 |
| Before 10 February | Medicine beta: schools, dates, comparison and ranking. School choices close at noon on 10 February. | Decisions 1 and 3 |
| By 25 February | Oriel file import checked with a real export. Allocation is out on 25 February and group ranking opens at noon. | A volunteer's file, with personal details removed |
| 18 to 31 March | Programme ranking, the busiest time for medicine. No changes except fixes. | |
| By 7 April | 2027 dental schemes loaded. Scheme ranking opens. | The official list, due by April |
| May | Scottish visits open on 21 and 24 May. Dental offers start on 18 May. | |
| June | Practice lists, region by region as they are released. | Permission from each region |
| Any time | Decide which staging features and datasets open to invited testers. | The privacy page first. See blocker 7 |
| Later | Accounts and sync, other languages. | Decision 4 |

Each step is separate from pharmacy, so none delays it.

## Running costs

| Item | Now | If use grows |
| --- | --- | --- |
| Preview pages | £0. Everything runs in the browser. | Under 1 MB for each new visitor, before map tiles |
| Hosting, GitHub Pages | £0 | Soft limit of 100 GB a month. GitHub does not allow Pages to be used as hosting for an online business, so a paid product would need another host. |
| Supabase | Not used by the preview | Free covers 500 MB and 50,000 monthly users, but has no automatic backups and pauses after a week without use. Pro starts at $25 a month with daily backups. Check which plan the live project is on. |
| Map tiles, OpenStreetMap | £0 | No guarantee of service, and heavy use can be blocked. Move to the pharmacy map provider before a wide launch. |
| Postcode lookup, postcodes.io | £0 | Free public service with no guarantee |

Prices checked on 24 December 2026 at [Supabase](https://supabase.com/pricing), [GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) and [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/).

## Testing by invite link

Both professions are in beta. Everyone else sees "not open yet".

- **The link:** `https://placementatlas.co.uk/pathways/?beta=on`. It is remembered in that browser. `?beta=off` closes the pages again there.
- **On an iPhone:** open it in Safari. Safari [clears saved choices](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/), and the invite, after seven days of use without a visit to the site. A copy on the Home Screen keeps its own choices and its own invite, so testers should use one or the other. To use the Home Screen, open the invite link in Safari and add that page before moving to another one.
- **To close testing:** set the profession back to `off` in `pathways/app/core/flags.js` and run `scripts/pathways/stamp.py`. People can still download or delete what they saved.

Testers should know that:

1. Medicine has schools, dates and rules, but no groups or programmes. Those come from Oriel in February and March.
2. Dentistry shows schemes from 2025. The 2027 list is due by April.
3. They should check everything at the official source, and not use the pages for a real decision yet.
4. Reports should not include Oriel screenshots or other people's names.

## Release blockers

**Before medicine opens to everyone**

1. The owner reviews the pages.
2. Someone who knows UK data protection reads the privacy page. It names the new storage and the postcode lookup.
3. A few students try it on their own phones, including iPhones.

**Before programme ranking on 18 March**

4. The Oriel import is checked with a real medicine export.

**Before programme or practice lists are published**

5. Written confirmation that the lists may be reused.

**Before accounts**

6. The [migration plan](10-production-review.md#i-the-migration-plan) is followed: a backup that has been restored, then a test project, then the live one. Section 10 of the privacy page is updated before sign-in opens, as it promises.

**Before staging features open to testers**

7. Section 10 of the privacy page names what they save: things saved for later, saved searches, decisions, ticked dates and how much each area counts. Today it does not.

**Before dentistry opens to everyone**

8. The official 2027 scheme list is loaded and the June deadline conflict is settled with the national team.

## Decisions for the owner

1. **Merge this work.** Done. Both professions are open by invite link only.
2. **Ask for reuse permission** from the UK Foundation Programme Office and NHS England's South West team.
3. **Who to invite** to test, and when to open medicine to everyone.
4. **Apply the database changes** to Supabase, two files. Needed only for accounts.
5. **Pay for anything.** Nothing here costs money yet. The likely first cost is Supabase Pro, if the project is not on it already.
