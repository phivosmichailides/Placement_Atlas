"""Coordinates from postcodes.io (ONS and Ordnance Survey open data). Only public postcodes and town names are sent."""
import concurrent.futures, json, sys, unicodedata, urllib.parse, urllib.request
from common import DATA, RAW, dump

CACHE = RAW / "geo.json"
API = "https://api.postcodes.io"
AGENT = {"User-Agent": "PlacementAtlasSourceCheck/1.0", "Content-Type": "application/json"}
_cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {"postcodes": {}, "places": {}}


def _get(url, body=None):
    data = json.dumps(body).encode() if body else None
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=AGENT), timeout=30) as response:
        return json.load(response)["result"]


def postcodes(codes):
    todo = [c for c in sorted(set(codes)) if c not in _cache["postcodes"]]
    for i in range(0, len(todo), 100):
        for row in _get(f"{API}/postcodes", {"postcodes": todo[i:i + 100]}):
            hit = row["result"]
            _cache["postcodes"][row["query"]] = {"lat": round(hit["latitude"], 5), "lng": round(hit["longitude"], 5)} if hit else None
    if todo:
        dump(CACHE, _cache)
    return {c: _cache["postcodes"].get(c) for c in codes}


# Where the official page and the gazetteer use different names.
ALIASES = {"Brighton": "Brighton and Hove", "Hull": "Kingston upon Hull", "Sutton Coldfield": "Royal Sutton Coldfield", "White Haven": "Whitehaven",
           "Livingstone": "Livingston", "St Helen’s": "St Helens", "St. Helen’s": "St Helens", "Newcastle": "Newcastle upon Tyne",
           "Barrow": "Barrow-in-Furness", "Southend": "Southend-on-Sea", "Kingston": "Kingston upon Thames", "Richmond": "Richmond upon Thames"}
# Not in the gazetteer under a name we can match, so these use the middle of their postcode district.
DISTRICTS = {"Belvedere": "DA17", "Cwmbran": "NP44", "Tooting": "SW17", "Sutton": "SM1", "St. Leonards-on-Sea": "TN38"}
# The official page says which one it means: "Llandough (near Penarth)", "Ynysmaerdy (near Pontyclun)".
NEAR = {"Llandough": "Penarth", "Ynysmaerdy": "Pontyclun"}
# Areas that share a name with a small place somewhere else.
AREAS = {"Airedale", "Isle of Wight", "Newham"}
# Regions each school covers, the main one first. A same-named place anywhere else is never used.
REGIONS = {"east-of-england": ["Eastern"], "kent-surrey-and-sussex": ["South East", "London"], "leicestershire-northamptonshire-and-rutland": ["East Midlands"],
           "london": ["London", "Eastern", "South East"], "north-west-of-england": ["North West"], "northern": ["North East", "North West", "Yorkshire and the Humber"],
           "oxford-thames-valley": ["South East"], "peninsula": ["South West"], "scotland": ["Scotland"], "severn": ["South West"], "trent": ["East Midlands"],
           "wales": ["Wales"], "wessex": ["South West", "South East"], "west-midlands-central": ["West Midlands"], "west-midlands-north": ["West Midlands"],
           "west-midlands-south": ["West Midlands"], "yorkshire-and-humber": ["Yorkshire and the Humber"]}
# The gazetteer covers Great Britain only. Northern Ireland towns use the middle of their postcode
# district, or a central postcode where the district is large: the town hall in Newry, and central buildings in the others.
NI_DISTRICTS = {"Antrim": "BT41 4DN", "Belfast": "BT1", "Coleraine": "BT52", "Craigavon": "BT65", "Downpatrick": "BT30", "Dundonald": "BT16",
                "Enniskillen": "BT74", "Lisburn": "BT27 4RL", "Londonderry": "BT48", "Newry": "BT35 6HR", "Omagh": "BT78 1BL"}
_plain = lambda name: unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower().replace("'", "").replace(".", "")


