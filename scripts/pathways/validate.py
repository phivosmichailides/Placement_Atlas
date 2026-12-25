#!/usr/bin/env python3
"""Check releases before they can be used:  python3 scripts/pathways/validate.py [file ...]

Exit code 1 if anything is wrong. Covers missing fields, unique ids, links between records, dates, coordinates,
provenance, licence, and that fictional and real data never share a file. What each table holds is described in
ingest/spec.py. Releases in pathways/staging/ follow the same rules as public ones: only pathways/data/held/ is looser.
"""
import json, re, sys
from pathlib import Path
from common import DATA, HELD, SOURCES, STAGING
from ingest import spec
from ingest.provenance import source_problems
from specialties import LABEL

STATUS = set(spec.STATUS)
DATE = spec.DATE
PUBLIC = ("publish", "facts-and-links")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", re.I)


def release_files(*folders):
    """Every release in these folders. The public folders keep two other files, staging keeps only its index."""
    skip = lambda folder: ("index.json",) if folder == STAGING else ("index.json", "review.json")
    return [p for folder in folders for p in sorted(folder.glob("*.json")) if p.name not in skip(folder)]


def check(path):
    path = Path(path).resolve()   # so that the folder is known even when the file is named from inside it
    folder = path.parent.name
    return check_data(json.loads(path.read_text("utf-8")), held=folder == "held", staging=folder == "staging")


def _elsewhere(table, profession, folders, field="id"):
    """Ids, or another field, of one table in the other releases of a profession. A list can be published apart from the school it is for."""
    found = set()
    for path in release_files(*folders):
        other = json.loads(path.read_text("utf-8"))
        if other.get("release", {}).get("profession") == profession and other["release"].get("dataStatus") != "fictional":
            found |= {r.get(field) for r in spec.rows(other, table)}
    return found


def _strings(value):
    if isinstance(value, str): yield value
    elif isinstance(value, (dict, list)):
        for part in (value.values() if isinstance(value, dict) else value): yield from _strings(part)


