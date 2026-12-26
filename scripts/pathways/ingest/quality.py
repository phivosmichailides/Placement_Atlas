#!/usr/bin/env python3
"""How good each release is:  python3 scripts/pathways/ingest/quality.py [file ...] [--check] [--write] [--today=YYYY-MM-DD] [--stale-after=DAYS]

validate.py says whether a release may be used. This says what a person should know about it: what is missing, what
looks like the same thing twice, where sources disagree, what is in an odd place, how old each source is, and what may
be shown. It changes no data. A missing value is always reported as missing. It is never counted as zero.

The published dates are also set against the research session's tables (crosscheck.py).

--check  exit code 1 if any finding is an error. Warnings and notes never fail.
--write  save <release id>.quality.json for each file, between-releases.json, research-checks.json and README.md in scripts/pathways/reports/.
         A held release is written to pathways/data/held/reports/ instead, which is git-ignored, because its records are held.
"""
import collections, datetime, json, math, re, sys, unicodedata
from pathlib import Path
if __name__ == "__main__": sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import DATA, HELD, ROOT, SOURCES, STAGING, dump, load_lock, read_json
from geo import REGIONS as SCHOOL_REGIONS
from ingest import crosscheck, spec
from ingest.provenance import REPORTS, by_hand, copies_in, report_path

SEVERITY = ("error", "warning", "note")
STALE_AFTER = 60     # days. A source can set its own staleAfterDays in sources.json
SAME_PLACE = 50      # metres
RATIO_SLACK = 0.0151  # the same allowance medicine.py makes for a published ratio that was rounded or cut to two places
# Rules a single release is checked against, by section, so the report shows which checks ran and found nothing.
RULES = {"duplicates": ("duplicate.id", "duplicate.name-postcode", "duplicate.same-place", "duplicate.original-id"),
         "conflicts": ("conflict.declared", "conflict.ratio", "conflict.date", "conflict.region"),
         "geography": ("geography.outside-country", "geography.outside-nation", "geography.swapped", "geography.no-precision")}
# The fields a reader of the summary is most likely to need, where a gap changes what the pages can show.
MATTERS = {"timeline": ("start", "end"), "schools": ("medicalSchools", "firstPreferences"), "schools.towns": ("lat",), "programmes": ("places",), "programmes.posts": ("specialty", "siteId"), "sites": ("postcode", "lat"),
           "schemes": ("history",), "practices": ("postcode", "lat", "facilities", "surgeries"), "items": ("places", "employerId", "startDate"), "rotations": ("weeks", "siteId"), "compensation": ("payYear",), "employers": ("originalId",),
           "schemeFacts": ("studyDay", "statedPlaces", "allocationMethod", "processYear"), "areaFacts": ("rentOneBed", "rentTwoBed")}
NAMES = {"lat": "map position", "start": "start date", "end": "end date", "medicalSchools": "linked medical schools", "firstPreferences": "past first preferences", "places": "number of places", "specialty": "specialty",
         "siteId": "site", "postcode": "postcode", "history": "past results", "facilities": "facilities", "surgeries": "number of surgeries", "employerId": "employer", "startDate": "start date", "weeks": "length in weeks",
         "payYear": "pay year", "originalId": "published identifier", "studyDay": "usual study day", "allocationMethod": "how practices were allocated", "processYear": "year the process belongs to",
         "rentOneBed": "one-bedroom rent", "rentTwoBed": "two-bedroom rent", "statedPlaces": "officially stated places"}


def finding(severity, rule, message, table=None, record=None, field=None):
    return {"severity": severity, "rule": rule, "table": table, "record": record, "field": field, "message": message}


def has_value(value):
    """Zero and false are answers. Nothing, a blank text and an empty list are gaps."""
    return not (spec.blank(value) or value == [] or value == {})


def plain(text):
    """A name without accents, punctuation, capitals or a leading "the", so that spellings of one name compare equal."""
    text = unicodedata.normalize("NFKD", str(text or "").replace("&", " and ")).encode("ascii", "ignore").decode().lower().replace("'", "")
    return re.sub(r"^the ", "", re.sub(r"[^a-z0-9]+", " ", text).strip())


def metres(a, b):
    turn = math.radians
    h = math.sin(turn(b["lat"] - a["lat"]) / 2) ** 2 + math.cos(turn(a["lat"])) * math.cos(turn(b["lat"])) * math.sin(turn(b["lng"] - a["lng"]) / 2) ** 2
    return 2 * 6371000 * math.asin(min(1, math.sqrt(h)))


