# 5. Test results and security

Run on 24 and 25 December 2026.

| Test | Result |
| --- | --- |
| Rules, data and isolation: `node --test tests/pathways/*.test.mjs` | 53 of 53 pass |
| Import pipeline: `python3 -m unittest discover -s tests/pathways` | 13 of 13 pass |
| Release files: `python3 scripts/pathways/validate.py` | 4 of 4 pass, and the 2 held releases |
| Database: `bash supabase/expansion/test.sh` | 32 checks pass, or 34 with the held releases |
| Browser: `node tests/pathways/browser-smoke.cjs` | 135 checks pass |
| Accessibility (axe, WCAG 2.2 AA rules) | 16 screens, light and dark, phone and desktop: no violations |
| Scoring 10,000 programmes | Under 1.5 seconds (limit in the test) |

**Pharmacy, with this work in place**

| Test | Result |
| --- | --- |
| Unit tests | 123 of 125 pass |
| Browser tests | 7 of 8 pass |
| Asset versions and catalogue snapshot | Pass |

The three failures are not new. Two are in `visa-map-regression.test.cjs` and one is `browser-smoke.cjs`, and all three fail in the same way on the code before this work. None is run by the existing automated checks. `multilingual-mobile-browser-smoke.cjs` timed out once when four browser tests ran together, and passed when run again. `shortlist-badge-smoke.cjs` also times out now and then, with and without this work.

The change to the pharmacy offline worker was also tried as an update over the current live version: saved data was kept, the old copy was cleared, and pharmacy still opened offline.

**Found and fixed before the invite link opened:** 18 of the towns that foundation schools list had been matched to a same-named place elsewhere, or could mean two places. For example, Newcastle was placed in Fife. That made distances and maps wrong. A town is now placed only if one place fits in the regions the school covers, and the rest are listed without a position. The positions of the worst cases are now a test. A second check then found that a made-up programme opened after a reload could be added to the real ranking, and that the keyboard could change the wrong visit. Both are fixed and tested. A third found that a visit date typed on a keyboard could be saved wrongly, and that Undo could delete a note. Both are fixed and tested too. A fourth found that choosing a dental scheme stopped the Overview page opening, and that notes could be lost if the page closed while someone was typing. Notes are now saved as they are typed, and every dentistry page is opened in a test with a scheme chosen.

**Not tested:** real phones, Safari, Firefox, screen readers with real users, a real Oriel medicine file, and the live Supabase project. Automated accessibility checks find only some problems.

## Security

| Risk | What is done | What is left |
| --- | --- | --- |
| A loaded file contains code | All text is escaped, the page allows only its own scripts, and a test loads a hostile file. | None known |
| A spreadsheet export runs a formula | Cells that start like a formula are made plain text. | None known |
| A huge or broken file | Size, row and expansion limits. Bad files are refused with an explanation. | None known |
| An Oriel list leaks | It stays in the browser on that device. The database refuses it as well. | On a shared computer, other users of the same browser profile can see it. |
| Home address | Only the first half of the postcode and a point to about 100 m are kept. The full postcode goes to postcodes.io once, to be looked up. | None. Section 10 of the privacy page names postcodes.io. |
| Someone reads another person's choices | Row level security, tested as three kinds of visitor. | Repeat on the live project after the migration. |
| Unfinished pages go live | On the live address both professions open only with an invite link, and say that they are a test version. | The link is not a password: it can be passed on, and anyone who reads the code can find it. Nothing private is in these pages, and files in the repository are public. |
| Pharmacy data is affected | Separate storage, offline worker and tables. Tested. | Sign-in is not connected yet. |
| Outside code | Only the copy of Leaflet that is already in the repository. | None |

No Oriel password is asked for, and nothing is sent to Oriel.
