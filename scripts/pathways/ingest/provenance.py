"""Where each value came from, and what was done to it on the way in."""
import json, re
from pathlib import Path

REPORTS = Path(__file__).resolve().parents[1] / "reports"
# Fields a source may carry beyond the first seven. They are published only when somebody has filled them in.
EXTRAS = ("licenceUrl", "attribution", "verifiedOn", "verifiedBy", "accessNote")
SAFE_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*\Z")


def by_hand(entry):
    """A page a person read because the site refuses automated reading. The note says so."""
    return bool((entry.get("accessNote") or "").strip())


def extras(meta, seen):
    """The extra fields to publish for one source. Nothing is added for a source that has none of them, so a release made
    before these existed is rebuilt byte for byte. `reuse` is known for every source, so it only goes out with the others."""
    out = {k: meta[k] for k in EXTRAS if meta.get(k)}
    if out: out = {"reuse": meta["reuse"], **out}
    if seen.get("firstRetrieved") and not by_hand(meta): out["firstRetrieved"] = seen["firstRetrieved"]
    return out


def lock_entry(old, today, sha, content, size):
    """The lock record after a page was read. `retrieved`, `sha256`, `content` and `bytes` are what they always were.
    `firstRetrieved` is the first day this content was seen. `history` gains one short line when the content changes, and
    lines are never edited or removed."""
    same, history = old.get("content") == content, list(old.get("history", []))
    if old and not same:
        history.append({"from": old.get("firstRetrieved") or old.get("retrieved"), "to": old.get("retrieved"), "sha256": old.get("sha256")})
    return {"retrieved": today, "sha256": sha, "content": content, "bytes": size,
            "firstRetrieved": (old.get("firstRetrieved") or old.get("retrieved") or today) if same else today, "checked": today, **({"history": history} if history else {})}


def source_problems(source_id, source, registered):
    """A source is either dated and fingerprinted by the pipeline, or read by a person, with a note and the day it was
    checked and no fingerprint. Nothing in between is accepted, and a release cannot claim a hand reading for itself."""
    note, checked, sha, retrieved = by_hand(source), source.get("verifiedOn"), source.get("sha256"), source.get("retrieved")
    if note or by_hand(registered):
        if not by_hand(registered): yield f"source {source_id}: has an access note, but is not registered as read by hand"
        if not note: yield f"source {source_id}: was read by hand, but the release has no access note"
        if not checked: yield f"source {source_id}: read by hand, but no date it was checked"
        if sha or retrieved or source.get("firstRetrieved"): yield f"source {source_id}: read by hand, so it cannot have a download date or fingerprint"
    elif not (retrieved and sha): yield f"source {source_id}: not dated or hashed"
    elif not re.fullmatch(r"[0-9a-f]{64}", str(sha)): yield f"source {source_id}: sha256 is not a fingerprint"


def report_path(release_id, kind, folder=REPORTS):
    if not SAFE_ID.match(release_id): raise ValueError(f"{release_id} cannot be used as a file name")
    return Path(folder) / f"{release_id}.{kind}.json"


class Lineage:
    """Every value changed between the published page and the release: the original, the new value and the rule that did it.
    Written beside the reports, never into the release. A builder returns it as the third part of its result."""

    def __init__(self):
        self.rows, self.seen = [], set()   # seen: so that a change recorded twice is kept once, without reading every row again

    def changed(self, table, record_id, field, original, value, rule):
        """Record one change and hand the new value back, so it can be used in place. An unchanged value is not recorded."""
        row = {"table": table, "id": record_id, "field": field, "original": original, "value": value, "rule": rule}
        if type(original) is not type(value) or original != value:
            mark = json.dumps(row, ensure_ascii=False, sort_keys=True, default=str)
            if mark not in self.seen: self.seen.add(mark); self.rows.append(row)
        return value

    def write(self, release_id, folder=REPORTS):
        from common import dump
        path = report_path(release_id, "lineage", folder)
        dump(path, {"release": release_id, "changes": json.loads(json.dumps(self.rows, ensure_ascii=False))})
        return path