def mapped(row):
    return spec.is_number(row.get("lat")) and spec.is_number(row.get("lng"))


def tables(data):
    """(name, description, records) for every table with records, and for the tables inside them."""
    for name, table in spec.TABLES.items():
        found = spec.rows(data, name)
        if found: yield name, table, found
        for inner, part in table.nested.items():
            inside = [piece for row in found for piece in spec.rows(row, inner)]
            if inside: yield f"{name}.{inner}", part, inside


def completeness(data):
    out = {}
    for name, table, found in tables(data):
        fields = dict.fromkeys([*table.fields, *(k for row in found for k in row)])
        out[name] = {}
        for field in fields:
            have = sum(has_value(row.get(field)) for row in found)
            out[name][field] = {"have": have, "missing": len(found) - have, "share": round(have / len(found), 4)}
    return out


def structure(data):
    for name, record, field, message in spec.problems(data): yield finding("error", "structure.field", message, name, record if isinstance(record, str) else None, field)
    for name in data:
        if name not in spec.TABLES and name not in spec.OTHER_KEYS: yield finding("note", "structure.not-described", f"{name} is not described in spec.py, so nothing checks it.", name)
    for name, table, found in tables(data):
        for field in sorted({k for row in found for k in row} - set(table.fields)):
            yield finding("note", "structure.not-described", f"{name}.{field} is not described in spec.py, so nothing checks it.", name, None, field)


def repeats(found, key):
    """Groups of records that share a key. A record without one is left alone: two unknowns are not the same thing."""
    groups = collections.defaultdict(list)
    for row in found:
        if (k := key(row)) is not None: groups[k].append(row)
    return [(k, g) for k, g in groups.items() if len(g) > 1]


def duplicates(data):
    shared = []
    for name, table in spec.TABLES.items():
        found = [(name, r) for r in spec.rows(data, name) if "id" in table.fields and has_value(r.get("id"))]
        if table.shared: shared += found
        else: yield from same_ids(found)
    yield from same_ids(shared)
    for name in ("sites", "practices", "employers"):
        found = spec.rows(data, name)
        for (_, code), group in repeats(found, lambda r: (plain(r.get("name")), re.sub(r"\s", "", r["postcode"]).upper()) if has_value(r.get("name")) and has_value(r.get("postcode")) else None):
            yield finding("warning", "duplicate.name-postcode", f"{group[0]['name']} is listed {len(group)} times at {group[0]['postcode']}: {', '.join(str(r.get('id')) for r in group)}.", name, group[1].get("id"), "name")
    places = sorted(((r["lat"], name, r) for name in ("sites", "practices") for r in spec.rows(data, name) if mapped(r)), key=lambda x: (x[0], str(x[2].get("id"))))
    for i, (lat, name, a) in enumerate(places):
        for other, _, b in places[i + 1:]:
            if (other - lat) * 111000 > SAME_PLACE: break
            if plain(a.get("name")) != plain(b.get("name")) and metres(a, b) <= SAME_PLACE:
                yield finding("warning", "duplicate.same-place", f"{a.get('name')} and {b.get('name')} are within {SAME_PLACE} metres of each other. They may be one place, or two at one postcode.", name, a.get("id"), "lat")
    for name, table in spec.TABLES.items():
        # A programme's published code is only unique inside its school.
        field, scope = ("code", "schoolId") if name == "programmes" else ("originalId", "kind")
        if field not in table.fields: continue
        for (_, value), group in repeats(spec.rows(data, name), lambda r: (r.get(scope), r[field].strip()) if has_value(r.get(field)) else None):
            yield finding("warning", "duplicate.original-id", f"The published identifier {value} is used by {len(group)} records: {', '.join(str(r.get('id')) for r in group)}.", name, group[1].get("id"), field)


def same_ids(found):
    for key, group in repeats(found, lambda pair: pair[1]["id"]):
        yield finding("error", "duplicate.id", f"The id {key} is used {len(group)} times, in {', '.join(sorted({n for n, _ in group}))}.", group[1][0], key, "id")


def clash(a, b):
    """The end that disagrees between two dated events, or None. Where one gives no time, only the days are compared, and
    where one gives no date, there is nothing to compare."""
    for end in ("start", "end"):
        x, y = a.get(end), b.get(end)
        if spec.is_date(x) and spec.is_date(y) and (x != y if len(x) == len(y) else x[:10] != y[:10]): return end


