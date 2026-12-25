#!/usr/bin/env python3
"""Make staging releases from the research session's tables:  python3 scripts/pathways/ingest/research_csv.py [--check] [--date=YYYY-MM-DD]

The tables are in research/medicine-dentistry-expansion/data/ and are only read. One release is made for each family of
sources, so that one can be withdrawn without touching the rest. Nothing here goes online and nothing is guessed: a row
that does not fit exactly one record is put on the review list, with the reason, and left out.

Writes pathways/staging/*.json, the review and lineage files beside the reports, and the research entries of sources.json.
--check  writes nothing. Exit code 1 if any of those files is not what this code makes from the tables.
--date   the day the research session read the official pages again. The table of that day must exist.
"""
import collections, json, re, sys
from pathlib import Path
if __name__ == "__main__": sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import DATA, HERE, ROOT, SOURCES, STAGING, Review, slug
from dentistry import NAMES, normalise, title
from ingest import provenance
from ingest.crosscheck import CHECKED, CYCLE, RECHECK, register, table

OGL = "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
HUB, UKFPO, HEIW, NIMDTA, ONS = "NHS England, Dental Hub", "UK Foundation Programme Office", "Health Education and Improvement Wales", "NIMDTA", "Office for National Statistics"
UK = ["England", "Scotland", "Wales", "Northern Ireland"]
# What the research decided about each owner's material, in the words of its tables. "Ask" means single facts in our own words, with a link, until
# the owner answers (16-licensing.md). Anything not listed here, or an owner with no row, has no verdict, and nothing is built from it.
VERDICTS = {"republish with attribution": "publish", "use": "publish", "ask permission": "facts-and-links", "link + facts only": "facts-and-links"}
VERDICT_ROWS = {HEIW: ("licensing_matrix.csv", "organisation", HEIW), NIMDTA: ("licensing_matrix.csv", "organisation", "NIMDTA"), ONS: ("enrichment_datasets.csv", "dataset", "ONS Price Index of Private Rents")}
LICENCES = {HUB: "ogl-3.0", UKFPO: "none-stated", HEIW: "no-republishing", NIMDTA: "all-rights-reserved", ONS: "ogl-3.0"}


def reuse_of(owner):
    """The recorded verdict for an owner: the one sources.json already gives the same publisher, or the research's. None means nobody has decided."""
    known = {s["reuse"] for s in SOURCES.values() if s["publisher"] == owner and s.get("from") != "research"}
    if len(known) == 1: return known.pop()
    if owner not in VERDICT_ROWS: return None
    name, column, value = VERDICT_ROWS[owner]
    return VERDICTS.get(next((r["verdict"] for r in table(name) if r[column] == value), None))


class Sources:
    """The sources of one release. `entries` is what sources.json must hold for them. A page in the research register keeps its own date and
    fingerprint. One that is not there was read and not saved, so it carries the day it was read and a note, and no fingerprint. Nothing the
    research wrote says that such a page refuses tools, so it is also marked for fetch.py to save a copy of."""

    def __init__(self, checked):
        self.checked, self.entries, self.released = checked, {}, {}
        self.register = {url: rows[0] for url, rows in register().items()}

    def add(self, id_, owner, name, url, cycle, format_, note=None, publisher=None, licence=None, attribution=None, reuse=None):
        reuse, seen = reuse or reuse_of(owner), self.register.get(url)
        if not reuse: return None
        if not seen and not note: raise SystemExit(f"{id_}: {url} is not in the research register, so say how it was read")
        meta = {"title": name, "url": url, "cycle": cycle, "format": format_, "publisher": publisher or owner, "licence": licence or LICENCES[owner], "reuse": reuse, "from": "research"}
        if meta["licence"] == "ogl-3.0": meta["licenceUrl"] = OGL
        if attribution: meta["attribution"] = attribution
        if not seen: meta |= {"verifiedOn": self.checked, "verifiedBy": "research re-check", "accessNote": note, "notYetSaved": True}
        self.entries[id_] = meta
        self.released[id_] = {**{k: meta[k] for k in ("title", "publisher", "url", "cycle", "licence")}, "retrieved": seen["retrieved"] if seen else None, "sha256": seen["sha256"] if seen else None, **provenance.extras(meta, {})}
        return id_


