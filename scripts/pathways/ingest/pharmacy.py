#!/usr/bin/env python3
"""The pharmacy catalogue in the general release shape:
    python3 scripts/pathways/ingest/pharmacy.py --licence=NAME --reuse=CLASS --out=FILE      write the release to a file outside the repository
    python3 scripts/pathways/ingest/pharmacy.py --licence=NAME --reuse=CLASS --summary       write only the totals, in scripts/pathways/reports/

It shows that a profession with no tables of its own fits the shared ones, and what the catalogue holds and lacks. The
pharmacy app does not use any of this. Its files are read and never changed, and the release is never written inside the repository.

Values are read by the same rules as placementConverter in app-base.js, so the numbers agree with the app. There is one
difference, on purpose: the app writes a missing number as 0, and here a missing value is left out and a published 0 is kept.
"""
import collections, csv, datetime, hashlib, io, json, re, sys
from pathlib import Path
if __name__ == "__main__": sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import ROOT, dump, slug
from ingest import provenance, quality, spec

PARTS = [ROOT / "data" / f"oriel-2026.part-0{n}.txt" for n in range(1, 6)]
SOURCE, RECEIVED = "oriel-pharmacy-export", "2026-11-07"   # data/README.md: the day the export was supplied
SUMMARY = provenance.REPORTS / "pharmacy-catalogue.summary.json"
WALES = "Wales"   # the only one of the 12 regions outside England
SPONSOR = "skilled-worker-sponsorship"
# Columns that belong to pharmacy alone go in details{}, under these names.
DETAILS = {"Programme Description": "description", "Area(Sector)": "area", "Employer Type": "employerType", "Size of Organisation": "employerSize", "Specialties": "specialties",
           "Training Provider": "trainingProvider", "Employer Website": "website"}
NUMBERS = {"No of Licences": "licences", "Number of Placements/Rotations": "rotationCount"}

# app-base.js, placementConverter. \b and \w are ASCII there, so they are here too.
LETTER_O = ((re.compile(r"\b([A-Z]{1,2})O(?=\s*\d[A-Z]{2}\b)", re.A), r"\g<1>0"), (re.compile(r"\b([A-Z]{1,2}\d[A-Z\d]?)\s*O(?=[A-Z]{2}\b)", re.A), r"\g<1> 0"))
POSTCODE = re.compile(r"\b[A-Z]{1,2}\s*\d[A-Z\d]?\s*\d[A-Z]{2}\b", re.A)
OUTCODE = re.compile(r"\b[A-Z]{1,2}\d[A-Z\d]?\b", re.A)


def catalogue_text():
    """The five parts are slices of one CSV file, and a slice can end inside a quoted field, so they are joined before reading."""
    return "".join(p.read_bytes().decode("utf-8") for p in PARTS)


def rows_of(text):
    header, *rows = csv.reader(io.StringIO(text, newline=""))
    names = [h.strip() for h in header]
    for need in ("Employer Name", "Programme Title"):
        if need not in names: raise SystemExit(f"The catalogue has no column called {need}")
    return [r for r in (dict(zip(names, row + [""] * (len(names) - len(row)))) for row in rows) if r["Programme Title"].strip() or r["Employer Name"].strip()]


def setting(text):
    """normSetting in app-base.js."""
    text = text.strip()
    return {"general practice": "General Practice", "industry": "Industry"}.get(text.lower(), text)


def number(text):
    """A number, or None for a blank or for something that is not one. The app treats both of those as 0."""
    text = re.sub(r"[£,\s]", "", text or "")
    if not re.fullmatch(r"\d+(\.\d+)?", text): return None
    value = float(text); return int(value) if value == int(value) else value


def start_date(text):
    """The export writes 19/07/2027 00:00:00. The time is always midnight, so only the day is kept."""
    try: return datetime.datetime.strptime(text.strip()[:10], "%d/%m/%Y").date().isoformat()
    except ValueError: return None


