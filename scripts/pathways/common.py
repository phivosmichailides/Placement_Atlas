"""Shared helpers for the Pathways import scripts. Standard library only, except where a PDF or workbook is read."""
import hashlib, html, json, re, unicodedata
from pathlib import Path
from ingest.provenance import by_hand, extras

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RAW = HERE / "raw"
LOCK = HERE / "sources.lock.json"
DATA = ROOT / "pathways" / "data"
HELD = DATA / "held"
STAGING = ROOT / "pathways" / "staging"   # same shape and same rules as DATA; shown only to someone who switches staging on

SOURCES = json.loads((HERE / "sources.json").read_text("utf-8"))["sources"]
EXTENSION = {"html": "html", "pdf": "pdf", "xlsx": "xlsx", "png": "png"}


def raw_path(source_id):
    return RAW / f"{source_id}.{EXTENSION[SOURCES[source_id]['format']]}"


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def load_lock():
    return json.loads(LOCK.read_text("utf-8")) if LOCK.exists() else {}


def dump(path, value):
    """Written beside the target and then moved over it, so a file is never half written, and another name for the old file (a hard link) keeps what it had."""
    path.parent.mkdir(parents=True, exist_ok=True)
    new = path.with_name(f".{path.name}.new"); new.unlink(missing_ok=True)
    new.write_text(json.dumps(value, ensure_ascii=False, indent=1, sort_keys=False) + "\n", "utf-8"); new.replace(path)


def _once(pairs):
    out = {}
    for key, value in pairs:
        if key in out: raise ValueError(f"it holds “{key}” twice, and only one of them would be read")
        out[key] = value
    return out


def read_json(path):
    """A release file. Python keeps the last of two equal keys without a word, which could hide a whole table, so that is refused."""
    return json.loads(Path(path).read_text("utf-8"), object_pairs_hook=_once)


def squash(text):
    """Collapse whitespace, including the odd spaces official pages contain."""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text or "")).strip()


def page_lines(source_id):
    """Readable lines of the main content of a saved page."""
    text = raw_path(source_id).read_text("utf-8", errors="replace")
    main = re.search(r"(?is)<main\b.*</main>", text)
    text = main.group(0) if main else text
    text = re.sub(r"(?is)<(script|style|noscript|svg|nav|header|footer)\b.*?</\1>", "", text)
    text = re.sub(r"(?i)</?(p|div|li|tr|td|th|h\d|br|section|ul|ol|table)\b[^>]*>", "\n", text)
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    return [line for line in (squash(raw) for raw in text.split("\n")) if line]


def page_text(source_id):
    return squash(" ".join(page_lines(source_id)))


def slug(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


POSTCODE = re.compile(r"\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b")


def postcode(text):
    found = POSTCODE.search(text or "")
    return f"{found.group(1)} {found.group(2)}" if found else None


def source_entries(ids):
    """The provenance block published with a release."""
    lock, out = load_lock(), {}
    for source_id in sorted(set(ids)):
        meta = SOURCES[source_id]
        seen = {} if by_hand(meta) else lock.get(source_id, {})   # a page read by a person has no download to describe
        out[source_id] = {
            "title": meta["title"], "publisher": meta["publisher"], "url": meta["url"], "cycle": meta["cycle"],
            "licence": meta["licence"], "retrieved": seen.get("retrieved"), "sha256": seen.get("sha256"), **extras(meta, seen),
        }
    return out


class Review:
    """Things a person needs to look at. Nothing in here is silently corrected or silently dropped."""

    def __init__(self):
        self.items = []

    def add(self, kind, subject, detail, source, *, severity=None, record_id=None, field=None, rule=None):
        """The last four tie the item to one record in the quality report. They are left out when not given."""
        more = {"severity": severity, "record_id": record_id, "field": field, "rule": rule}
        self.items.append({"kind": kind, "subject": subject, "detail": detail, "source": source, **{k: v for k, v in more.items() if v is not None}})