def made(name, head, sources, tables, review, line, today):
    """One finished release with what belongs beside it. Only sources that a record points to are listed."""
    data = {"schemaVersion": 1, "release": {**head, "country": "GB", "entryYear": int(head["cycle"])}, "sources": dict(sorted(sources.released.items())), **tables}
    return {"file": name, "data": data, "review": review.items, "lineage": line, "sources": sources.entries}


# Dates -------------------------------------------------------------------------------------------------------------
NO_COPY = "No copy was kept, so there is no fingerprint to compare a later copy with."
STEP_URL = "https://foundationprogramme.nhs.uk/resources/supporting-transition-and-entering-practice-step/timeline-and-deadlines/"
PICTURE = "https://emedia1.nhs.wales/HEIW2/cache/file/{}.png"
WERO, ACADEMIC = PICTURE.format("15F026F7-2E51-42B2-8280F7C8C1EAC639"), PICTURE.format("15E6218D-DCEA-4431-A1E56BF3D9EF3924")
WELSH_PAGES = "https://heiw.nhs.wales/education-training/a-z/dental/training-programmes/dental-foundation-training/"
# (page, event as the research names it) -> id, title, stage, whether the page itself says what the dates are for, and a note.
SEPARATE = "A separate Welsh offer, not part of the national round."
UNNAMED = "A separate Oriel application. The picture with the dates does not say which posts it is for, so check with Health Education and Improvement Wales."
EVENTS = {
    (STEP_URL, "STEP form window: support information passed to the foundation school"): ("step", "STEP form window: support information goes to your foundation school", "school", True, "Medical schools set their own deadlines inside this window."),
    (WERO, "Oriel applications"): ("wero-applications", "WERO: Oriel applications", "applied", True, f"{SEPARATE} No closing time is published."),
    (WERO, "Longlisting and shortlisting"): ("wero-shortlisting", "WERO: longlisting and shortlisting", "applied", True, SEPARATE),
    (WERO, "Applicant preferencing"): ("wero-preferencing", "WERO: applicants rank the posts", "applied", True, SEPARATE),
    (WERO, "Online interviews"): ("wero-interviews", "WERO: online interviews", "applied", True, SEPARATE),
    (WERO, "Applicant allocation"): ("wero-allocation", "WERO: applicants are allocated", "applied", True, SEPARATE),
    (WERO, "Offers released"): ("wero-offers", "WERO: offers released", "offered", True, f"{SEPARATE} You have 48 hours to accept or decline. The page about this offer says places are known in April, but the picture with the dates gives these. Check with Health Education and Improvement Wales."),
    (ACADEMIC, "Academic DFT: applications"): ("academic-applications", "Academic DFT in Wales: applications", "applied", False, UNNAMED),
    (ACADEMIC, "Academic DFT: longlisting and shortlisting"): ("academic-shortlisting", "Academic DFT in Wales: longlisting and shortlisting", "applied", False, UNNAMED),
    (ACADEMIC, "Academic DFT: online interviews"): ("academic-interviews", "Academic DFT in Wales: online interviews", "applied", False, UNNAMED),
    (ACADEMIC, "Academic DFT: applicant allocation"): ("academic-allocation", "Academic DFT in Wales: applicants are allocated", "applied", False, UNNAMED),
    (ACADEMIC, "Academic DFT: offers released"): ("academic-offers", "Academic DFT in Wales: offers released", "offered", False, f"{UNNAMED} You have 48 hours to accept or decline."),
}

# Events that two official places date differently: (page, event as the research names it) -> the other statement, as the second reading names it, the id
# of its source, and the field it is about. Both are published in conflicts[], neither is chosen, and the date is not called confirmed.
DISPUTED = {(WERO, "Offers released"): ("DFT WERO place known", "heiw-wero", "start")}


