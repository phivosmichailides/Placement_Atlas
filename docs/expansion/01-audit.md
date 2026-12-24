# 1. What is there today

Audited at commit `dccd509`, 24 December 2026.

| Area | How it works | What it means for the expansion |
| --- | --- | --- |
| Front end | Plain JavaScript in the global scope, 52 style sheets, no build step. | Load order matters. Adding professions to these files would put pharmacy at risk. |
| Catalogue | 4,064 pharmacy programmes in one flat snapshot. One row has one employer and a few settings. | A foundation doctor has six placements, often at several hospitals. The shape does not fit. |
| Accounts | Supabase Auth, with one JSON document per person. Row level security limits it to its owner. | Sync restores only an agreed list of keys and drops the rest, so new keys cannot be added to it. |
| Database | One migration in the repository. | The member profile tables and the photo bucket the app uses have no SQL in the repository, so their access rules could not be reviewed. |
| Maps | Leaflet and MapLibre, with OpenStreetMap as a fallback. | Leaflet is reused as it is. |
| Search, filters, ranking, swipe | Built around settings, sectors and pharmacy regions. | The ideas carry over. The code does not. |
| Oriel import | Reads the pharmacy CSV by its exact columns. | Medicine files will differ by school, so columns have to be matched by the person. |
| Offline | One service worker for the whole site. When offline it shows the pharmacy home page for any address. | `/pathways/` needs its own worker, and the pharmacy worker has to leave those pages alone. |
| Languages | 25-language picker with a large pharmacy dictionary. | The preview is in English only. |
| Analytics | Sentry, and LinkedIn after consent. | The preview uses neither. |
| Deployment | GitHub Pages from `main`. | Merging is deploying, so new pages must be closed by default. |
| Tests | Node tests, browser tests and an asset-version check. | All kept. See [test results](05-testing-and-security.md) for the ones that already failed. |

## Assumptions that only hold for pharmacy

- One programme is one job in one place.
- There is one national list, ranked once.
- Every option is available to rank from the start.
- Sector (community, hospital, GP) is the main way to tell options apart.
- Sponsorship and pre-registration terms apply to everyone.

Medicine breaks the first three: school, then group, then programme, each opening after the last. Dentistry breaks the third: the practice is decided after the scheme, by a different body.
