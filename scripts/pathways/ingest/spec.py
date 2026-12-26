"""One description of every table a release can hold. The checker (validate.py), the quality report (quality.py) and the
comparison (diff_release.py) all read it, so a new table or field is described once, here.

A field that is not described is allowed, because additions must not break older files, but the quality report names it.
"""
import datetime, re

DATE = re.compile(r"20\d\d-\d\d-\d\d(T\d\d:\d\d)?\Z")
ID_FORM = re.compile(r"[A-Za-z0-9][A-Za-z0-9:/._-]*\Z")   # ids go in addresses and are typed into code, so no spaces and no odd signs
PREFIX = {"pharmacy": "pha:", "medicine": "med:", "dentistry": "den:"}   # of every id that shares the one namespace, apart from the short names of the pathways
TRI = ("yes", "no", "see-page")
STATUS = ("confirmed", "provisional", "historical", "fictional")

# Rough boxes, drawn generously by hand: (south, north, west, east). They exist to catch a wrong place, a swapped pair or
# a same-named town, and to make a person look. A box is not a border, so a point inside one proves nothing.
# England takes four, because one box round Cornwall and Northumberland would also hold Dublin, and one round Kent and Norfolk would hold Calais.
# nearby: places outside the UK that a UK foundation school still lists.
COUNTRIES = {"GB": {"name": "the UK", "box": (49.8, 61, -8.3, 1.9), "nations": {
    "England": ((49.8, 51.3, -6.6, -1.9), (50.5, 51.3, -2.0, 1.5), (51.2, 55.9, -3.8, 1.5), (51.8, 53.1, 1.4, 1.8)), "Scotland": ((54.6, 61, -8.3, -0.6),), "Wales": ((51.3, 53.5, -5.5, -2.6),), "Northern Ireland": ((54.0, 55.4, -8.3, -5.3),)},
    "nearby": {"Jersey": ((49.1, 49.3, -2.3, -1.95),), "Guernsey": ((49.4, 49.8, -2.75, -2.1),), "Isle of Man": ((54.0, 54.45, -4.9, -4.25),)}}}
REGIONS = {"North East": (54.4, 55.9, -2.8, -0.7), "North West": (52.9, 55.3, -3.8, -1.8), "Yorkshire and the Humber": (53.2, 54.7, -2.7, 0.3), "East Midlands": (51.9, 53.7, -2.2, 0.5),
           "West Midlands": (51.7, 53.3, -3.3, -1.1), "Eastern": (51.4, 53.1, -0.9, 1.9), "London": (51.2, 51.8, -0.6, 0.4), "South East": (50.5, 52.3, -2.1, 1.6), "South West": (49.8, 52.2, -6.6, -1.4)}
# Names used by the releases that mean one or more of the regions above.
REGION_NAMES = {**{k: (k,) for k in REGIONS}, "East of England": ("Eastern",), "Kent, Surrey and Sussex": ("South East", "London"), "Thames Valley and Wessex": ("South East", "South West")}

# How many placements a programme holds. A profession that is not listed has no such rule, so none is applied to it.
POSTS = {"medicine": (6, 9)}


class Field:
    """kind: id, text, whole, number, flag, date, list, words (a list of texts) or object. Optional unless `required`.
    null: may be written as null, which the first releases do. New tables leave the field out instead.
    link: the table the value must be found in. anywhere: that record may be in another release of the same profession."""

    def __init__(self, kind="text", required=False, null=False, allowed=None, low=None, high=None, above=None, link=None, anywhere=False, short=False):
        self.kind, self.required, self.null, self.allowed, self.low, self.high = kind, required, null, allowed, low, high
        self.above = above   # must be more than this, where nought would only mean "not known"
        self.link, self.anywhere, self.short = link, anywhere, short   # short: the message names the problem without the value


class Table:
    """shared: ids share one namespace, because the pages look these records up by id alone.
    strict: an additive table, where a gap must be left out and never filled with a blank or "unknown".
    professions: the only ones that may use the table. nested: tables inside a field of each record.
    one_of: two fields of which a record must have exactly one, as a sum of money must be for one option or for a pathway."""

    def __init__(self, fields, shared=False, strict=False, professions=None, nested=None, label="id", one_of=()):
        self.fields, self.shared, self.strict, self.professions, self.nested, self.label, self.one_of = fields, shared, strict, professions, nested or {}, label, one_of


def need(kind="text", **more): return Field(kind, required=True, **more)
def may(kind="text", **more): return Field(kind, **more)


ID, SRC = need("id"), need()
POINT = {"lat": may("number"), "lng": may("number")}
BASIS = ("stated", "employer", "unknown")

