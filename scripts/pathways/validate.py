#!/usr/bin/env python3
"""Check releases before they can be used:  python3 scripts/pathways/validate.py [file ...]

Exit code 1 if anything is wrong. Covers unique ids, links between records, dates, coordinates, provenance, licence,
and that fictional and real data never share a file.
"""
import json, re, sys
from pathlib import Path
from common import DATA, SOURCES
from specialties import LABEL

STATUS = {"confirmed", "provisional", "historical", "fictional"}
DATE = re.compile(r"20\d\d-\d\d-\d\d(T\d\d:\d\d)?$")


def check(path):
    data, bad = json.loads(Path(path).read_text("utf-8")), []
    err, held = bad.append, "held" in Path(path).parts
    release = data["release"]
    fictional = release["dataStatus"] == "fictional"
    if data.get("schemaVersion") != 1: err("unknown schemaVersion")
    if release["dataStatus"] not in STATUS: err("unknown dataStatus")
    ids = {}
    for table in ("timeline", "schools", "groups", "programmes", "sites", "pathways", "schemes", "practices"):
        for row in data.get(table, []):
            if row["id"] in ids: err(f"{table}: id {row['id']} is used twice")
            ids[row["id"]] = table
            if "src" in row and row["src"] not in data["sources"]: err(f"{row['id']}: no source")
    for source_id, source in data["sources"].items():
        if fictional: continue
        if source_id not in SOURCES: err(f"source {source_id} is not registered"); continue
        if not (source["retrieved"] and source["sha256"]): err(f"source {source_id}: not dated or hashed")
        if SOURCES[source_id]["reuse"] == "hold" and not held: err(f"source {source_id} may not be published yet; keep this release in held/")
    for row in data["timeline"]:
        for key in ("start", "end"):
            if row[key] and not DATE.match(row[key]): err(f"{row['id']}: bad date {row[key]}")
        if row["start"] and row["end"] and row["end"][:10] < row["start"][:10]: err(f"{row['id']}: ends before it starts")
        if not (row["start"] or row["end"]): err(f"{row['id']}: no date")
    points = [*data.get("sites", []), *data.get("practices", []), *(t for s in data.get("schools", []) for t in s["towns"])]
    for p in points:
        if "lat" in p and not (49.8 < p["lat"] < 61 and -8.3 < p["lng"] < 1.9): err(f"{p['name']}: point is outside the UK")
        if "lat" not in p and p.get("precision") in ("postcode",): err(f"{p['name']}: marked as mapped but has no point")
    for g in data.get("groups", []):
        have = sum(p["groupId"] == g["id"] for p in data["programmes"])
        if have != g["programmeCount"]: err(f"{g['id']}: says {g['programmeCount']} programmes, holds {have}")
    for p in data.get("programmes", []):
        if ids.get(p["groupId"]) != "groups": err(f"{p['id']}: unknown group")
        if not 6 <= len(p["posts"]) <= 9: err(f"{p['id']}: {len(p['posts'])} placements")
        slots = [(x["year"], x["order"]) for x in p["posts"]]
        if len(set(slots)) != len(slots): err(f"{p['id']}: two placements in one slot")
        for x in p["posts"]:
            if x["siteId"] and ids.get(x["siteId"]) != "sites": err(f"{p['id']}: unknown site {x['siteId']}")
            if x["specialty"] and x["specialty"] not in LABEL: err(f"{p['id']}: unknown specialty {x['specialty']}")
            if (x["siteBasis"] == "unknown") != (x["siteId"] is None): err(f"{p['id']}: site basis does not match")
    for link in data.get("schemePractices", []):
        if ids.get(link["practiceId"]) != "practices": err(f"{link['practiceId']}: unknown practice")
        if link["status"] not in ("general", "separate"): err(f"{link['practiceId']}: unknown status")
        if link["cycle"] != release["cycle"]: err(f"{link['practiceId']}: from another cycle")
    if fictional:
        for row in [*data.get("schools", []), *data.get("programmes", []), *data.get("practices", []), *data.get("schemes", [])]:
            if "sample" not in (row.get("name") or row.get("code", "")).lower(): err(f"{row['id']}: fictional but not named as a sample")
    elif any(":sample" in i for i in ids): err("fictional records inside a real release")
    return bad


def main(args):
    files = args or [str(p) for p in sorted([*DATA.glob("*.json"), *DATA.glob("held/*.json")]) if p.name not in ("index.json", "review.json")]
    failed = 0
    for path in files:
        problems = check(path)
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'ok  '} {Path(path).name}")
        for problem in problems[:20]: print("     ", problem)
    return 1 if failed or not files else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
