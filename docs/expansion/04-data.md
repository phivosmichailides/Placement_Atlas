# 4. Data: imports and coverage

## Making a release

```bash
pip install pdfplumber openpyxl
```

```bash
python3 scripts/pathways/fetch.py
```

```bash
python3 scripts/pathways/build.py
```

1. **Fetch** saves each source as it was, with its address, date and SHA-256 fingerprint in `sources.lock.json`. It reports any source that has changed.
2. **Read** handles web pages, PDF, Excel and CSV.
3. **Check** (`validate.py`) refuses missing sources, duplicate codes, broken links, points outside the UK and ranks for very small groups.
4. **Compare** (`diff_release.py`) lists what was added, removed or changed since the last release.
5. **Review** puts anything uncertain in `pathways/data/review.json` for a person to look at. Nothing is guessed.

People can also load their own Oriel spreadsheet (Excel or CSV). It is read on their device and never uploaded. The page guesses the columns, lets them correct it, and lists duplicates, conflicts, missing codes and unknown specialties. No real Oriel medicine export was available, so this has only been tested with made-up files.

## Coverage

| Data | Coverage | Status |
| --- | --- | --- |
| Foundation schools | 18 of 18 | Confirmed for 2027 |
| First choices against places, 2024 to 2026 | 18 of 18 | Confirmed. 2026 shows the main allocation, without the reserve list, so it can be set beside earlier years |
| Towns each school lists | 263 listed, 225 mapped | 38 are areas, could mean two places, or are not in the gazetteer, so they are listed but not mapped |
| Medicine dates | 14 | Confirmed for 2027 |
| Foundation programmes | Severn only: 409 programmes, 2,460 placements | **Held.** Not published |
| Dental schemes | 86 since 2023, 70 of them in 2025 | The 2027 list is due by April 2027 |
| Dental places | 907 in 2023, 915 in 2024, 927 in 2025 | Confirmed |
| Dental and Scottish dates | 16 | 5 confirmed; 11 may change |
| Dental practices | South West only: 55 | **Held.** Past year's list |
| Scottish trainers | None. Only applicants can see the list | People add their own |

For Severn, the list names the hospital for 500 placements. Another 1,337 name only the trust, so its main hospital is shown and marked "trust main site". The remaining 623 are shown as "hospital not stated".

**Not available anywhere we could check:** on-call patterns, pay banding, supervisors, accommodation, study days and how practices divide NHS and private work. The pages say so.

## Held releases

The Severn and South West lists are on a public NHS England website, but its reuse terms could not be confirmed. They are kept out of the repository and load only on the computer that built them. The published preview uses made-up samples in their place, marked "Sample, not real" on every card.

UK Foundation Programme Office pages state no open licence. Only facts such as dates, names and counts are used, with a link to each page. Dental Hub material is under the Open Government Licence v3.0.

## Where sources disagree

- **Dental upgrade deadline, 3 June 2027:** one official page says 2pm and another says 4pm. We show 2pm and mark it as subject to change.
- **Severn group sizes:** one page gives 204 and 188, another 199 and 168. We hold what the programme list itself contains.

## Not read

These sites refused automated reading, and this was not worked around: `london.hee.nhs.uk`, `heeoe.hee.nhs.uk`, `www.england.nhs.uk`, `nimdta.gov.uk` and `heiw.nhs.wales`. Two sets of Welsh dates are missing for this reason: practice allocation, and the separate Welsh rural offer (WERO) and academic posts. The second research exercise read WERO and academic applications as open from 2 to 26 February 2027, from pictures on the Welsh site. **Someone should check this by eye in January.** The dentistry overview tells people to check with Wales.

The fetcher also follows each site's `robots.txt`, including rules aimed at AI agents. All 45 sources allow it.

## Independent check

A second research exercise collected the same public figures separately. All 54 medicine school-and-year figures and all 206 dental scheme-and-year figures matched, apart from the rounding of half ranks.