def date_clashes(events):
    """events: (release, row). The same event is the same title, in the same cycle and pathway, for some of the same nations."""
    groups = repeats(events, lambda e: (e[0].get("profession"), e[0].get("cycle"), e[1].get("pathway") or e[0].get("pathway"), plain(e[1].get("title"))) if has_value(e[1].get("title")) else None)
    for _, group in groups:
        for i, (ra, a) in enumerate(group):
            for rb, b in group[i + 1:]:
                nations = [set(r.get("appliesTo") or []) for r in (a, b)]
                if all(nations) and not nations[0] & nations[1]: continue
                if end := clash(a, b): yield ra, a, rb, b, end


def settled(rows, a, b, end):
    """True if a `conflicts` record names one of the two events, holds both dates, and says what was decided."""
    return any(row.get("subject") in (a.get("id"), b.get("id")) and row.get("field") == end and has_value(row.get("resolution")) and {a[end], b[end]} <= {str(v.get("value")) for v in spec.rows(row, "values")} for row in rows)


SETTLE = "A page would show both. Settle it, or add a record to conflicts[] with both dates and what was decided."


def conflicts(data):
    for row in spec.rows(data, "conflicts"):
        said = "; ".join(f"{v.get('value')} ({v.get('src')})" for v in spec.rows(row, "values"))
        done = has_value(row.get("resolution"))
        yield finding("note" if done else "warning", "conflict.declared", f"Sources disagree about {row.get('field')} of {row.get('subject')}: {said}." + (f" Settled: {row['resolution']}" if done else " Not settled."), "conflicts", row.get("id"), row.get("field"))
    for school in spec.rows(data, "schools"):
        for year, whole in sorted((school.get("firstPreferences") or {}).items()):
            if not isinstance(whole, dict): continue
            for name, part in (("", whole), ("primary ", whole.get("primary"))):
                part = part if isinstance(part, dict) else {}
                first, ratio, places = part.get("firstChoices"), part.get("ratio"), whole.get("programmes")
                if not all(map(spec.is_number, (first, ratio, places))) or places <= 0: continue
                if abs(first / places - ratio) > RATIO_SLACK:
                    yield finding("warning", "conflict.ratio", f"{school.get('name')} {year}: the published {name}ratio is {ratio}, but {first} ÷ {places} is {first / places:.2f}.", "schools", school.get("id"), f"firstPreferences.{year}")
    for _, a, _, b, end in date_clashes([(data["release"], r) for r in spec.rows(data, "timeline")]):
        if not settled(spec.rows(data, "conflicts"), a, b, end): yield finding("error", "conflict.date", f"“{a['title']}” has two dates for its {end}: {a[end]} ({a.get('src')}) and {b[end]} ({b.get('src')}). {SETTLE}", "timeline", b.get("id"), end)


def positions(data):
    """(table, record, point, name, nations, stated, region names) for every mapped place. `stated` is true when the place
    itself says which nation it is in. Otherwise the nations are those of the schools, schemes or options that use it."""
    index = {n: {r.get("id"): r for r in spec.rows(data, n)} for n in ("schools", "programmes", "schemes", "regions", "items")}
    used, areas = collections.defaultdict(set), collections.defaultdict(set)
    nation_of = lambda region: {"Wales": "Wales", "Northern Ireland": "Northern Ireland", "Scotland": "Scotland"}.get(region) or ("England" if region in spec.REGION_NAMES else None)
    for p in spec.rows(data, "programmes"):
        school = index["schools"].get(p.get("schoolId"), {})
        for x in spec.rows(p, "posts"): used[x.get("siteId")].add(school.get("nation"))
    for link in spec.rows(data, "schemePractices"):
        region = index["schemes"].get(link.get("schemeId"), {}).get("region")
        used[link.get("practiceId")].add(nation_of(region)); areas[link.get("practiceId")].add(region)
    for link in [*spec.rows(data, "itemSites"), *spec.rows(data, "rotations")]:
        region = index["regions"].get(index["items"].get(link.get("itemId"), {}).get("regionId"), {})
        used[link.get("siteId")].add(region.get("nation")); areas[link.get("siteId")].add(region.get("name"))
    for school in spec.rows(data, "schools"):
        for town in spec.rows(school, "towns"):
            if mapped(town): yield "schools.towns", school.get("id"), town, f"{school.get('name')}: {town.get('name')}", {school.get("nation")}, False, set(SCHOOL_REGIONS.get(school.get("key"), ()))
    for name in ("sites", "practices"):
        for row in spec.rows(data, name):
            if not mapped(row): continue
            region = index["regions"].get(row.get("regionId"), {})
            own = row.get("nation") or region.get("nation")
            yield name, row.get("id"), row, str(row.get("name")), {own} if own else used[row.get("id")], bool(own), {region["name"]} if region.get("name") else areas[row.get("id")]


