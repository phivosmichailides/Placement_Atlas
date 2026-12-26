"""The published dates set against the research session's tables, which were collected separately from the same official
pages. A difference is reported with both dates and both sources. Neither side is ever changed here: a person decides.
"""
import csv, functools, re
from common import ROOT
from ingest import spec

RESEARCH = ROOT / "research" / "medicine-dentistry-expansion" / "data"   # read, never written
RECHECK = "milestone_reverification_{}.csv"   # every 2027 date read again at the official page, one file for each day it was done
CHECKED = "2026-12-25"
CYCLE = "2027"
SAME, CLOSES, OPENS = (("start", "start"), ("end", "end")), (("start", "end"),), (("start", "start"),)

# The same event in both, matched by hand once, by name. A name that changes on either side is reported and never guessed.
# The pairs say which research column holds which published date: the research lists some deadlines as an event of one day.
EVENTS = {
    "med:ukfp:2027:date:applications": [("National application and pre-allocation window (Oriel)", SAME)],
    "med:ukfp:2027:date:preallocation-outcomes": [("Pre-allocation outcomes", OPENS)],
    "med:ukfp:2027:date:sfp1-withdraw": [("Deadline to withdraw from SFP pathway 1", CLOSES)],
    "med:ukfp:2027:date:preallocation-withdraw": [("Deadline to withdraw from pre-allocation and local matching schemes", CLOSES)],
    "med:ukfp:2027:date:school-preferences": [("Foundation school preferencing deadline", CLOSES)],
    "med:ukfp:2027:date:school-allocation": [("Allocation to foundation school", OPENS)],
    "med:ukfp:2027:date:references": [("References window", SAME)],
    "med:ukfp:2027:date:group-preferences": [("Group preferencing window", SAME), ("Group preferencing deadline", CLOSES)],
    "med:ukfp:2027:date:ni-programme-preferences": [("Programme preferencing window (one-stage)", SAME), ("Programme preferencing deadline", CLOSES)],
    "med:ukfp:2027:date:group-results": [("Group match results; programme preferencing opens", OPENS)],
    "med:ukfp:2027:date:programme-preferences": [("Group match results; programme preferencing opens", SAME), ("Programme preferencing deadline", CLOSES)],
    "med:ukfp:2027:date:programme-results": [("Programme match results", OPENS)],
    "med:ukfp:2027:date:shadowing": [("Induction and shadowing", SAME)],
    "med:ukfp:2027:date:start": [("Foundation Programme starts", OPENS)],
    "den:dft:2027:date:applications": [("Applications open", OPENS), ("Applications close", CLOSES)],
    "den:dft:2027:date:sjt": [("Situational Judgement Test window", SAME)],
    "den:dft:2027:date:preferencing": [("Scheme preferencing", SAME)],
    "den:dft:2027:date:offers": [("Initial offers", OPENS)],
    "den:dft:2027:date:finals": [("Dental school results deadline", OPENS)],
    "den:dft:2027:date:upgrades": [("Upgrade decision deadline", CLOSES)],
    "den:dft:2027:date:regions": [("Transfer of information to regions", OPENS)],
    "den:dft:2027:date:start": [("Training starts", OPENS)],
    "den:dvt:2027:date:sc-applications": [("Oriel applications open/close", SAME)],
    "den:dvt:2027:date:sc-outcomes": [("Application outcomes released", CLOSES)],
    "den:dvt:2027:date:sc-rural": [("Visitation: rural practices only", OPENS)],
    "den:dvt:2027:date:sc-visits": [("Visitation: all other practices", SAME)],
    "den:dvt:2027:date:sc-preferences": [("Preferencing on Oriel", SAME)],
    "den:dvt:2027:date:sc-results": [("Matching results", OPENS)],
    "den:dvt:2027:date:sc-clearing": [("Clearing opens", OPENS)],
    "den:dvt:2027:date:sc-start": [("Training starts", OPENS)],
}
PATHWAYS = {"UKFP": "ukfp", "SFP": "ukfp", "DFT": "dft", "DVT": "dvt"}   # the research's names for the pathways the releases cover


def table(name):
    with open(RESEARCH / name, encoding="utf-8-sig", newline="") as file: return list(csv.DictReader(file))