def dates(profession, prefix, of_page, checked, review, line, sources):
    """(timeline rows, conflicts) for the dates the research session read on the day of the check. A date counts as confirmed only if the research says
    so, it was read twice, the page itself says what the date is for, and no other official page says something else. A row of the re-check table
    called new_milestone is where a date was first seen, and the timeline row was made from it, so the two are one reading."""
    again, out, disputes = table(RECHECK.format(checked)), [], []
    for row in table("recruitment_timeline.csv"):
        if row["research_area"] != "verification" or row["profession"] != profession: continue
        known, source = EVENTS.get((row["source_url"], row["event"])), of_page.get(row["source_url"])
        if not row["start"] and not row["end"]: review.add("incomplete", row["event"], f"Not built. No date is printed at the source: {row['time_note']}.", row["source_url"]); continue
        if not known: review.add("unmatched-name", row["event"], "Not built. This event is not one the importer knows, so its name and stage need a person.", row["source_url"]); continue
        if not source: review.add("no-verdict", row["event"], "Not built. Nobody has recorded whether this source may be reused.", row["source_url"]); continue
        if row["date_precision"] != "day": review.add("incomplete", row["event"], f"Not built. The source gives a {row['date_precision'] or 'date of unknown precision'} and not a day, so any day would be a guess.", row["source_url"]); continue
        if row["recruitment_year"] != CYCLE: review.add("other-cycle", row["event"], f"Not built. This row is for {row['recruitment_year'] or 'no stated year'} and this release is for {CYCLE}.", row["source_url"]); continue
        key, name, stage, says_what, note = known
        id_ = f"{prefix}:date:{key}"
        read = [r for r in again if r["source_url"] == row["source_url"] and r["official_start"][:10] == row["start"] and r["official_end"][:10] == row["end"]]
        start, end = ((read[0]["official_start"], read[0]["official_end"]) if len(read) == 1 else (row["start"], row["end"]))
        once = len(read) == 1 and read[0]["result"] == "new_milestone"
        dispute = DISPUTED.get((row["source_url"], row["event"]))
        doubts = [why for doubt, why in ((not says_what, "the page does not say which posts the dates are for"), (once, "the date has been read only once"), (len(read) != 1 or read[0]["result"] not in ("confirmed", "new_milestone"), "the date was not read a second time"),
                                         (dispute, "another official page says something else")) if doubt]
        sure = row["status"] == "confirmed" and not doubts
        for field, original, value in (("start", row["start"], start), ("end", row["end"], end)): line.changed("timeline", id_, field, original, value, f"the clock time printed on the page, from the {'only' if once else 'second'} reading")
        line.changed("timeline", id_, "title", row["event"], name, "named so that it is clear outside its own page")
        if row["status"] == "confirmed" and not sure: line.changed("timeline", id_, "status", "confirmed", "subject-to-change", "; ".join(doubts))
        nations = line.changed("timeline", id_, "appliesTo", row["nation"], UK, "UK written as its four nations") if row["nation"] == "UK" else [row["nation"]]
        if once: note = f"{note} Read once, on {spoken(checked)}. It has not been read a second time."
        if dispute:
            other, other_source, field = dispute
            said = [r for r in again if r["event_id_or_event"] == other and r["result"] == "confirmed" and other_source in sources.released and r["source_url"] == sources.released[other_source]["url"]]
            if len(said) == 1: disputes.append({"id": f"{id_}:{field}", "subject": id_, "field": field, "values": [{"value": {"start": start, "end": end}[field], "src": source}, {"value": said[0][f"official_{field}"], "src": other_source}],
                                                "note": "The page gives only the month in which places are known, and the picture gives the days of the offers. Nobody has settled which is right."})
            else: review.add("incomplete", row["event"], f"The research says that another official page gives a different date, but its row “{other}” was not found, so only one side is shown.", row["source_url"])
        out.append({"id": id_, "title": name, "start": start or None, "end": end or None, "pathway": "ukfp" if profession == "medicine" else "dft", "stage": stage,
                    "appliesTo": nations, "status": "confirmed" if sure else "subject-to-change", "note": note, "src": source})
    return sorted(out, key=lambda r: (r["src"], r["start"] or r["end"])), disputes


def medicine_dates(checked=CHECKED):
    review, line, sources = Review(), provenance.Lineage(), Sources(checked)
    step = sources.add("ukfp-step", UKFPO, "STEP: timeline and deadlines", STEP_URL, CYCLE, "html", f"Read on the official page by the research session. {NO_COPY}")
    rows, _ = dates("medicine", f"med:ukfp:{CYCLE}", {STEP_URL: step}, checked, review, line, sources)
    return made("medicine-step-2027.json", {"id": "med-ukfp-2027-step", "profession": "medicine", "pathway": "ukfp", "cycle": CYCLE, "title": "UK Foundation Programme 2027: the STEP form", "dataStatus": "provisional",
        "scope": f"One set of dates that is missing from the main list: when support information is passed to a foundation school. Read once, at the official page, on {spoken(checked)}."}, sources, {"timeline": rows}, review, line, checked)


