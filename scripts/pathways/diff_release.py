#!/usr/bin/env python3
"""What changed between two releases:  python3 scripts/pathways/diff_release.py old.json new.json"""
import json, sys
from ingest.spec import TABLES, rows

# Records with no id of their own, by what tells one from another.
NATURAL = {"schemePractices": ("schemeId", "practiceId"), "rotations": ("itemId", "order"), "itemSites": ("itemId", "siteId"), "hours": ("itemId",)}


def keyed(release, table):
    """{name: record}. A record that has no name, or has one that is taken, is still compared, under its place in the list."""
    out = {}
    for n, row in enumerate(rows(release, table), 1):
        parts = [row.get(f) for f in NATURAL.get(table, ("id",))]
        key = " ".join(map(str, parts)) if None not in parts else f"record {n}, which has no id"
        out[key if key not in out else f"{key} (again, record {n})"] = row
    return out


def diff(old, new):
    """{table: what was added, removed and changed}, for every table, the sources and the head of the file (`release`)."""
    out, whole = {}, lambda d: {str(d["release"].get("id")): d["release"]} if isinstance(d.get("release"), dict) else {}
    for table in ("release", "sources", *TABLES):
        a, b = (whole(d) if table == "release" else {k: v for k, v in (d.get("sources") or {}).items() if isinstance(v, dict)} if table == "sources" else keyed(d, table) for d in (old, new))
        changed = {i: sorted(k for k in {*a[i], *b[i]} if a[i].get(k) != b[i].get(k)) for i in a.keys() & b.keys() if a[i] != b[i]}
        row = {"added": sorted(b.keys() - a.keys()), "removed": sorted(a.keys() - b.keys()), "changed": dict(sorted(changed.items()))}
        if any(row.values()):
            out[table] = row
    return out


if __name__ == "__main__":
    old, new = (json.load(open(p, encoding="utf-8")) for p in sys.argv[1:3])
    result = diff(old, new)
    for table, row in result.items():
        print(f"{table}: {len(row['added'])} added, {len(row['removed'])} removed, {len(row['changed'])} changed")
        for i in row["added"][:10]: print("  +", i)
        for i in row["removed"][:10]: print("  -", i)
        for i, keys in list(row["changed"].items())[:10]: print("  ~", i, ", ".join(keys))
    if not result: print("No differences.")