def check_data(data, held=False, staging=False):
    """Every problem in a release, as sentences. A missing field is a problem to report, never a reason to stop."""
    if not isinstance(data, dict) or not isinstance(data.get("release"), dict): return ["no release"]
    bad = []
    err, whole = bad.append, data
    data = spec.readable(whole)
    release, sources = data["release"], data["sources"]
    fictional, profession = release.get("dataStatus") == "fictional", release.get("profession")
    if data.get("schemaVersion") != 1: err("unknown schemaVersion")
    for _, message in spec.row_problems("release", spec.RELEASE, whole["release"]): err(message)
    if not spec.blank(release.get("dataStatus")) and release["dataStatus"] not in spec.STATUS: err("unknown dataStatus")
    if not isinstance(whole.get("sources"), dict): err("no sources")
    for *_, message in spec.problems(whole): err(message)

    def label(name, row, index): return spec.label_of(name, spec.TABLES[name], row, index)

    def same(a, b): return not spec.blank(a) and a == b

    # Ids. Records the pages look up by id share one namespace; the other tables only need to be unique on their own.
    ids, own = {}, {}
    for name, table in spec.TABLES.items():
        seen = ids if table.shared else {}
        own[name] = set()
        for index, row in enumerate(spec.rows(data, name)):
            key = row.get("id")
            if "id" in table.fields and isinstance(key, str) and key:
                if key in seen: err(f"{name}: id {key} is used twice")
                seen[key] = name; own[name].add(key)
            if not spec.blank(row.get("src")) and row["src"] not in sources: err(f"{label(name, row, index)}: no source")
        if table.professions and profession and profession not in table.professions and spec.rows(data, name): err(f"{name}: not used for {profession}")
    for row in spec.rows(data, "conflicts"):
        values = spec.rows(row, "values")
        if len(values) < 2: err(f"{row.get('id')}: a conflict needs at least two values")
        for v in values:
            if not spec.blank(v.get("src")) and v["src"] not in sources: err(f"{row.get('id')}: no source")

    # Links. A release can point into another one, which must be at least as open as this one.
    folders, cache = [DATA, *([HELD] if held else []), *([STAGING] if staging else [])], {}

    def resolves(field, value):
        if value in own[field.link] or field.link == "pathways" and value == release.get("pathway"): return True
        if not field.anywhere: return False
        if field.link not in cache: cache[field.link] = _elsewhere(field.link, profession, folders)
        return value in cache[field.link]

    def links(name, fields, row, says):
        for key, field in fields.items():
            if field.link and isinstance(row.get(key), str) and row[key] and not resolves(field, row[key]):
                what = {"pathways": "pathway", "employers": "employer"}.get(field.link, field.link[:-1])
                err(f"{says}: unknown {what}{'' if field.short else ' ' + row[key]}")

    for name, table in spec.TABLES.items():
        for index, row in enumerate(spec.rows(data, name)):
            links(name, table.fields, row, label(name, row, index))
            for inner, part in table.nested.items():
                for piece in spec.rows(row, inner): links(inner, part.fields, piece, label(name, row, index))

    # Where the facts came from, and whether they may be shown.
    for source_id in whole["sources"] if isinstance(whole.get("sources"), dict) else ():
        source = sources.get(source_id)
        if source is None: err(f"source {source_id}: not a record"); continue
        if fictional:
            if source_id in SOURCES: err(f"source {source_id} is real, and this release is fictional")
            continue
        if source_id not in SOURCES: err(f"source {source_id} is not registered"); continue
        for _, message in spec.row_problems(f"source {source_id}", spec.SOURCE, whole["sources"][source_id]): err(message)
        for message in source_problems(source_id, source, SOURCES[source_id]): err(message)
        reuse = SOURCES[source_id].get("reuse")
        if reuse == "hold" and not held: err(f"source {source_id} may not be published yet; keep this release in held/")
        elif reuse not in PUBLIC and not held: err(f"source {source_id}: nobody has recorded whether it may be reused")
        if source.get("reuse") and source["reuse"] != reuse: err(f"source {source_id}: reuse is {reuse} in the register, not {source['reuse']}")
    if not held and not fictional:
        for name in ("programmes", "practices"):
            if spec.rows(data, name): err(f"{name}: a list of {name} may not be published without permission; keep it in held/")
        # The general table can hold the same lists, so it follows the same rule unless the source itself may be republished.
        for row in spec.rows(data, "items"):
            if re.search(r"(?i)programme|practice", str(row.get("kind"))) and SOURCES.get(row.get("src"), {}).get("reuse") != "publish":
                err(f"{row.get('id')}: a list of programmes or practices may not be published without permission; keep it in held/")
    if any(EMAIL.search(text) for text in _strings(whole)): err("holds an email address; contact details are not kept")

    for row in spec.rows(data, "timeline"):
        start, end = row.get("start"), row.get("end")
        if spec.is_date(start) and spec.is_date(end) and end[:10] < start[:10]: err(f"{row.get('id')}: ends before it starts")
        if not (start or end): err(f"{row.get('id')}: no date")

    land = spec.country(data)
    for name in ("sites", "practices", "schools"):
        for index, row in enumerate(spec.rows(data, name)):
            for p in spec.rows(row, "towns") if name == "schools" else [row]:
                called = p.get("name") or label(name, row, index)
                lat, lng = p.get("lat"), p.get("lng")
                if (lat is None) != (lng is None): err(f"{called}: has only half of a point")
                elif spec.is_number(lat) and spec.is_number(lng):
                    if not spec.inside(land["box"], lat, lng): err(f"{called}: point is outside {land['name']}")
                    if p.get("precision") == "unmapped": err(f"{called}: marked as not mapped but has a point")
                elif lat is None and p.get("precision") in ("postcode",): err(f"{called}: marked as mapped but has no point")

    programmes = spec.rows(data, "programmes")
    for g in spec.rows(data, "groups"):
        have = sum(same(p.get("groupId"), g.get("id")) for p in programmes)
        if "programmeCount" in g and have != g["programmeCount"]: err(f"{g.get('id')}: says {g['programmeCount']} programmes, holds {have}")
    for p in programmes:
        posts, (low, high) = spec.rows(p, "posts"), spec.POSTS.get(profession, (0, float("inf")))
        if not low <= len(posts) <= high: err(f"{p.get('id')}: {len(posts)} placements")
        slots = [(x.get("year"), x.get("order")) for x in posts]
        if len(set(map(str, slots))) != len(slots): err(f"{p.get('id')}: two placements in one slot")
        for x in posts:
            if x.get("specialty") and x["specialty"] not in LABEL: err(f"{p.get('id')}: unknown specialty {x['specialty']}")
            if (x.get("siteBasis") == "unknown") != (x.get("siteId") is None): err(f"{p.get('id')}: site basis does not match")
    for scheme in spec.rows(data, "schemes"):
        history = scheme.get("history")
        for year, row in (history.items() if isinstance(history, dict) else ()):
            count = row.get("accepted") if isinstance(row, dict) else None
            if not spec.is_number(count): err(f"{scheme.get('id')}: {year} has no number accepted")
            elif count < 5 and ("median" in row or "last" in row): err(f"{scheme.get('id')}: {year} shows ranks for a very small group")
    for link in spec.rows(data, "schemePractices"):
        if not spec.blank(link.get("status")) and link["status"] not in ("general", "separate"): err(f"{link.get('practiceId')}: unknown status")
        if not spec.blank(link.get("cycle")) and link["cycle"] != release.get("cycle"): err(f"{link.get('practiceId')}: from another cycle")

    for name, keys, says in (("rotations", ("itemId", "order"), "two rotations in one slot"), ("stages", ("pathway", "order"), "two stages in one slot"), ("itemSites", ("itemId", "siteId"), "the same site twice"), ("hours", ("itemId",), "two records of hours")):
        slots = set()
        for r in spec.rows(data, name):
            slot = tuple(r.get(k) for k in keys)
            if slot in slots: err(f"{r.get('id') or r.get('itemId')}: {says}")
            slots.add(slot)
    for r in spec.rows(data, "rotations"):
        if (r.get("siteBasis") == "unknown") != (r.get("siteId") is None): err(f"{r.get('itemId')}: site basis does not match")
    for row in spec.rows(data, "eligibility"):
        if row.get("itemId") and row.get("pathway"): err(f"{row.get('id')}: is for one option or for a pathway, not both")
    for row in spec.rows(data, "eligibility"):
        if row.get("value") == "text" and not row.get("text"): err(f"{row.get('id')}: says the answer is in the text, but there is none")
    for row in spec.rows(data, "regions"):
        if row.get("parent") and (row.get("kind") == "nation" or row["parent"] == row.get("id")): err(f"{row.get('id')}: cannot be inside {row['parent']}")
    for row in spec.rows(data, "compensation"):
        if spec.is_number(row.get("amount")) and spec.is_number(row.get("amountMax")) and row["amountMax"] < row["amount"]: err(f"{row.get('id')}: the top of the range is below the bottom")

    facts = spec.rows(data, "areaFacts")
    if facts:
        # A place that was not matched has no figure, and one that was matched has a figure and its month. Nothing in between.
        table, field = {"medicine": ("schools", "key"), "dentistry": ("schemes", "region")}.get(profession, (None, None))
        known = _elsewhere(table, profession, folders, field) | {r.get(field) for r in spec.rows(data, table)} if table else set()
        for row in facts:
            if row.get("key") not in known: err(f"{row.get('id')}: unknown school or region {row.get('key')}")
            if row.get("subject") != {"medicine": "school", "dentistry": "region"}.get(profession): err(f"{row.get('id')}: {row.get('subject')} is not what a {profession} area is for")
            figures = [k for k in ("rentAll", "rentOneBed", "rentTwoBed") if k in row]
            if row.get("matchKind") in ("firm", "approximate"):
                if not figures or not row.get("period"): err(f"{row.get('id')}: matched to an area, but its figure or month is missing")
            elif figures or row.get("period") or row.get("areaCode"): err(f"{row.get('id')}: not matched to an area, but has a figure for one")

    if fictional:
        for name in ("schools", "programmes", "practices", "schemes", "items"):
            for row in spec.rows(data, name):
                if "sample" not in str(row.get("name") or row.get("title") or row.get("code") or "").lower(): err(f"{row.get('id')}: fictional but not named as a sample")
    elif any(":sample" in i for i in ids): err("fictional records inside a real release")
    return bad