def welsh_dates(checked=CHECKED):
    review, line, sources = Review(), provenance.Lineage(), Sources(checked)
    note = f"The dates are only in a picture. The research session read them from it by eye. {NO_COPY}"
    terms = next(r["clause_url"] for r in table("licensing_matrix.csv") if r["organisation"] == HEIW)
    of_page = {WERO: sources.add("heiw-wero-dates", HEIW, "WERO 2027 dates (picture)", WERO, CYCLE, "png", note), ACADEMIC: sources.add("heiw-academic-dates", HEIW, "Academic DFT 2027 dates (picture)", ACADEMIC, CYCLE, "png", note)}
    about = [("wero", sources.add("heiw-wero", HEIW, "DFT WERO, one year", f"{WELSH_PAGES}welsh-enhanced-recruitment-offer-wero/dental-foundation-training-dft-wero-1-year/", CYCLE, "html"),
              # 03-dentistry-pathway.md, "Route 2: WERO in rural Wales", which gives this page for each point
              "WERO is the Welsh Enhanced Recruitment Offer: a separate application for specific rural practices in West, North and Central Wales. It is for people who took part in the national DFT round, including the November SJT, and who have a link to Wales."),
             ("welsh-academic", sources.add("heiw-academic", HEIW, "Academic DFT in Wales", f"{WELSH_PAGES}adft/", CYCLE, "html"),
              "Academic DFT in Wales adds research or teaching to the foundation year. It is a separate Oriel application for people who sat the November SJT.")]
    for part in (sources.entries, sources.released):
        for entry in part.values(): entry.setdefault("licenceUrl", terms)
    for id_, entry in sources.entries.items(): sources.released[id_] |= provenance.extras(entry, {})
    rows, disputes = dates("dentistry", f"den:dft:{CYCLE}", of_page, checked, review, line, sources)
    return made("dentistry-welsh-offers-2027.json", {"id": "den-2027-welsh-offers", "profession": "dentistry", "pathway": "dft", "cycle": CYCLE, "title": "Wales: the rural offer (WERO) and academic posts, 2027 dates", "dataStatus": "provisional",
        "scope": f"Two separate Welsh applications, with dates read from two pictures on the Welsh site. Most were read again on {spoken(checked)}, and some were read only then. Check them with Health Education and Improvement Wales before you rely on them."},
        sources, {"timeline": rows, "rules": [{"id": i, "pathway": "dft", "text": text, "src": src} for i, src, text in about if src], **({"conflicts": disputes} if disputes else {})}, review, line, checked)


# Last year's dental schemes ----------------------------------------------------------------------------------------
YEAR = "2026"
# Three regions are written in the popularity files in a way that the scheme names of 2026 do not follow. normalise() was made for those files.
WRITTEN = {"Thames Valley and Wessex": "Thames Valley & Wessex"}
MONTHS = {"one-year DFT": 12, "two-year / longitudinal or joint DFT-DCT": 24}
PLAIN = [(r"\bES/practice\b", "educational supervisor and practice"), (r"\bESs\b", "educational supervisors"), (r"\bES\b", "educational supervisor"), (r"\bFDs\b", "foundation dentists"), (r"\b48 h\b", "48 hours")]


def plainly(text):
    for pattern, words in PLAIN: text = re.sub(pattern, words, text)
    return text[:1].upper() + text[1:]


def scheme_for(row, schemes):
    """(scheme, reason). Exactly one scheme or none: the id dentistry.py would make for this name, or failing that the same words in the same region.
    The length must agree too, because two schemes can share a name and differ in length."""
    region = WRITTEN.get(row["region"], row["region"])
    raw = row["scheme"] if row["region"].lower() in row["scheme"].lower() else f"{region} - {row['scheme']}"
    key, base, kind = normalise(raw)
    if NAMES.get(key) != row["region"]: return None, "its region could not be worked out from its name"
    id_ = f"den:dft:{key}:{slug(base)}{'' if kind == 'standard' else ':' + kind}"
    fits = [s for s in schemes if s["id"] == id_] or [s for s in schemes if (s["regionKey"], s["kind"], s["name"]) == (key, kind, title(key, base, kind))]
    if len(fits) != 1: return None, "no scheme that took trainees from 2023 to 2025 has this name in this region" if not fits else f"{len(fits)} schemes have this name"
    if fits[0]["months"] != MONTHS.get(row["type"]): return None, f"the scheme of that name lasts {fits[0]['months']} months, and this one is described as {row['type']}"
    return fits[0], None