@functools.lru_cache(None)
def register():
    """{address: rows} of the research session's own list of the pages it saved, with the day and the fingerprint of each copy."""
    out = {}
    for row in table("source_register.csv"): out.setdefault(row["url"], []).append(row)
    return out


def differs(a, b):
    """Two published times. Where one gives only a day, only the days are compared."""
    return a != b if len(a) == len(b) else a[:10] != b[:10]


def compare(releases, timeline=None, recheck=None, events=None, checked=CHECKED):
    """Everything the two exercises say differently, as findings in the shape quality.py uses, with the counts."""
    timeline, recheck, events = table("recruitment_timeline.csv") if timeline is None else timeline, table(RECHECK.format(checked)) if recheck is None else recheck, EVENTS if events is None else events
    held = {row["id"]: (d["release"]["id"], d["sources"].get(row.get("src"), {}).get("url"), row) for d in releases if d["release"].get("dataStatus") != "fictional" and d["release"].get("cycle") == CYCLE for row in spec.rows(d, "timeline")}
    found, counts = [], {"datesCompared": 0, "same": 0, "different": 0, "eventsReadAgain": 0, "notPrintedAtSource": 0, "researchEventsNotCompared": 0}
    say = lambda severity, rule, message, record=None, field=None: found.append({"severity": severity, "rule": rule, "table": "timeline", "record": record, "field": field, "message": message})

    def against(id_, field, other, where, extra=""):
        release, url, row = held[id_]
        if not row.get(field) or not spec.is_date(other): return
        counts["datesCompared"] += 1
        if not differs(row[field], other): counts["same"] += 1; return
        counts["different"] += 1
        say("warning", "conflict.research-date", f"“{row['title']}” has two dates for its {field}: {row[field]} in {release} ({url}) and {other} in the research ({where}).{extra}", id_, field)

    used = set()
    for id_, pairs in events.items():
        if id_ not in held: say("warning", "conflict.not-comparable", f"{id_} is in the comparison list but in no release.", id_); continue
        _, _, row = held[id_]
        for name, columns in pairs:
            same = [(n, r) for n, r in enumerate(timeline) if r["event"] == name and r["recruitment_year"] == CYCLE and PATHWAYS.get(r["pathway"]) == id_.split(":")[1]]
            if not same: say("warning", "conflict.not-comparable", f"The research no longer has an event called “{name}”, so {id_} was not compared.", id_)
            for n, other in same:
                used.add(n)
                if other["date_precision"] != "day": continue   # a month is not the first of the month
                for column, field in columns: against(id_, field, other[column], other["source_url"])
    for other in recheck:
        id_ = other["event_id_or_event"]
        if other["result"] == "not_stated":
            counts["notPrintedAtSource"] += 1
            say("note", "research.not-printed-at-source", f"{other['nation']}, “{id_}”: not printed at source on {other['checked_utc']} ({other['source_url']}).")
        if id_ not in held: continue
        counts["eventsReadAgain"] += 1
        for field in ("start", "end"):
            said = list(dict.fromkeys(re.findall(r"20\d\d-\d\d-\d\d(?:T\d\d:\d\d)?", other[f"official_{field}"])))
            if len(said) > 1:
                counts["different"] += 1; counts["datesCompared"] += 1; note = held[id_][2].get("note")
                say("note" if note else "warning", "conflict.official-pages", f"“{held[id_][2]['title']}”: the official pages give {' and '.join(said)} for its {field}. The release says {held[id_][2].get(field)}" + (f", with the note: {note}" if note else ", without saying so."), id_, field)
            elif said: against(id_, field, said[0], other["source_url"], f" The page was read again on {other['checked_utc']}.")
    for id_, (release, _, row) in held.items():
        if id_ not in events and not any(r["result"] in ("confirmed", "new_milestone") and r["official_start"][:10] == (row.get("start") or "")[:10] and r["official_end"][:10] == (row.get("end") or "")[:10] for r in recheck):
            say("note", "research.not-compared", f"“{row['title']}” in {release} has no matching event in the research.", id_)
    counts["researchEventsNotCompared"] = sum(r["recruitment_year"] == CYCLE and r["pathway"] in PATHWAYS and n not in used for n, r in enumerate(timeline))
    return {"checked": checked, "counts": counts, "findings": found}
