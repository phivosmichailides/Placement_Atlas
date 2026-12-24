"""Coordinates from postcodes.io (ONS and Ordnance Survey open data). Only public postcodes and town names are sent."""
import concurrent.futures, json, urllib.parse, urllib.request
from common import RAW, dump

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
           "Livingstone": "Livingston", "St Helen’s": "St Helens", "St. Helen’s": "St Helens", "St. Leonards-on-Sea": "St Leonards"}
# The gazetteer covers Great Britain only. Northern Ireland towns use the middle of their postcode district.
NI_DISTRICTS = {"Antrim": "BT41", "Belfast": "BT1", "Coleraine": "BT52", "Craigavon": "BT65", "Downpatrick": "BT30", "Dundonald": "BT16",
                "Enniskillen": "BT74", "Lisburn": "BT28", "Londonderry": "BT48", "Newry": "BT35", "Omagh": "BT78"}
_plain = lambda name: name.lower().replace("’", "").replace("'", "").replace(".", "")


def _lookup(name):
    wanted = ALIASES.get(name, name)
    hits = _get(f"{API}/places?limit=40&q={urllib.parse.quote(wanted)}") or []
    kinds = ("City", "Town", "Suburban Area", "Village", "Other Settlement")
    return [{"lat": round(h["latitude"], 4), "lng": round(h["longitude"], 4), "type": h["local_type"]} for h in hits
            if _plain(wanted) in (_plain(h["name_1"]), _plain(h["name_2"] or "")) and h["local_type"] in kinds]


def northern_ireland(names):
    out = {}
    for name in names:
        code = NI_DISTRICTS.get(name)
        if code and code not in _cache["postcodes"]:
            hit = _get(f"{API}/outcodes/{code}")
            _cache["postcodes"][code] = {"lat": round(hit["latitude"], 4), "lng": round(hit["longitude"], 4)}
        if code:
            out[name] = _cache["postcodes"][code]
    dump(CACHE, _cache)
    return out


def places(names):
    """Town names are ambiguous, so the candidate nearest the middle of the group is used, and only if it is close."""
    todo = [n for n in dict.fromkeys(names) if n not in _cache["places"]]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        _cache["places"].update(zip(todo, pool.map(_lookup, todo)))
    if todo:
        dump(CACHE, _cache)
    order = {"City": 0, "Town": 1, "Suburban Area": 2, "Village": 3, "Other Settlement": 4}
    options = {n: sorted(_cache["places"][n], key=lambda h: order[h["type"]]) for n in names}
    anchors = [o[0] for o in options.values() if o and o[0]["type"] in ("City", "Town")] or [o[0] for o in options.values() if o]
    if not anchors:
        return {}
    median = lambda values: sorted(values)[len(values) // 2]
    mid = (median([a["lat"] for a in anchors]), median([a["lng"] for a in anchors]))
    away = lambda h: ((h["lat"] - mid[0]) * 111) ** 2 + ((h["lng"] - mid[1]) * 65) ** 2
    out = {}
    for name, found in options.items():
        if found:
            best = min(found, key=away)
            if away(best) < 330 ** 2:
                out[name] = {"lat": best["lat"], "lng": best["lng"]}
    return out
