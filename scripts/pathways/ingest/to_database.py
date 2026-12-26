#!/usr/bin/env python3
"""Print the psql script that loads one release:  python3 scripts/pathways/ingest/to_database.py <release.json> [--reports-dir FOLDER]

The script is for a database that has supabase/expansion/001 and 002. It loads the release as a draft, with its record of
changes and its quality report, in one step: all of it or none. Nobody can see a draft until it is published by hand.
This program never connects to anything. It only prints, so the script can be read before it is run.
"""
import json, sys
from pathlib import Path
if __name__ == "__main__": sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import validate
from common import HELD, SOURCES, read_json
from ingest.provenance import REPORTS, report_path

FROM_REGISTER = ("reuse", "licenceUrl", "attribution", "accessNote")   # never taken from the release, which could claim anything


def quoted(text, name="doc"):
    """A dollar-quoted text. The tag is one that the text does not hold, even without its closing sign, so nothing in the text can end it."""
    tag, n = name, 0
    while f"${tag}" in text: n += 1; tag = f"{name}{n}"
    return f"${tag}${text}${tag}$"


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def with_register(release):
    """The release with what sources.json holds about each source. The file itself is not changed."""
    unknown = sorted(set(release["sources"]) - set(SOURCES))
    if unknown: raise SystemExit(f"{', '.join(unknown)}: not in sources.json, so nobody has recorded whether it may be reused")
    return {**release, "sources": {k: {**{f: v for f, v in source.items() if f not in FROM_REGISTER}, **{f: SOURCES[k][f] for f in FROM_REGISTER if SOURCES[k].get(f)}} for k, source in release["sources"].items()}}


def script(release, lineage, quality, held=False):
    """The whole psql script. The same release and reports always give the same text. A release that the checker refuses, or whose
    quality report holds an error, gets none. A held release may be loaded, and the database will not publish it."""
    if not isinstance(release, dict) or not isinstance(release.get("release"), dict) or not isinstance(release.get("sources"), dict): raise SystemExit("This is not a release")
    head = release["release"]
    if head.get("dataStatus") == "fictional": raise SystemExit(f"{head['id']} is made up, and the database refuses made-up data")
    if quality["release"]["id"] != head["id"] or lineage and lineage["release"] != head["id"]: raise SystemExit(f"The reports are not about {head['id']}")
    document = with_register(release)
    problems = validate.check_data(release, held=held, staging=True) + [f["message"] for f in quality.get("findings", []) if f["severity"] == "error"]
    if problems: raise SystemExit("\n  ".join([f"{head['id']} is not usable, so no script was made:", *problems[:20]]))
    changes = [{"table": c["table"], "id": c["id"], "field": c["field"], "from": c["original"], "to": c["value"], "rule": c["rule"]} for c in (lineage or {}).get("changes", [])]
    report_path(head["id"], "quality")   # refuses an id that is not plain letters, digits, dots and dashes, so it is safe between quotes
    return "\n".join([f"-- {head['id']}, as a draft. Made by scripts/pathways/ingest/to_database.py. Needs supabase/expansion/001 and 002.", r"\set ON_ERROR_STOP on", "begin;",
                      f"select atlas_private.load_platform({quoted(compact(document))}::jsonb);",
                      f"select atlas_private.load_reports('{head['id']}', {quoted(compact(changes), 'lineage')}::jsonb, {quoted(compact(quality), 'quality')}::jsonb);", "commit;", ""])


def main(args):
    folder = REPORTS
    if "--reports-dir" in args: at = args.index("--reports-dir"); folder = Path(args[at + 1]); args = args[:at] + args[at + 2:]
    if len(args) != 1 or args[0].startswith("--"): print(__doc__, file=sys.stderr); return 2
    try: release = read_json(args[0])
    except ValueError as error: print(f"{args[0]} cannot be read: {error}", file=sys.stderr); return 1
    if not isinstance(release, dict) or not isinstance(release.get("release"), dict): print("This is not a release", file=sys.stderr); return 1
    quality, lineage = (report_path(release["release"]["id"], kind, folder) for kind in ("quality", "lineage"))
    if not quality.exists(): print(f"There is no {quality.name} in {folder}. Run python3 scripts/pathways/ingest/quality.py --write first.", file=sys.stderr); return 1
    sys.stdout.write(script(release, json.loads(lineage.read_text("utf-8")) if lineage.exists() else None, json.loads(quality.read_text("utf-8")), held=Path(args[0]).resolve().parent == HELD.resolve()))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