def places_in(title, employer):
    """(postcodes, outward codes on their own), as the app finds them in the title and employer name. A letter O typed for a nought is put right."""
    found = f"{title} {employer}".upper()
    for pattern, right in LETTER_O: found = pattern.sub(right, found)
    codes = [re.sub(r"\s+", " ", m.group()) for m in POSTCODE.finditer(found)]
    full = {m.group() for c in codes if (m := re.match(r"[A-Z]{1,2}\d[A-Z\d]?", c))}
    alone = list(dict.fromkeys(c for c in OUTCODE.findall(POSTCODE.sub(" ", found)) if not any(f.startswith(c) for f in full)))
    if not codes and not alone and re.search(r"\bWORKSOP\b", found, re.A): alone.append("S80")
    return codes, alone


def sponsorship(row):
    said = row.get("Skilled worker visa", "").strip().lower()
    return said if said in ("yes", "no") else "yes" if re.search(r"\bSWV\b", row.get("Preference", ""), re.I | re.A) else "unknown"


def registration(licence, reuse):
    """The entry sources.json would need for this source. Both words are the caller's: there is no default for either."""
    if not licence or not reuse: raise ValueError("say which licence and which reuse class apply")
    return {"title": "Oriel pharmacy programmes export, 2026", "url": "data/oriel-2026.part-01.txt to part-05.txt in this repository", "cycle": "2027", "format": "csv", "publisher": "Oriel", "licence": licence, "reuse": reuse}