def geography(data):
    land, unmarked = spec.country(data), collections.Counter()
    for table, record, p, name, nations, stated, regions in positions(data):
        lat, lng = p["lat"], p["lng"]
        if not has_value(p.get("precision")): unmarked[table] += 1
        if spec.swapped(land, lat, lng):
            yield finding("error", "geography.swapped", f"{name} is at {lat}, {lng}. The latitude and longitude look swapped.", table, record, "lat"); continue
        if not spec.in_country(land, lat, lng):
            yield finding("error", "geography.outside-country", f"{name} is at {lat}, {lng}, which is outside {land['name']}.", table, record, "lat"); continue
        if not stated and spec.nearby(land, lat, lng): continue   # Jersey, for one, is in no nation or region of the UK, and a school in England lists it
        # One user of a place can be across a border, so a place is only odd if it fits none of the nations that use it.
        boxes = [land["nations"].get(n) for n in nations]
        if boxes and all(boxes) and not any(spec.inside_any(b, lat, lng) for b in boxes):
            yield finding("error" if stated else "warning", "geography.outside-nation", f"{name} is at {lat}, {lng}, which is not in {' or '.join(sorted(nations))}.", table, record, "lat"); continue
        parts = [[r] if r in spec.REGIONS else list(spec.REGION_NAMES.get(r, ())) for r in regions]
        if parts and all(parts) and not any(spec.inside(spec.REGIONS[r], lat, lng) for part in parts for r in part):
            yield finding("warning", "conflict.region", f"{name} is at {lat}, {lng}, which is well outside {' and '.join(sorted(regions))}. The region boxes are rough, so check it by hand.", table, record, "lat")
    for table, n in unmarked.items():
        yield finding("note", "geography.no-precision", f"{n} mapped places in {table} do not say how exact the position is.", table, None, "precision")


FREE_TEXT = ("release", "timeline", "rules", "stages", "eligibility", "conflicts", "schemeFacts", "areaFacts")   # tables with no field for an address
POSTCODE = re.compile(r"\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b")


def addresses(data):
    """A full postcode in a table that has no place for one. It can be somebody's address, so a person looks."""
    for name in FREE_TEXT:
        for row in [data["release"]] if name == "release" else spec.rows(data, name):
            for field, value in row.items():
                if isinstance(value, str) and (m := POSTCODE.search(re.sub(r"https?://\S+", " ", value))): yield finding("warning", "text.postcode", f"{row.get('id')} has the postcode {m.group()} in its {field}. Check that it is not a person's address.", name, row.get("id"), field)


def pointed_at(value, skip=("sources",)):
    """Every source a record names, at any depth."""
    if isinstance(value, dict):
        for k, v in value.items():
            if k == "src" and isinstance(v, str): yield v
            elif k not in skip: yield from pointed_at(v, ())
    elif isinstance(value, list):
        for v in value: yield from pointed_at(v, ())


def moved_on(entry, sha):
    """True if the newest copy does not say what the copy with this fingerprint said. A page can carry a token that changes every
    time, so where both copies were read, their readable text is compared and not the files."""
    if entry["sha256"] == sha: return False
    was = next((c.get("content") for c in copies_in(entry) if c["sha256"] == sha), None)
    return not (was and was == entry.get("content"))