RELEASE = {"id": need("id"), "profession": need(allowed=("pharmacy", "medicine", "dentistry")), "pathway": need(), "cycle": need(), "title": need(), "dataStatus": need(),
           "scope": may(), "published": may("date"), "schemesFrom": may(), "country": may(allowed=tuple(COUNTRIES)), "entryYear": may("whole", low=2000, high=2100), "supersedes": may(null=True), "slot": may()}
SOURCE = {"title": need(), "publisher": need(), "url": need(), "cycle": need(), "licence": need(), "retrieved": may("date", null=True), "sha256": may(null=True),
          "reuse": may(allowed=("publish", "facts-and-links", "hold")), "licenceUrl": may(), "attribution": may(), "verifiedOn": may("date"), "verifiedBy": may(), "firstRetrieved": may("date"), "accessNote": may()}

TABLES = {
    "timeline": Table({"id": ID, "title": need(), "start": may("date", null=True), "end": may("date", null=True), "stage": need(), "appliesTo": need("words"),
                       "status": need(allowed=("confirmed", "subject-to-change")), "pathway": may(link="pathways", anywhere=True), "note": may(), "isDeadline": may("flag"), "src": SRC}, shared=True),
    "rules": Table({"id": ID, "text": need(), "pathway": may(link="pathways", anywhere=True), "src": SRC}),
    "schools": Table({"id": ID, "key": need(), "name": need(), "nation": need(), "stages": need("words"), "towns": need("list"), "medicalSchools": may("words"), "bothYearsKnown": may(allowed=TRI),
                      "sameLocation": may(allowed=("yes", "varies", "no")), "linksKeptTo": may(allowed=("programme", "group", "school", "none", "unknown")), "f2Abroad": may(allowed=TRI),
                      "priorityProgrammes": may(allowed=TRI), "firstPreferences": may("object"), "url": may(null=True), "src": SRC}, shared=True, professions=("medicine",),
                     nested={"towns": Table({"name": need(), **POINT, "precision": may()}, label="name")}),
    "groups": Table({"id": ID, "schoolId": need(link="schools", anywhere=True), "name": need(), "area": may(), "programmeCount": need("whole", low=0), "src": SRC}, shared=True, professions=("medicine",)),
    "programmes": Table({"id": ID, "code": need(), "schoolId": need(link="schools", anywhere=True), "groupId": need(link="groups", short=True), "kind": may(), "places": may("whole", low=0),
                         "posts": need("list"), "src": SRC}, shared=True, professions=("medicine",),
                        nested={"posts": Table({"year": need("whole", low=1), "order": need("whole", low=1), "specialty": may(null=True), "also": may("words"), "title": may(null=True), "employer": may(null=True),
                                                "siteId": may(null=True, link="sites"), "siteBasis": need(allowed=BASIS)}, label=None)}),
    "sites": Table({"id": ID, "name": need(), "postcode": may(), **POINT, "precision": need(allowed=("postcode", "town", "district", "unmapped", "fictional")), "nation": may(),
                    "regionId": may(link="regions"), "employerId": may(link="employers"), "originalId": may(), "src": SRC}, shared=True),
    "pathways": Table({"id": ID, "name": need(), "short": need(), "nations": need("words"), "length": may(), "lengthMonths": may("whole", low=1), "how": may(), "src": SRC}, shared=True),
    "schemes": Table({"id": ID, "name": need(), "region": need(), "regionKey": may(), "kind": need(), "kindLabel": may(), "pathway": may(link="pathways", anywhere=True), "months": need("whole", low=1),
                      "history": may("object"), "inLatest": need("flag"), "originalId": may(), "src": SRC}, shared=True, professions=("dentistry",)),
    "practices": Table({"id": ID, "name": need(), "postcode": may(), "facilities": may("words"), "topics": may("words"), "surgeries": may("whole", low=1), **POINT,
                        "precision": need(allowed=("postcode", "town", "district", "unmapped", "fictional")), "originalId": may(), "src": SRC}, shared=True, professions=("dentistry",)),
    "schemePractices": Table({"schemeId": need(link="schemes", anywhere=True), "practiceId": need(link="practices", short=True), "cycle": need(), "status": need(), "note": may(null=True),
                              "posts": may("whole", low=0), "src": SRC}, professions=("dentistry",), label="practiceId"),
    # Additions for every profession. See "Release file additions" in docs/expansion/07-platform-design.md.
    "stages": Table({"id": ID, "pathway": need(link="pathways", anywhere=True), "order": need("whole", low=1), "label": need(), "decidedBy": may(), "note": may(), "src": SRC}, strict=True),
    "regions": Table({"id": ID, "name": need(), "kind": need(allowed=("nation", "region", "area")), "nation": need(), "parent": may(link="regions"), "src": SRC}, strict=True),
    "specialties": Table({"id": ID, "name": need(), "family": may()}, strict=True),
    "employers": Table({"id": ID, "name": need(), "kind": may(), "originalId": may(), "src": SRC}, strict=True),
    "items": Table({"id": ID, "kind": need(), "title": need(), "originalId": may(), "regionId": may(link="regions"), "employerId": may(link="employers"),
                    "places": may("whole", low=0), "startDate": may("date"), "details": may("object"), "src": SRC}, shared=True, strict=True),
    "rotations": Table({"itemId": need(link="items"), "order": need("whole", low=1), "setting": need(), "weeks": may("number", above=0), "siteId": may(link="sites"), "siteBasis": need(allowed=BASIS)}, strict=True, label="itemId"),
    "itemSites": Table({"itemId": need(link="items"), "siteId": need(link="sites"), "order": may("whole", low=1)}, strict=True, label="itemId"),
    "compensation": Table({"id": ID, "itemId": may(link="items"), "pathway": may(link="pathways", anywhere=True), "basis": need(allowed=("salary", "hourly", "scale")), "amount": need("number", above=0),
                           "amountMax": may("number", above=0), "currency": need(allowed=("GBP",)), "period": need(allowed=("year", "hour")), "payYear": may(), "note": may(), "src": SRC}, strict=True, one_of=("itemId", "pathway")),
    "hours": Table({"itemId": need(link="items"), "weekly": need("number", above=0, high=168), "pattern": may(), "note": may(), "src": SRC}, strict=True, label="itemId"),
    "eligibility": Table({"id": ID, "itemId": may(link="items"), "pathway": may(link="pathways", anywhere=True), "rule": need(), "value": need(allowed=("yes", "no", "unknown", "text")), "text": may(), "src": SRC}, strict=True),
    "conflicts": Table({"id": ID, "subject": need(), "field": need(), "values": need("list"), "resolution": may(), "note": may()}, strict=True,
                       nested={"values": Table({"value": Field("any", required=True), "src": SRC}, label=None)}),
    # What was said about a scheme in one past year. It is history, so the year is always given and it never changes the scheme itself.
    "schemeFacts": Table({"id": ID, "schemeId": need(link="schemes", anywhere=True), "year": need(), "publishedName": may(), "type": may(), "statedPlaces": may("whole", above=0), "studyDay": may(),
                          "allocationMethod": may(), "processYear": may(), "src": SRC}, strict=True, professions=("dentistry",)),   # publishedName: only the title a person has read in the document itself
    # Average rent, in pounds a month, for the area round a place and not for the place itself. key: the `key` of a foundation school, or the region of a
    # dental scheme. match is the wording of whoever matched the place to an area, and matchKind sorts it into four, because pages must word each one
    # differently. areaName is the area the figure covers. Where no area was matched it repeats the place, and there is no figure and no month.
    "areaFacts": Table({"id": ID, "subject": need(allowed=("school", "region")), "key": need(), "town": may(), "areaName": need(), "match": need(), "matchKind": need(allowed=("firm", "approximate", "not-matched", "no-position")),
                        "areaType": may(), "areaCode": may(), "period": may(), "rentAll": may("number", above=0), "rentOneBed": may("number", above=0), "rentTwoBed": may("number", above=0), "annualChangePct": may("number"), "src": SRC}, strict=True),
}
# Top-level keys that are not tables. The two label lists come with the South West practices.
OTHER_KEYS = ("schemaVersion", "release", "sources", "facilityLabels", "topicLabels")