def scheme_facts(checked=CHECKED):
    review, line, sources = Review(), provenance.Lineage(), Sources(checked)
    schemes = json.loads((DATA / "dentistry.json").read_text("utf-8"))["schemes"]
    packs, lists = [r for r in table("dft_schemes.csv") if r["year"] == YEAR], collections.defaultdict(list)
    for row in table("dental_scheme_practice_lists.csv"): lists[row["source_url"]].append(row)
    found = [(row, *scheme_for(row, schemes)) for row in packs]
    twice = {i for i, n in collections.Counter(s["id"] for _, s, _ in found if s).items() if n > 1}
    facts = []
    for row, scheme, why in found:
        label = f"{row['region']}: {row['scheme']}"
        if scheme and scheme["id"] in twice: scheme, why = None, "two schemes of that year fit the same record"
        if not scheme:
            has = ", ".join(f"{w} {row[k]}" for w, k in (("study day", "usual_study_day"), ("stated places", "official_stated_places")) if row[k]) or "no study day or stated places"
            review.add("unmatched-name", label, f"Not used, because {why}. The research has for it: {has}.", row["source_url"]); continue
        owner = HEIW if "(HEIW)" in row["scheme"] else NIMDTA if "(NIMDTA)" in row["scheme"] else HUB
        name = f"{YEAR} scheme pack, {row['region']}: {re.sub(r' *[(](HEIW|NIMDTA)[)]', '', row['scheme'])}"
        # The Hub's terms put its own material under the Open Government Licence. The Welsh and Northern Irish packs are on the Hub but belong to
        # another body, so for them only facts are used.
        own, taken = owner == HUB, sources.register[row["source_url"]]["retrieved"]
        source = sources.add(f"dft-pack-{YEAR}-{slug(scheme['id'].removeprefix('den:dft:'))}", owner, name, row["source_url"], YEAR, "docx", publisher=HUB if own else f"{owner}, on the NHS England Dental Hub", licence=None if own else "ogl-unconfirmed",
                             attribution=f"Contains public sector information licensed under the Open Government Licence v3.0. Source: {HUB}, {name}, {row['source_url']}, retrieved {taken}. Adapted by Placement Atlas." if own else None)
        if not source: review.add("no-verdict", label, "Not built. Nobody has recorded whether this source may be reused.", row["source_url"]); continue
        id_, same = f"{scheme['id']}:facts:{YEAR}", lists.pop(row["source_url"], [])
        # No publishedName. The research's two tables often name one document differently, and add the owner to some names, so neither is known to be
        # the title the pack prints. The name used for matching is in the lineage. A person who opens the pack can add the title.
        fact = {"id": id_, "schemeId": scheme["id"], "year": YEAR, "type": row["type"]}
        line.changed("schemeFacts", id_, "schemeId", label, scheme["id"], "the scheme with this name and region in dentistry.json")
        if row["official_stated_places"]: fact["statedPlaces"] = line.changed("schemeFacts", id_, "statedPlaces", row["official_stated_places"], int(row["official_stated_places"]), "text read as a number")
        if row["usual_study_day"]: fact["studyDay"] = row["usual_study_day"]
        # The practice list row describes the same document, so it needs no second match. Its notes and columns are not used: they name venues and people's fields.
        if len(same) == 1:
            if same[0]["allocation_method"]: fact["allocationMethod"] = line.changed("schemeFacts", id_, "allocationMethod", same[0]["allocation_method"], plainly(same[0]["allocation_method"]), "abbreviations written out")
            if same[0]["process_year"]: fact["processYear"] = same[0]["process_year"]
        elif same: review.add("duplicate", label, f"{len(same)} practice list rows describe this document, so none was used.", row["source_url"])
        facts.append({**fact, "src": source})
    skipped = {r["source_url"] for r, s, _ in found if not s}
    for url, rows in lists.items():
        for row in rows:
            if url not in skipped: review.add("not-used", f"{row['region']}: {row['scheme']}", f"This row about how practices are allocated is not about a {YEAR} scheme pack.", url)
    facts.sort(key=lambda r: r["id"])
    return made(f"dentistry-scheme-facts-{YEAR}.json", {"id": f"den-{YEAR}-scheme-facts", "profession": "dentistry", "pathway": "dft", "cycle": YEAR, "title": f"What the {YEAR} dental scheme packs said", "dataStatus": "historical",
        "scope": f"Last year's facts, for the {len(facts)} of {len(packs)} {YEAR} packs that fit exactly one scheme in our list. Study days and the way practices are allocated can change each year. The packs for 2027 are not out. A gap means the pack did not say. "
                 "The year a process belongs to is shown because some packs describe an earlier year."}, sources, {"schemeFacts": facts}, review, line, checked)