def report(release, review_items=None, registry=None, lock=None, today=None, held=False, stale_after=STALE_AFTER):
    """Everything worth knowing about one release, as plain data. The same input and date always give the same report.
    release is the whole file. registry is the `sources` part of sources.json, and is the committed one if not given.
    lock is sources.lock.json, used only to say that a page has changed since the release was made."""
    whole, data = release, spec.readable(release)
    registry, lock, today = SOURCES if registry is None else registry, lock or {}, datetime.date.fromisoformat(str(today or datetime.date.today()))
    head, sources, fictional = data["release"], data["sources"], data["release"].get("dataStatus") == "fictional"
    found = [*structure(whole), *duplicates(data), *conflicts(data), *geography(data), *addresses(data)]

    uses, ages = collections.Counter(pointed_at(data)), {}
    for source_id, source in sorted(sources.items()):
        meta = registry.get(source_id, {})
        seen = max((d[:10] for d in (source.get("retrieved"), source.get("verifiedOn")) if spec.is_date(d)), default=None)
        age = (today - datetime.date.fromisoformat(seen)).days if seen else None
        limit = meta.get("staleAfterDays") or stale_after
        ages[source_id] = {"readBy": "nobody" if fictional else "the research session" if meta.get("from") == "research" else "a person" if by_hand(source) else "the pipeline", "retrieved": source.get("retrieved"), "verifiedOn": source.get("verifiedOn"), "ageDays": age, "records": uses[source_id]}
        if by_hand(source): ages[source_id]["saved"] = False
        say = lambda severity, rule, message, field=None: found.append(finding(severity, rule, message, "sources", source_id, field))
        if not uses[source_id]: say("warning", "source.not-pointed-at", f"{source_id} is listed as a source, but no record points to it. Facts taken from it cannot be traced to it.")
        if fictional: continue
        if source_id not in registry: say("error", "source.not-registered", f"{source_id} is not in sources.json.")
        if age is None: say("warning", "source.no-date", f"{source_id} does not say when it was read.", "retrieved")
        elif age < 0: say("warning", "source.future-date", f"{source_id} says it was read on {seen}, which is after this report.", "retrieved")
        elif age > limit: say("warning", "source.stale", f"{source_id} was last read {age} days ago. The limit is {limit} days.", "verifiedOn" if by_hand(source) else "retrieved")
        if by_hand(source): say("note", "source.read-by-hand", f"{source_id} was not downloaded by the importer: {source['accessNote']}", "accessNote")
        elif lock.get(source_id, {}).get("sha256") and source.get("sha256") and moved_on(lock[source_id], source["sha256"]):
            say("warning", "source.newer-copy", f"{source_id} has been downloaded again since this release was made, and what it says was different.", "sha256")
        if by_hand(source) and lock.get(source_id): say("warning", "source.copy-to-compare", f"A copy of {source_id} was saved on {lock[source_id].get('retrieved')}. Somebody should check the release against it, and then the source can be dated and fingerprinted.", "accessNote")
        reuse = meta.get("reuse")
        if not held:
            if reuse == "hold": say("error", "licence.hold", f"{source_id} may not be published, but it is in a file that is.", "reuse")
            elif source_id in registry and reuse not in ("publish", "facts-and-links"): say("error", "licence.no-verdict", f"Nobody has recorded whether {source_id} may be reused.", "reuse")
    for source_id in sorted(set(uses) - set(sources)): found.append(finding("error", "source.not-listed", f"{uses[source_id]} records point to {source_id}, which this release does not list.", "sources", source_id))

    by_reuse, by_licence = collections.Counter(), collections.Counter()
    for source_id, n in uses.items():
        by_reuse["own work" if fictional else registry.get(source_id, {}).get("reuse") or "no verdict"] += n
        by_licence[sources.get(source_id, {}).get("licence") or "not stated"] += n

    kinds = collections.Counter()
    for item in review_items or []:
        kinds[item["kind"]] += 1
        severity = item.get("severity") or ("warning" if item["kind"] == "conflict" else "note")
        found.append(finding(severity, item.get("rule") or f"review.{item['kind']}", f"{item['subject']}: {item['detail']}", None, item.get("record_id"), item.get("field")))

    found.sort(key=lambda f: (SEVERITY.index(f["severity"]), f["rule"], f["table"] or "", str(f["record"] or ""), f["field"] or "", f["message"]))
    rules = collections.Counter(f["rule"] for f in found)
    return {
        "report": 1, "generated": today.isoformat(), "release": {k: head.get(k) for k in ("id", "profession", "cycle", "title", "dataStatus")},
        "counts": {name: len(rows) for name, _, rows in tables(data)}, "completeness": completeness(data),
        **{section: {rule: rules[rule] for rule in names} for section, names in RULES.items()},
        "sources": {"staleAfterDays": stale_after, "list": ages}, "licence": {"recordsByReuse": dict(sorted(by_reuse.items())), "recordsByLicence": dict(sorted(by_licence.items()))},
        "review": dict(sorted(kinds.items())), "severity": {s: sum(f["severity"] == s for f in found) for s in SEVERITY}, "findings": found,
    }


# Names from a common list, which releases are expected to repeat. The rest describe one real thing each.
COMMON = ("rules", "pathways", "regions", "specialties", "employers", "stages")


