#!/usr/bin/env python3
"""What changed between two releases:  python3 scripts/pathways/diff_release.py old.json new.json"""
import json, sys

TABLES = ("timeline", "schools", "groups", "programmes", "sites", "schemes", "practices")


def diff(old, new):
    out = {}
    for table in TABLES:
        a, b = ({r["id"]: r for r in d.get(table, [])} for d in (old, new))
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