# Rent --------------------------------------------------------------------------------------------------------------
RENT_URL = "https://www.ons.gov.uk/file?uri=/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics/16december2026/priceindexofprivaterentsukmonthlypricestatistics.xlsx"
RENT_TITLE = "Price Index of Private Rents, UK: monthly price statistics, 16 December 2026"
# The form of words in 16-licensing.md for open government material, with its "Adapted by" line. 22-cost-of-living.md gives a shorter one for a caption.
CREDIT = "Contains public sector information licensed under the Open Government Licence v3.0. Source: Office for National Statistics, {}, {}, retrieved {}. Adapted by Placement Atlas. The matching of places to areas is ours."
FIGURES = (("rentAll", "rent_all"), ("rentOneBed", "rent_one_bed"), ("rentTwoBed", "rent_two_bed"), ("annualChangePct", "annual_change_pct"))
# 22-cost-of-living.md, "Rules for the wording"
RENT_RULES = ("Each figure is an average for existing and new tenancies in the whole area, not the asking rent for a new home. Always show its month and the area it covers, and the one-bedroom and two-bedroom figures. "
              "Where a place was not matched to an area, the rent is not known. Rent is not part of the match unless the person turns it on, and it never hides an option. The next figures are due on 20 January 2027.")

# The figures are as published. What is not settled is the rest: enrichment_datasets.csv records the status of the series, and nobody else has checked the matching.
RENT_STATUS = "The figures are copied as published. This release is provisional because the matching is our own and the Office for National Statistics calls the series official statistics in development."


def match_kind(match):
    low = match.lower()
    return "approximate" if low.startswith("approximate") else "not-matched" if low.startswith("not matched") else "no-position" if low.startswith("no position") else "firm"


def number(text):
    return float(text) if "." in text else int(text)


def rent(name, key, prefix, head, scope, checked):
    review, line, sources = Review(), provenance.Lineage(), Sources(checked)
    src, facts = sources.add("ons-private-rents", ONS, RENT_TITLE, RENT_URL, "2026", "xlsx", attribution=CREDIT.format(RENT_TITLE, RENT_URL, sources.register[RENT_URL]["retrieved"])), []
    rows = table(name)
    if not src: review.add("no-verdict", name, "Not built. Nobody has recorded whether this source may be reused.", RENT_URL); rows = []
    for row in rows:
        town = row.get("town")
        id_ = ":".join([prefix, slug(row[key]), *([slug(town)] if town else []), "rent"])
        # With no area, the name of the place stands in for it. The match says that it is only that, and there is no figure.
        fact = {"id": id_, "subject": "school" if town else "region", "key": row[key], **({"town": town} if town else {}), "areaName": row["rent_area"] or town or row[key], "match": row["match"], "matchKind": match_kind(row["match"])}
        for field, column in (("areaType", "rent_area_type"), ("areaCode", "rent_area_code"), ("period", "period")):
            if row.get(column): fact[field] = row[column]
        facts.append({**fact, **{field: number(row[column]) for field, column in FIGURES if row[column]}, "src": src})
    return made(f"{head['profession']}-rent-2026-11.json", {**head, "cycle": CYCLE, "dataStatus": "provisional", "scope": f"{scope} {RENT_RULES} {RENT_STATUS}"}, sources, {"areaFacts": facts}, review, line, checked)


def medicine_rent(checked=CHECKED):
    return rent("rent_by_school_town.csv", "school_key", "med:area", {"id": "med-rent-2026-11", "profession": "medicine", "pathway": "ukfp", "title": "Average private rent around foundation school towns, November 2026"},
                "Average monthly private rent for the area around each town a foundation school lists. The month is November 2026, or September 2026 for Belfast. In Scotland and Belfast the figure covers a wide area. In Scotland the area was matched by name and is approximate.", checked)