def slot_of(head):
    """What a release is a list of. Without a slot, it is what its id says after the year, as the database reads it."""
    return head.get("slot") or f"{head.get('pathway')}:{head.get('cycle')}:{str(head.get('id')).partition('-' + str(head.get('cycle')) + '-')[2] or head.get('id')}"


def replaces(new, old, published):
    """True if `new` takes the place of `old`. Saying so is not enough: it must be the same list (a new one that names no slot takes the
    old one's, as in the database), and they may not both be published, because then nothing has been replaced and a page shows both."""
    return (new.get("supersedes") == old.get("id") and all(new.get(k) == old.get(k) for k in ("profession", "pathway", "cycle"))
            and (not new.get("slot") or new["slot"] == slot_of(old)) and not {new.get("id"), old.get("id")} <= set(published))


def between(releases, registry=None, today=None, published=()):
    """published: the ids of the releases in pathways/data/. What can only be seen by comparing releases: one id in two of them, one event with two dates, and registered
    sources that nothing uses. Two professions never share a catalogue, so they are never compared with each other."""
    registry, found, homes = SOURCES if registry is None else registry, [], collections.defaultdict(list)
    today, releases = datetime.date.fromisoformat(str(today or datetime.date.today())), [spec.readable(r) for r in releases]
    for data in releases:
        head = data["release"]
        for name, table in spec.TABLES.items():
            for row in spec.rows(data, name):
                if "id" in table.fields and has_value(row.get("id")): homes[head.get("profession"), "" if table.shared else name, row["id"]].append((head, name, row))
    replaced = lambda a, b: replaces(a, b, published) or replaces(b, a, published)
    heads = {d["release"].get("id"): d["release"] for d in releases}
    for head in heads.values():
        old = heads.get(head.get("supersedes"))
        if not old: continue
        if replaces(head, old, published): found.append(finding("note", "release.replaces", f"{head['id']} takes the place of {old['id']}, so the two were not compared. {old['id']} must be withdrawn when it is published.", "release", head["id"], "supersedes"))
        else: found.append(finding("error", "release.replaces", f"{head['id']} says it takes the place of {old['id']}, but " + ("both are published." if {head["id"], old["id"]} <= set(published) else "they are not the same list."), "release", head["id"], "supersedes"))
    for (_, _, key), group in homes.items():
        for i, (ra, name, a) in enumerate(group):
            for rb, other, b in group[i + 1:]:
                if ra.get("id") == rb.get("id") or replaced(ra, rb): continue
                same = name == other and a == b
                severity = "note" if same else "warning" if name in COMMON and name == other else "error"
                found.append(finding(severity, "duplicate.across-releases", f"{key} is in {ra.get('id')} and in {rb.get('id')}, " + ("and is the same in both." if same else "and is not the same. The pages would keep only one."), other, key, "id"))
    for ra, a, rb, b, end in date_clashes([(d["release"], r) for d in releases for r in spec.rows(d, "timeline")]):
        if ra.get("id") != rb.get("id") and not replaced(ra, rb) and not settled([c for d in releases if d["release"].get("id") in (ra.get("id"), rb.get("id")) for c in spec.rows(d, "conflicts")], a, b, end):
            found.append(finding("error", "conflict.date", f"“{a['title']}” has two dates for its {end}: {a[end]} in {ra.get('id')} and {b[end]} in {rb.get('id')}. {SETTLE}", "timeline", b.get("id"), end))
    for key, group in repeats([d["release"] for d in releases], lambda r: r.get("id")): found.append(finding("error", "duplicate.release", f"{len(group)} files hold a release called {key}.", "release", key, "id"))
    used = {s for data in releases for s in pointed_at(data)}
    listed = {s for data in releases for s in data["sources"]}
    for source_id in sorted(set(registry) - used - listed):
        held = " It may not be published, so this is expected unless held releases were included." if registry[source_id].get("reuse") == "hold" else ""
        found.append(finding("note", "source.not-used", f"{source_id} is registered, but no record in these releases points to it.{held}", "sources", source_id))
    found.sort(key=lambda f: (SEVERITY.index(f["severity"]), f["rule"], str(f["record"]), f["message"]))
    return {"report": 1, "generated": today.isoformat(), "releases": sorted(str(d["release"].get("id")) for d in releases), "severity": {s: sum(f["severity"] == s for f in found) for s in SEVERITY}, "findings": found}


