#!/usr/bin/env python3
"""Build the data releases from the saved sources:  python3 scripts/pathways/build.py

Writes pathways/data/*.json, which may be published, and pathways/data/held/*.json, which is git-ignored because the
right to redistribute it has not been confirmed. A release made from the research tables that the owner has published (PUBLISHED in
ingest/research_csv.py) is built here too. A release is checked before it is written, so one that is refused never replaces a file. Prints what changed, writes review.json next to each set, and renews the version (stamp.py).
Last, it writes the quality reports, and the record of what each builder changed, beside the scripts (see ingest/).
"""
import json, sys
import dentistry, medicine, sample, stamp
from common import DATA, HELD, SOURCES, dump, load_lock
from diff_release import diff
from ingest import quality, research_csv
from validate import check_data

RELEASES = [
    ("medicine.json", False, medicine.national), ("medicine-sample.json", False, lambda: (sample.medicine(), [])),
    ("dentistry.json", False, dentistry.national), ("dentistry-sample.json", False, lambda: (sample.dentistry(), [])),
    ("medicine-severn-2027.json", True, medicine.severn), ("dentistry-south-west-2026.json", True, dentistry.south_west),
]


def releases():
    """Each builder with its file. The research ones come last, because they read the dental schemes that were just written."""
    yield from RELEASES
    for made in research_csv.published(): yield made["file"], False, lambda made=made: made


def parts(made):
    """(release, review items, lineages) from either kind of builder: a tuple, or what research_csv.made() gives."""
    if not isinstance(made, dict): data, items, *lineage = made; return data, items, lineage   # a builder may add an ingest.provenance.Lineage
    return made["data"], made["review"], [made["lineage"]] if made["lineage"].rows else []


def refused(data, items, held):
    """Every reason not to use a release: what the checker finds, and any error in its quality report."""
    problems = check_data(data, held=held)
    if isinstance(data, dict): problems += [f["message"] for f in quality.report(data, items, SOURCES, load_lock(), held=held)["findings"] if f["severity"] == "error" and f["message"] not in problems]
    return problems


def main():
    review, index, lineages = {False: {}, True: {}}, {False: [], True: []}, []
    for name, held, build in releases():
        data, items, lineage = parts(build())
        target = (HELD if held else DATA) / name
        old = json.loads(target.read_text("utf-8")) if target.exists() else None
        data = json.loads(json.dumps(data))   # as it will be read back
        problems = refused(data, items, held)
        if problems:
            print(f"{name}: not usable"); [print("  ", p) for p in problems[:20]]
            return 1
        dump(target, data)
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