def dental_rent(checked=CHECKED):
    return rent("rent_by_dental_region.csv", "dental_region", "den:area", {"id": "den-rent-2026-11", "profession": "dentistry", "pathway": "dft", "title": "Average private rent by dental region, November 2026"},
                "Average monthly private rent for whole regions. The month is November 2026, or September 2026 for Northern Ireland. A region covers many towns, so this is too broad to choose a scheme by.", checked)


BUILDERS = (medicine_dates, welsh_dates, scheme_facts, medicine_rent, dental_rent)
# Ids of releases the owner has decided to publish. Their files are written to pathways/data/ and leave staging. The other steps are in
# docs/expansion/08-imports-and-quality.md, "From staging to published".
PUBLISHED = ()


def published(checked=CHECKED):
    """The finished releases the owner has decided to publish, for build.py. The builder of each one runs only when it is asked for."""
    return (made for make in BUILDERS if PUBLISHED for made in [make(checked)] if made["data"]["release"]["id"] in PUBLISHED)


# Writing and checking ----------------------------------------------------------------------------------------------
def spoken(day):
    import datetime
    d = datetime.date.fromisoformat(day); return f"{d.day} {d:%B %Y}"


def text_of(value):
    return json.dumps(value, ensure_ascii=False, indent=1) + "\n"


def build(checked=CHECKED):
    return [make(checked) for make in BUILDERS]


def outputs(checked=CHECKED, built=None):
    """{path: text} of every file this script owns. The same tables and date always give the same text."""
    built, out = built or build(checked), {}
    rows = [{"file": b["file"], **{k: b["data"]["release"][k] for k in ("id", "profession", "cycle", "title", "dataStatus")}} for b in built if b["data"]["release"]["id"] not in PUBLISHED]
    for b in built:
        id_ = b["data"]["release"]["id"]
        out[(DATA if id_ in PUBLISHED else STAGING) / b["file"]] = text_of(b["data"])
        if b["review"]: out[provenance.report_path(id_, "review")] = text_of(b["review"])
        if b["lineage"].rows: out[provenance.report_path(id_, "lineage")] = text_of({"release": id_, "changes": b["lineage"].rows})
    out[STAGING / "index.json"] = text_of({"releases": rows})
    register = json.loads((HERE / "sources.json").read_text("utf-8"))
    kept = {k: v for k, v in register["sources"].items() if v.get("from") != "research"}
    out[HERE / "sources.json"] = text_of({**register, "sources": {**kept, **{k: v for b in built for k, v in sorted(b["sources"].items())}}})
    return out


def leftovers(wanted):
    """Files of an earlier build that this one no longer makes."""
    ids = {json.loads(p.read_text("utf-8"))["release"]["id"] for p in STAGING.glob("*.json") if p.name != "index.json"} | {json.loads(t)["release"]["id"] for p, t in wanted.items() if p.parent == STAGING and p.name != "index.json"}
    return [p for p in [*STAGING.glob("*.json"), *(provenance.report_path(i, kind) for i in ids for kind in ("review", "lineage"))] if p.exists() and p not in wanted]


def main(args):
    checked = next((a.split("=", 1)[1] for a in args if a.startswith("--date=")), CHECKED)
    built = build(checked); wanted = outputs(checked, built)
    for b in built: print(f"{b['data']['release']['id']}: " + ", ".join(f"{len(v)} {k}" for k, v in b["data"].items() if isinstance(v, list)) + f"; {len(b['data']['sources'])} sources; {len(b['review'])} to review")
    if "--check" in args:
        wrong = [p for p, text in wanted.items() if not p.exists() or p.read_text("utf-8") != text] + leftovers(wanted)
        for path in wrong: print("Not what the research tables give:", path.relative_to(ROOT))
        if wrong: print("Run python3 scripts/pathways/ingest/research_csv.py, then python3 scripts/pathways/ingest/quality.py --write")
        return 1 if wrong else 0
    for path in leftovers(wanted): path.unlink(); print("Removed", path.relative_to(ROOT))
    for path, text in wanted.items(): path.parent.mkdir(parents=True, exist_ok=True); path.write_text(text, "utf-8")
    print(f"Wrote {len(wanted)} files. Now run python3 scripts/pathways/ingest/quality.py --write")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