def check_index(folder=STAGING):
    """The staging index lists every release beside it, truthfully, and holds nothing else."""
    path = folder / "index.json"
    if not path.exists(): return ["index.json is missing"]
    data, bad, files = json.loads(path.read_text("utf-8")), [], {p.name: p for p in folder.glob("*.json") if p.name != "index.json"}
    if not isinstance(data, dict) or set(data) != {"releases"} or not isinstance(data["releases"], list): return ["index.json should hold a list of releases and nothing else"]
    for row in data["releases"]:
        name = row.get("file") if isinstance(row, dict) else None
        if name not in files: bad.append(f"index.json lists {name}, which is not there"); continue
        release = json.loads(files.pop(name).read_text("utf-8")).get("release", {})
        if row != {"file": name, **{k: release.get(k) for k in ("id", "profession", "cycle", "title", "dataStatus")}}: bad.append(f"index.json does not describe {name} as the file does")
    return bad + [f"index.json does not list {name}" for name in sorted(files)]


def main(args):
    files = args or [str(p) for p in release_files(DATA, HELD, STAGING)]
    failed = 0
    results = [(Path(p).name if Path(p).parent != STAGING else f"staging/{Path(p).name}", check(p)) for p in files]
    if not args: results.append(("staging/index.json", check_index()))
    for name, problems in results:
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'ok  '} {name}")
        for problem in problems[:20]: print("     ", problem)
    return 1 if failed or not files else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