def against_research(releases, today=None):
    """The report on the published dates and the research tables, or None if these releases hold none of the dates that are compared."""
    if not any(r.get("id") in crosscheck.EVENTS for d in releases for r in spec.rows(d, "timeline")): return None
    found = crosscheck.compare([spec.readable(d) for d in releases])
    found["findings"].sort(key=lambda f: (SEVERITY.index(f["severity"]), f["rule"], str(f["record"]), f["message"]))
    return {"report": 1, "generated": str(today or datetime.date.today()), "checked": found["checked"], "counts": found["counts"], "severity": {s: sum(f["severity"] == s for f in found["findings"]) for s in SEVERITY}, "findings": found["findings"]}


def readme(reports, across, research=None):
    """The summary a person reads. Made only from the reports, so it can be checked against them."""
    cell = lambda text: str(text).replace("|", "/").replace("\n", " ")
    many = lambda n, word: f"{n:,} {word}{'' if n == 1 else 's'}"
    out = ["# Data quality reports", "", f"Generated on {max(r['generated'] for r in [across, *reports])} by `python3 scripts/pathways/ingest/quality.py --write`. Do not edit by hand.", "",
           "Each release has a full report beside this file. A gap is something the source did not say, or something not taken from it. It is never counted as zero, and never counted against an option.", "",
           "- **Error**: the release must not be used until this is put right.", "- **Warning**: a person should look.", "- **Note**: worth knowing. Nothing to do.", "",
           "| Release | About | Status | Errors | Warnings | Notes |", "| --- | --- | --- | --- | --- | --- |"]
    out += [f"| `{r['release']['id']}` | {cell(r['release']['title'])} | {r['release']['dataStatus']} | {r['severity']['error']} | {r['severity']['warning']} | {r['severity']['note']} |" for r in reports]
    for r in reports:
        out += ["", f"## {cell(r['release']['title'])}", "", f"`{r['release']['id']}`, {r['release']['profession']}, cycle {r['release']['cycle']}. Checked on {r['generated']}.", "", "| Holds | Records |", "| --- | --- |"]
        out += [f"| {name} | {n:,} |" for name, n in r["counts"].items()]
        gaps = [(t, f, r["completeness"][t][f]) for t, fields in MATTERS.items() for f in fields if f in r["completeness"].get(t, {})]
        if gaps:
            out += ["", "| Field | Given | Missing |", "| --- | --- | --- |"]
            out += [f"| {t}: {NAMES[f]} | {c['have']:,} of {c['have'] + c['missing']:,} | {c['missing']:,} |" for t, f, c in gaps]
        out += ["", "| Records by reuse | Records by licence |", "| --- | --- |", f"| {', '.join(f'{k}: {n:,}' for k, n in r['licence']['recordsByReuse'].items()) or 'none'} | {', '.join(f'{k}: {n:,}' for k, n in r['licence']['recordsByLicence'].items()) or 'none'} |"]
        ages, listed = [s["ageDays"] for s in r["sources"]["list"].values() if s["ageDays"] is not None], r["sources"]["list"].values()
        if r["release"]["dataStatus"] == "fictional": out += ["", "Made-up data, so there is no outside source to date."]
        else:
            hand, session = sum(s.get("saved") is False for s in listed), sum(s["readBy"] == "the research session" for s in listed)
            out += ["", f"{many(len(listed), 'source')}. " + (f"The oldest was last read {many(max(ages), 'day')} before this report, the newest {many(min(ages), 'day')}. " if ages else "None says when it was read. ") + f"Read by the research session and not by the importer: {session}. Read with no copy kept: {hand}. Not dated: {len(listed) - len(ages)}."]
        out += table_of(r["findings"])
    out += ["", "## Between releases", "", f"Compared {len(across['releases'])} releases on {across['generated']}: the same id twice, the same event with two dates, and registered sources that nothing uses.", *table_of(across["findings"])]
    if research:
        c = research["counts"]
        out += ["", "## Dates set against the research", "", f"The research session collected the same dates separately, and read the official pages again on {research['checked']}. Comparisons made: {c['datesCompared']}. The same: {c['same']}. Different: {c['different']}. "
                f"Research events with no date printed at the source: {c['notPrintedAtSource']}. Research events for this cycle that were not compared: {c['researchEventsNotCompared']}. They are in no release, or only in a staging release made from the same research.", *table_of(research["findings"])]
    return "\n".join(out) + "\n"