def build(licence, reuse, text=None, positions=None):
    """(release, Lineage). Nothing is written."""
    text = catalogue_text() if text is None else text
    positions = json.loads((ROOT / "locations.json").read_text("utf-8")) if positions is None else positions
    line, src = provenance.Lineage(), {"src": SOURCE}
    regions, employers, spellings, sites, kinds = {}, {}, {}, {}, collections.defaultdict(set)
    items, rotations, links, pay, hours, eligibility = [], [], [], [], [], []

    def tidy(table, id_, field, value):
        """Text without spaces at its ends, which is what the app keeps."""
        return line.changed(table, id_, field, value, value.strip(), "spaces at the ends removed")

    for row in rows_of(text):
        original = row.get("Programme Number") or row.get("Preference") or row["Programme Title"]
        # The published title ends in the programme's own number in Oriel. It is short and unique, so it makes the id. The whole text stays as originalId,
        # because it is what the pharmacy app saves people's choices under.
        code = original.rsplit("/", 1)[-1].strip()
        id_ = f"pha:oriel:2027:{slug(code)}"
        title, employer, region = (tidy("items", id_, f, row.get(c, "")) for f, c in (("title", "Programme Title"), ("employer", "Employer Name"), ("region", "Region")))
        item = {"id": id_, "kind": "programme", "title": title or employer, "originalId": original}
        if region:
            nation = WALES if region == WALES else "England"
            item["regionId"] = f"pha:region:{slug(region)}"
            regions.setdefault(f"pha:nation:{slug(nation)}", {"id": f"pha:nation:{slug(nation)}", "name": nation, "kind": "nation", "nation": nation, **src})
            regions.setdefault(item["regionId"], {"id": item["regionId"], "name": region, "kind": "region", "nation": nation, "parent": f"pha:nation:{slug(nation)}", **src})
        if employer:
            # One employer written in two ways is one employer. The first spelling is the one kept.
            item["employerId"] = f"pha:employer:{slug(quality.plain(employer)) or slug(code)}"
            employers.setdefault(item["employerId"], {"id": item["employerId"], "name": employer, **src})
            line.changed("items", id_, "employer", employer, employers[item["employerId"]]["name"], "the first spelling of an employer written in two ways")
            spellings.setdefault(item["employerId"], set()).add(employer); kinds[item["employerId"]].add(row.get("Employer Type", "").strip())
        read = lambda field, column, table="items": line.changed(table, id_, field, row.get(column, ""), number(row.get(column, "")), "text read as a number")
        if (n := read("places", "Places Available")) is not None: item["places"] = n
        if day := start_date(row.get("Start Date", "")): item["startDate"] = line.changed("items", id_, "startDate", row["Start Date"], day, "day/month/year written as year-month-day")
        details = {"code": code}
        for column, field in DETAILS.items():
            value = tidy("items", id_, f"details.{field}", row.get(column, ""))
            if value == "-": line.changed("items", id_, f"details.{field}", value, None, "a dash means that nothing was given")
            elif value: details[field] = value
        for column, field in NUMBERS.items():
            if (n := read(f"details.{field}", column)) is not None: details[field] = n
        codes, alone = places_in(title, employer)
        if alone: details["outwardCodes"] = alone
        items.append({**item, "details": details, **src})

        order = 0
        for n in range(1, 5):
            if not (name := setting(raw := row.get(f"Setting {n}", ""))): continue
            order += 1
            line.changed("rotations", id_, f"{order}.setting", raw, name, "the setting names the app uses")
            weeks = read(f"{order}.weeks", f"Length {n}", "rotations")
            rotations.append({"itemId": id_, "order": order, "setting": name, **({"weeks": weeks} if weeks is not None else {}), "siteBasis": "unknown"})   # the export does not say which place each setting is at
        shown = f"{title} {employer}".upper()
        for n, found in enumerate(dict.fromkeys(c.replace(" ", "") for c in codes), 1):
            spaced, site = f"{found[:-3]} {found[-3:]}", f"pha:site:{found.lower()}"
            if spaced not in shown: line.changed("sites", site, "postcode", next(c for c in codes if c.replace(" ", "") == found), spaced, "one space before the last three characters, and a nought where a letter O was typed")
            point = positions.get(found)
            # The export gives a postcode inside a title, not the name of the place.
            sites.setdefault(site, {"id": site, "name": f"Place at {spaced}", "postcode": spaced, **({"lat": point[0], "lng": point[1], "precision": "postcode"} if point else {"precision": "unmapped"}), **src})
            links.append({"itemId": id_, "siteId": site, "order": n})
        # A published 0 is kept here too. Nobody is paid nought, so the checker reports it and a person looks.
        if (amount := read("amount", "Salary", "compensation")) is not None: pay.append({"id": f"{id_}:pay", "itemId": id_, "basis": "salary", "amount": amount, "currency": "GBP", "period": "year", **src})
        if (weekly := read("weekly", "Hours Per Week", "hours")) is not None: hours.append({"itemId": id_, "weekly": weekly, **src})
        eligibility.append({"id": f"{id_}:sponsorship", "itemId": id_, "rule": SPONSOR, "value": line.changed("eligibility", f"{id_}:sponsorship", "value", row.get("Skilled worker visa", ""), sponsorship(row), "yes, no or unknown"), **src})
    for id_, employer in employers.items():
        if len(kinds[id_]) == 1 and (kind := next(iter(kinds[id_]))): employer["kind"] = kind   # given only if every programme agrees
    meta = registration(licence, reuse)
    data = {
        "schemaVersion": 1,
        "release": {"id": "pha-oriel-2027", "profession": "pharmacy", "pathway": "foundation-pharmacist", "cycle": "2027", "title": "Foundation pharmacist training programmes, 2027 start", "dataStatus": "provisional", "country": "GB", "entryYear": 2027,
                    "scope": "Every programme in the export for England and Wales. It shows one day, and places may since have changed."},
        "sources": {SOURCE: {**{k: meta[k] for k in ("title", "publisher", "url", "cycle", "licence", "reuse")}, "retrieved": RECEIVED, "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest()}},
        "regions": sorted(regions.values(), key=lambda r: (r["kind"], r["id"])), "employers": list(employers.values()), "sites": sorted(sites.values(), key=lambda s: s["id"]),
        "items": items, "rotations": rotations, "itemSites": links, "compensation": pay, "hours": hours, "eligibility": eligibility,
    }
    return data, line


def summary(data, line, report):
    """Totals only. It names no programme, employer, provider or place, so it can be kept in the repository."""
    items, count = data["items"], collections.Counter
    details = [i["details"] for i in items]
    providers = [d["trainingProvider"] for d in details if "trainingProvider" in d]
    alike = lambda names: sum(len(v) > 1 for v in _alike(names).values())
    loose = lambda names: sum(len(v) > 1 for v in _alike(names, lambda n: quality.plain(n).replace(" ", "")).values())
    span = lambda values: {"lowest": min(values), "highest": max(values)} if values else {}
    original = {c["original"] for c in line.rows if c["field"] == "employer"} | {e["name"] for e in data["employers"]}
    return {
        "about": "Totals from the pharmacy catalogue in the general release shape. No programme, employer, provider or place is named. Made by scripts/pathways/ingest/pharmacy.py --summary.",
        "release": data["release"]["id"], "catalogueSha256": data["sources"][SOURCE]["sha256"], "counts": report["counts"],
        "programmes": {"byNation": dict(sorted(count(next(r["nation"] for r in data["regions"] if r["id"] == i["regionId"]) for i in items if "regionId" in i).items())), "regions": sum(r["kind"] == "region" for r in data["regions"]),
                       "sponsorship": dict(sorted(count(e["value"] for e in data["eligibility"]).items())), "statedAsNoPlaces": sum(i.get("places") == 0 for i in items),
                       "rotationsEach": {str(k): v for k, v in sorted(count(count(r["itemId"] for r in data["rotations"]).values()).items())}, "withoutPostcode": len(items) - len({x["itemId"] for x in data["itemSites"]})},
        "ranges": {"places": span([i["places"] for i in items if "places" in i]), "salary": span([p["amount"] for p in data["compensation"]]), "weeklyHours": span([h["weekly"] for h in data["hours"]])},
        "rotationSettings": dict(sorted(count(r["setting"] for r in data["rotations"]).items())),
        "sites": dict(sorted(count(s["precision"] for s in data["sites"]).items())),
        "names": {"employers": len(original), "employersWrittenTwoWays": alike(original), "employersWrittenTwoWaysIgnoringSpaces": loose(original),
                  "trainingProviders": len(set(providers)), "trainingProvidersWrittenTwoWays": alike(providers), "trainingProvidersWrittenTwoWaysIgnoringSpaces": loose(providers)},
        "completenessPercent": {t: {f: round(100 * c["share"], 1) for f, c in fields.items()} for t, fields in report["completeness"].items() if t in ("employers", "items", "rotations", "sites", "compensation", "hours", "eligibility")},
        "detailsPercent": {f: round(100 * sum(f in d for d in details) / len(items), 1) for f in [*DETAILS.values(), *NUMBERS.values(), "outwardCodes"]},
        "valuesChanged": dict(sorted(count(c["rule"] for c in line.rows).items())),
        "findings": {f"{severity}: {rule}": n for (severity, rule), n in sorted(count((f["severity"], f["rule"]) for f in report["findings"]).items())},
    }


def _alike(names, key=quality.plain):
    groups = collections.defaultdict(set)
    for name in names: groups[key(name)].add(name)
    return groups


def checked(data, licence, reuse, today=RECEIVED):
    """The quality report. A licence is a decision and an age depends on the day, so neither is part of the totals that are kept."""
    return quality.report(data, registry={SOURCE: registration(licence, reuse)}, today=today, held=reuse == "hold")


def inside_repository(target):
    """By name, and by asking the disk whether a folder above it is the repository, because one folder can be written in two ways: capitals
    make no difference on most Macs and Windows machines. dump() never writes through a file that is already there, so a hard link is safe."""
    return target.is_relative_to(ROOT) or any(p.exists() and p.samefile(ROOT) for p in target.parents)


def main(args):
    option = lambda name: next((a.split("=", 1)[1] for a in args if a.startswith(f"--{name}=")), None)
    licence, reuse, out = option("licence"), option("reuse"), option("out")
    if not licence or reuse not in spec.SOURCE["reuse"].allowed or not (out or "--summary" in args): print(__doc__); return 2
    target = Path(out).resolve() if out else None
    if target and inside_repository(target): print("The release may not be written inside the repository. Give a path outside it."); return 2
    data, line = build(licence, reuse)
    if target: dump(target, data); print("Wrote", target)
    if "--summary" in args: dump(SUMMARY, summary(data, line, checked(data, licence, reuse))); print("Wrote", SUMMARY.relative_to(ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