def _lookup(name):
    wanted = ALIASES.get(name, name)
    hits = _get(f"{API}/places?limit=100&q={urllib.parse.quote(wanted)}") or []
    kinds = ("City", "Town", "Suburban Area", "Village", "Other Settlement")
    return [{"lat": round(h["latitude"], 4), "lng": round(h["longitude"], 4), "type": h["local_type"], "region": h["region"] or h["country"], "district": h["district_borough"] or ""} for h in hits
            if _plain(wanted) in (_plain(h["name_1"]), _plain(h["name_2"] or "")) and h["local_type"] in kinds]


def districts(names, table):
    out = {}
    for name in names:
        code = table.get(name)
        if code and code not in _cache["postcodes"]:
            hit = _get(f"{API}/{'postcodes' if ' ' in code else 'outcodes'}/{urllib.parse.quote(code)}")
            _cache["postcodes"][code] = {"lat": round(hit["latitude"], 4), "lng": round(hit["longitude"], 4)}
        if code:
            out[name] = _cache["postcodes"][code]
    dump(CACHE, _cache)
    return out


def _km(a, b):
    return (((a["lat"] - b["lat"]) * 111) ** 2 + ((a["lng"] - b["lng"]) * 65) ** 2) ** 0.5


def pick(name, found, regions, near=None):
    """The one place this name can mean in the regions the school covers, or None.
    Regions are tried in order, and the first with a match is used. Within it, two places far apart give None."""
    for region in regions:
        here = [h for h in found if h["region"] == region]
        if not here:
            continue
        if near:
            return min(here, key=lambda h: _km(h, near))
        # A city or town is meant before a village. Without one, a place that gives its name to the borough is.
        here = next(filter(None, ([h for h in here if h["type"] == kind] for kind in ("City", "Town"))), None) or \
            [h for h in here if _plain(h["district"]) == _plain(ALIASES.get(name, name))] or here
        return here[0] if all(_km(here[0], h) < 5 for h in here) else None
    return None


def places(names, key):
    """Where each town of one foundation school is. Towns that cannot be told apart are left out."""
    names = list(dict.fromkeys(names))
    asked = [n for n in names if n not in AREAS and n not in DISTRICTS]
    todo = [n for n in asked + [NEAR[n] for n in asked if n in NEAR] if n not in _cache["places"]]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        _cache["places"].update(zip(todo, pool.map(_lookup, todo)))
    if todo:
        dump(CACHE, _cache)
    out = districts(names, DISTRICTS)
    for name in asked:
        near = pick(NEAR[name], _cache["places"][NEAR[name]], REGIONS[key]) if name in NEAR else None
        best = pick(name, _cache["places"][name], REGIONS[key], near)
        if best:
            out[name] = {"lat": best["lat"], "lng": best["lng"]}
    return out


def for_school(key, names):
    return districts(names, NI_DISTRICTS) if key == "northern-ireland" else places(names, key)


def main():
    """Place the towns again in the published release, without fetching the official pages:  python3 scripts/pathways/geo.py"""
    path = DATA / "medicine.json"
    data, review = json.loads(path.read_text("utf-8")), json.loads((DATA / "review.json").read_text("utf-8"))
    rows = [r for r in review[data["release"]["id"]] if r["kind"] != "not-mapped"]
    for school in data["schools"]:
        names = [t["name"] for t in school["towns"]]
        found = for_school(school["key"], names)
        for old in school["towns"]:
            new = found.get(old["name"])
            if (old.get("lat"), old.get("lng")) != ((new or {}).get("lat"), (new or {}).get("lng")):
                print(school["name"], old["name"], (old.get("lat"), old.get("lng")), "->", new)
        school["towns"] = [{"name": n, **found.get(n, {})} for n in names]
        rows += [{"kind": "not-mapped", "subject": f"{school['name']}: {n}", "detail": NOT_MAPPED, "source": school["src"]} for n in names if n not in found]
    review[data["release"]["id"]] = rows
    dump(path, data)
    dump(DATA / "review.json", review)


NOT_MAPPED = "This is an area, could mean more than one place, or was not found in the gazetteer. Listed but not drawn on the map."

if __name__ == "__main__":
    sys.exit(main())
