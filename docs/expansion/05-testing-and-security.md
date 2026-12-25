# 5. Test results and security

All run on 25 December 2026, after the platform sprint. The counts at each earlier point are in [12-sprint-log.md](12-sprint-log.md).

| Test | Result |
| --- | --- |
| Rules, data and isolation: `node --test tests/pathways/*.test.mjs` | 200 of 200 pass |
| Import pipeline and data quality: `python3 -m unittest discover -s tests/pathways` | 152 of 152 pass |
| Release files: `python3 scripts/pathways/validate.py` | 4 published, 5 staging and the staging index pass |
| Quality reports: `python3 scripts/pathways/ingest/quality.py --check` | No errors. 2 warnings, explained in [08-imports-and-quality.md](08-imports-and-quality.md) |
| Staging files match the research tables: `python3 scripts/pathways/ingest/research_csv.py --check` | Pass |
| Version: `python3 scripts/pathways/stamp.py --check` | Up to date |
| Database: `bash supabase/expansion/test.sh` | 395 checks pass |
| Browser: `node tests/pathways/browser-smoke.cjs` | 454 checks pass |
| Accessibility (axe, WCAG 2.2 AA rules), part of the browser test | 16 screens without staging, 41 with it, and 23 with real unpublished files and every part open: no violations |
| Scoring and explaining 10,000 programmes | 0.23 seconds in Node on the build machine. The limit in the test is 1.5 |

The accessibility part needs axe, and runs only when it is given:

```bash
AXE=/path/to/axe.min.js node tests/pathways/browser-smoke.cjs
```

**Rehearsing GitHub's run.** GitHub installs the Playwright version named in `.github/workflows/pathways.yml`, now 1.56.1 with Chromium 141. A developer's computer may have a newer one, and a check can pass there and fail on GitHub. GitHub's computers are also slower. To rehearse both, install that version in a folder outside the repository, and make every data file answer late:

```bash
NODE_PATH=/that/folder/node_modules SLOW=250 node tests/pathways/browser-smoke.cjs
```

`SLOW` is in milliseconds. It brings back the fault that turned GitHub's check red on 25 December, every time: a page that was left while its data was loading reported that the data did not load. The newer browser has the same fault, but the test never hears of it, because the message is lost as the page goes. The page now checks whether it is being left, and asks again, before it believes a failure. The [sprint log](12-sprint-log.md#checkpoint-5-the-red-check) has the details.

**What an invited tester sees has not changed.** The tabs, headings and controls of 35 pages were written down before the sprint, and a test compares them each time. A second test takes away everything marked as staging and checks that nothing else is new. Faults in the older pages were fixed for everyone.

**Pharmacy, before and after the platform sprint**

| Test | Before, 25 December | After, 25 December |
| --- | --- | --- |
| Unit tests | 123 of 125 pass | 123 of 125 pass |
| Asset versions | 129 files match | 129 files match |
| Catalogue snapshot | Matches all 4,064 programmes | Matches all 4,064 programmes |
| Browser tests that need a local server | 6 of 8 pass | 6 of 8 pass |

The same four tests fail before and after:

- Two unit tests in `visa-map-regression.test.cjs`.
- `browser-smoke.cjs`, on the Undo button.
- `reliable-map-smoke.cjs`, which shows 36 of 4,064 map points here. The [sprint log](12-sprint-log.md) puts this down to having no network in this environment.

None is run by the existing automated checks. This sprint changed no pharmacy file. `multilingual-mobile-browser-smoke.cjs` and `shortlist-badge-smoke.cjs` have timed out now and then in the past. Both passed today.

The change to the pharmacy offline worker, made before this sprint, was also tried as an update over the live version of that time: saved data was kept, the old copy was cleared, and pharmacy still opened offline.

**Found and fixed before the invite link opened:** 18 of the towns that foundation schools list had been matched to a same-named place elsewhere, or could mean two places. For example, Newcastle was placed in Fife. That made distances and maps wrong. A town is now placed only if one place fits in the regions the school covers, and the rest are listed without a position. The positions of the worst cases are now a test. A second check then found that a made-up programme opened after a reload could be added to the real ranking, and that the keyboard could change the wrong visit. Both are fixed and tested. A third found that a visit date typed on a keyboard could be saved wrongly, and that Undo could delete a note. Both are fixed and tested too. A fourth found that choosing a dental scheme stopped the Overview page opening, and that notes could be lost if the page closed while someone was typing. Notes are now saved as they are typed, and every dentistry page is opened in a test with a scheme chosen.

**Not tested:** real phones, Safari and Firefox (only leaving a page while it loads was tried in Firefox and in a Linux build of Safari's engine), real screen readers, a real Oriel medicine file, and either SQL file on Supabase itself. Automated accessibility checks find only some problems.

## Security

| Risk | What is done | What is left |
| --- | --- | --- |
| A loaded file contains code | All text is escaped, the page allows only its own scripts, and a test loads a hostile file. | None known |
| A spreadsheet export runs a formula | Cells that start like a formula are made plain text. | None known |
| A huge or broken file | Size, row and expansion limits. Bad files are refused with an explanation. | None known |
| An Oriel list leaks | It stays in the browser on that device. The database refuses it as well. | On a shared computer, other users of the same browser profile can see it. |
| Home address | Only the first half of the postcode and a point to about 100 m are kept. The full postcode goes to postcodes.io once, to be looked up. | None. Section 10 of the privacy page names postcodes.io. |
| Someone reads another person's choices | Row level security, tested as three kinds of visitor. The full review is in [10-production-review.md](10-production-review.md). | Repeat on the live project after the migration. |
| A shared link gives something away | A link holds only the page, public ids and the filters. Ids from a loaded file, trainers and full postcodes are refused, with tests. | A shared search carries the words the person typed. The page says so. |
| Staging data is wrong | It is marked everywhere, kept out of the match and offline copies, and left out if it is damaged. | Staging is a switch and not a lock. Anyone can turn it on, and the files are public. |
| Unfinished pages go live | On the live address both professions open only with an invite link, and say that they are a test version. | The link is not a password: it can be passed on, and anyone who reads the code can find it. Nothing private is in these pages, and files in the repository are public. |
| Pharmacy data is affected | Separate storage, offline worker and tables. Tested. | Sign-in is not connected yet. |
| Outside code | Only the copy of Leaflet that is already in the repository. | None |

No Oriel password is asked for, and nothing is sent to Oriel.