FILLERS = {"unknown", "n/a", "na", "n/k", "nk", "tbc", "tba", "none", "nil", "null", "-", "--", "–", "—", "?", "...", "…", "not known", "not published", "not stated", "not given", "not available", "not applicable", "unspecified",
           "to be confirmed", "to be announced"}
WORDS = {"id": "text", "text": "text", "whole": "a whole number", "number": "a number", "flag": "true or false", "date": "a date", "list": "a list", "words": "a list of texts", "object": "an object"}


def blank(value):
    """True for a value that says nothing. Zero and false say something."""
    return value is None or isinstance(value, str) and not value.strip()


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value == value and abs(value) != float("inf")


def is_date(value):
    """A real UK day, or a day and time. In the hour the clocks skip in March and the one that comes twice in October, a time
    does not say when it is, and the database refuses it too."""
    if not (isinstance(value, str) and DATE.match(value)): return False
    try: when = datetime.datetime.fromisoformat(value)
    except ValueError: return False
    return not (len(value) > 10 and when.month in (3, 10) and when.isoweekday() == 7 and when.day >= 25 and when.hour == 1)


def backwards(start, end):
    """True if the end is before the start. The times are compared only when both are given."""
    if not (is_date(start) and is_date(end)): return False
    return end < start if len(start) == len(end) else end[:10] < start[:10]


