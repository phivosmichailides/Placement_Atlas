#!/usr/bin/env python3
"""Build the data releases from the saved sources:  python3 scripts/pathways/build.py

Writes pathways/data/*.json, which may be published, and pathways/data/held/*.json, which is git-ignored because the
right to redistribute it has not been confirmed. Prints what changed, writes review.json next to each set, and renews the version (stamp.py).
Last, it writes the quality reports, and the record of what each builder changed, beside the scripts (see ingest/).
"""
import json, sys
import dentistry, medicine, sample, stamp
from common import DATA, HELD, dump
from diff_release import diff
from ingest import quality
from validate import check

RELEASES = [
    ("medicine.json", False, medicine.national), ("medicine-sample.json", False, lambda: (sample.medicine(), [])),
    ("dentistry.json", False, dentistry.national), ("dentistry-sample.json", False, lambda: (sample.dentistry(), [])),
    ("medicine-severn-2027.json", True, medicine.severn), ("dentistry-south-west-2026.json", True, dentistry.south_west),
]


def main():
    review, index, lineages = {False: {}, True: {}}, {False: [], True: []}, []
    for name, held, build in RELEASES:
        data, items, *lineage = build()   # a builder may add an ingest.provenance.Lineage
        target = (HELD if held else DATA) / name
        old = json.loads(target.read_text("utf-8")) if target.exists() else None
        dump(target, data)
        problems = check(target)
        if problems:
            print(f"{name}: not usable"); [print("  ", p) for p in problems[:20]]
            return 1
        release = data["release"]
        index[held].append({"file": name, **{k: release[k] for k in ("id", "profession", "cycle", "title", "dataStatus")}})
        lineages += [(release["id"], held, line) for line in lineage]
        if items: review[held][release["id"]] = items
        changes = "new" if old is None else ", ".join(f"{t} +{len(r['added'])} -{len(r['removed'])} ~{len(r['changed'])}" for t, r in diff(old, data).items()) or "no change"
        print(f"{name}: {changes}; {len(items)} to review")
    for held, folder in ((False, DATA), (True, HELD)):
        dump(folder / "index.json", {"releases": index[held]})
        dump(folder / "review.json", review[held])
    print("Version", stamp.stamp())
    for path in quality.write_sidecars(lineages): print("Report", path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