def table_of(findings):
    """One line for each rule, with an example. The full list is in the JSON file."""
    if not findings: return ["", "No findings."]
    groups = collections.OrderedDict()
    for f in findings: groups.setdefault((f["severity"], f["rule"]), []).append(f["message"].replace("|", "/").replace("\n", " "))
    return ["", "| Finding | Severity | How many | First one |", "| --- | --- | --- | --- |", *(f"| {rule} | {severity} | {len(m)} | {m[0] if len(m[0]) <= 220 else m[0][:217].rstrip() + '...'} |" for (severity, rule), m in groups.items())]


def review_for(path, release_id):
    """What the builder asked a person to look at. Staging holds only releases, so its list is kept beside the reports."""
    if path.parent == STAGING: beside = report_path(release_id, "review"); return json.loads(beside.read_text("utf-8")) if beside.exists() else []
    beside = path.parent / "review.json"
    return json.loads(beside.read_text("utf-8")).get(release_id, []) if beside.exists() else []


def everything(files=None, today=None, stale_after=STALE_AFTER):
    """[(path, release, report)] for these files, or for every release there is."""
    from validate import release_files
    out, lock = [], load_lock()
    for path in map(lambda p: Path(p).resolve(), files or release_files(DATA, STAGING, HELD)):
        data = read_json(path)
        items = review_for(path, str(data.get("release", {}).get("id"))) if path.parent in (DATA, STAGING, HELD) else []
        out.append((path, data, report(data, items, SOURCES, lock, today, held=path.parent == HELD.resolve(), stale_after=stale_after)))
    return out


def in_public(done): return {str(d.get("release", {}).get("id")) for path, d, _ in done if path.parent == DATA.resolve()}


def outputs(done, today=None):
    """{path: content} of every file --write would save. Held releases go to the git-ignored folder, on their own."""
    out = {}
    for held, folder in ((False, REPORTS), (True, HELD / "reports")):
        part = [(d, r) for path, d, r in done if (path.parent == HELD.resolve()) == held]
        if not part: continue
        across = between([d for _, d, _ in done] if held else [d for d, _ in part], SOURCES, today, in_public(done))
        out |= {report_path(r["release"]["id"], "quality", folder): r for _, r in part}
        out[folder / "between-releases.json"] = across
        research = None if held else against_research([d for d, _ in part], today)
        if research: out[folder / "research-checks.json"] = research
        out[folder / "README.md"] = readme([r for _, r in part], across, research)
    return out


def write_sidecars(lineages=(), today=None, stale_after=STALE_AFTER):
    """Save every report, and each builder's lineage: (release id, held, Lineage). Nothing in pathways/data/ that is
    published is touched. Returns what was saved."""
    saved = [line.write(release_id, HELD / "reports" if held else REPORTS) for release_id, held, line in lineages]
    for path, content in outputs(everything(today=today, stale_after=stale_after), today).items():
        if isinstance(content, str): path.parent.mkdir(parents=True, exist_ok=True); path.write_text(content, "utf-8")
        else: dump(path, content)
        saved.append(path)
    return [p.relative_to(ROOT).as_posix() if p.is_relative_to(ROOT) else str(p) for p in saved]


def main(args):
    option = lambda name: next((a.split("=", 1)[1] for a in args if a.startswith(f"--{name}=")), None)
    files, today, stale_after = [a for a in args if not a.startswith("--")], option("today") or datetime.date.today().isoformat(), int(option("stale-after") or STALE_AFTER)
    if "--write" in args and files: print("--write covers every release, so that the summary is complete. Leave the file names out."); return 2
    done = everything(files, today, stale_after)
    across = between([d for _, d, _ in done], SOURCES, today, in_public(done)) if not files or len(files) > 1 else None
    research = against_research([d for _, d, _ in done], today)
    for title, result in [(r["release"]["id"], r) for *_, r in done] + ([("between releases", across)] if across else []) + ([("dates set against the research", research)] if research else []):
        print(f"{title}: " + ", ".join(f"{n} {s}{'' if n == 1 else 's'}" for s, n in result["severity"].items()))
        for f in result["findings"]:
            if f["severity"] != "note": print(f"  {f['severity']:7} {f['rule']}: {f['message']}")
    if "--write" in args:
        for path in write_sidecars(today=today, stale_after=stale_after): print("Wrote", path)
    failed = any(r["severity"]["error"] for r in [*(r for *_, r in done), *([across] if across else [])])
    return 1 if "--check" in args and failed or not done else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
