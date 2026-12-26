"""Where each value came from, and what was done to it on the way in."""
import json, re
from pathlib import Path

REPORTS = Path(__file__).resolve().parents[1] / "reports"
# Fields a source may carry beyond the first seven. They are published only when somebody has filled them in.
EXTRAS = ("licenceUrl", "attribution", "verifiedOn", "verifiedBy", "accessNote")
# What a release says about a source and the register decides. A release may repeat these and may not change them.
DECIDED = ("title", "publisher", "url", "cycle", "licence", *EXTRAS)
SAFE_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*\Z")


def by_hand(entry):
    """A page that was read and not saved. The note says why. If the register also says `notYetSaved`, nothing is known to stop
    the importer from saving a copy, so fetch.py asks for one, and the site's own rules decide."""
    return bool((entry.get("accessNote") or "").strip())


def extras(meta, seen):
    """The extra fields to publish for one source. Nothing is added for a source that has none of them, so with the lock file
    as it was, a release made before these existed is rebuilt byte for byte. The first fetch after that gives every lock entry
    a `firstRetrieved`, so the next build adds it to every source, once, even if no page changed. `reuse` is known for every source, so it only goes out with the others."""
    out = {k: meta[k] for k in EXTRAS if meta.get(k)}
    if out: out = {"reuse": meta["reuse"], **out}
    if seen.get("firstRetrieved") and not by_hand(meta): out["firstRetrieved"] = seen["firstRetrieved"]
    return out


def lock_entry(old, today, sha, content, size):
    """The lock record after a page was read. `retrieved`, `sha256`, `content` and `bytes` are what they always were.
    `firstRetrieved` is the first day this content was seen. `history` gains one short line for each earlier copy that was
    not the same file, and lines are never edited or removed. Its `content` says whether the readable text was the same:
    many pages carry a token that changes every time, and a release made from the earlier copy must still be recognised."""
    same, history = old.get("content") == content, list(old.get("history", []))
    if old and old.get("sha256") != sha:
        history.append({"from": old.get("firstRetrieved") or old.get("retrieved"), "to": old.get("retrieved"), "sha256": old.get("sha256"), "content": old.get("content")})
    return {"retrieved": today, "sha256": sha, "content": content, "bytes": size,
            "firstRetrieved": (old.get("firstRetrieved") or old.get("retrieved") or today) if same else today, "checked": today, **({"history": history} if history else {})}


def copies_in(entry):
    """Every copy one lock entry knows: the days it was seen, its fingerprint and that of its readable text."""
    return [{"from": entry.get("firstRetrieved") or entry.get("retrieved"), "to": entry.get("retrieved"), "sha256": entry.get("sha256"), "content": entry.get("content")}, *entry.get("history", [])] if entry else []


def register_problems(source_id, source, registered, copies):
    """What a release says about a source must be what the register says, and its fingerprint must be of a copy somebody really
    took on that day. copies: the known ones, or None for a source that nobody saved."""
    for field in DECIDED:
        if source.get(field) != registered.get(field): yield f"source {source_id}: {field} is not what the register says"
    if by_hand(source) or by_hand(registered) or not source.get("sha256"): return
    known = [c for c in copies if c["sha256"] == source["sha256"]]
    if not known: yield f"source {source_id}: there is no record of a copy with this fingerprint"
    elif not any(str(c["from"]) <= str(source.get("retrieved")) <= str(c["to"]) for c in known): yield f"source {source_id}: the copy with this fingerprint was not taken on {source.get('retrieved')}"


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