def right_kind(kind, value):
    if kind == "any": return True
    if kind in ("id", "text", "date"): return isinstance(value, str)
    if kind == "whole": return isinstance(value, int) and not isinstance(value, bool)
    if kind == "number": return is_number(value)
    if kind == "flag": return isinstance(value, bool)
    if kind == "words": return isinstance(value, list) and all(isinstance(v, str) for v in value)
    return isinstance(value, list if kind == "list" else dict)


def rows(data, name):
    """The records of a table that can be read. Anything else in the list is reported by problems()."""
    found = data.get(name)
    return [r for r in found if isinstance(r, dict)] if isinstance(found, list) else []


def readable(data):
    """A copy without the values that are the wrong kind, so that later checks can read it safely. problems() reports them."""
    def tidy(fields, row, nested=None):
        out = {k: v for k, v in row.items() if k not in fields or v is None or right_kind(fields[k].kind, v)}
        for inner, part in (nested or {}).items():
            if inner in out: out[inner] = [tidy(part.fields, r) for r in rows(row, inner)]
        return out
    release, sources = data.get("release"), data.get("sources")
    return {**data, "release": tidy(RELEASE, release if isinstance(release, dict) else {}),
            "sources": {k: tidy(SOURCE, v) for k, v in sources.items() if isinstance(v, dict)} if isinstance(sources, dict) else {},
            **{name: [tidy(table.fields, r, table.nested) for r in rows(data, name)] for name, table in TABLES.items() if name in data}}


def label_of(name, table, row, index):
    return str(row.get(table.label) or f"{name} record {index + 1}") if table.label else f"{name} {index + 1}"


def row_problems(label, fields, row, strict=False):
    """(field, message) for every field that is missing, blank, of the wrong kind or outside what is allowed."""
    for name, field in fields.items():
        value = row.get(name)
        if blank(value):
            if field.required: yield name, f"{label}: no source" if name == "src" else f"{label}: no {name}"
            elif strict and name in row and not field.null: yield name, f"{label}: {name} is blank; leave it out"
            elif not strict and name in row and value is None and not field.null: yield name, f"{label}: {name} is empty; leave it out"
        elif not right_kind(field.kind, value): yield name, f"{label}: {name} should be {WORDS[field.kind]}"
        elif field.kind == "id" and not ID_FORM.match(value): yield name, f"{label}: {name} may hold only letters, digits and : / . _ -"
        elif field.kind == "date" and not is_date(value): yield name, f"{label}: bad date {value}"
        elif field.allowed and value not in field.allowed: yield name, f"{label}: unknown {name} {value}"
        elif field.low is not None and value < field.low or field.high is not None and value > field.high or field.above is not None and value <= field.above: yield name, f"{label}: {name} cannot be {value}"
        elif strict and name != "value" and field.kind == "text" and not field.allowed and value.strip().lower() in FILLERS: yield name, f"{label}: {name} is “{value}”; leave out what is not known"


def problems(data):
    """(table, record id, field, message) for every record that does not match its description."""
    for name, table in TABLES.items():
        found = data.get(name)
        if found is None: continue
        if not isinstance(found, list):
            yield name, None, None, f"{name}: should be a list"; continue
        for index, row in enumerate(found):
            if not isinstance(row, dict):
                yield name, None, None, f"{name} record {index + 1}: not a record"; continue
            label = label_of(name, table, row, index)
            for field, message in row_problems(label, table.fields, row, table.strict): yield name, row.get("id"), field, message
            if table.one_of and (given := sum(not blank(row.get(f)) for f in table.one_of)) != 1:
                yield name, row.get("id"), table.one_of[0], f"{label}: " + ("is for one option or for a pathway, not both" if given else "says neither which option nor which pathway it is for")
            for inner, part in table.nested.items():
                inside = row.get(inner)
                for n, piece in enumerate(inside if isinstance(inside, list) else []):
                    if not isinstance(piece, dict):
                        yield name, row.get("id"), inner, f"{label}: {inner} {n + 1} is not a record"; continue
                    for field, message in row_problems(f"{label}: {label_of(inner, part, piece, n)}", part.fields, piece): yield name, row.get("id"), f"{inner}.{field}", message


def inside(box, lat, lng):
    south, north, west, east = box
    return south < lat < north and west < lng < east


def inside_any(boxes, lat, lng): return any(inside(box, lat, lng) for box in boxes)


def nearby(land, lat, lng): return any(inside_any(boxes, lat, lng) for boxes in land["nearby"].values())


def in_country(land, lat, lng):
    """In one of its nations, or in one of the places nearby. The one large box round a country also holds parts of others."""
    return nearby(land, lat, lng) or any(inside_any(boxes, lat, lng) for boxes in land["nations"].values())


def swapped(land, lat, lng):
    return not in_country(land, lat, lng) and in_country(land, lng, lat)


def country(data):
    release = data.get("release")
    return COUNTRIES.get((release if isinstance(release, dict) else {}).get("country") or "GB", COUNTRIES["GB"])
