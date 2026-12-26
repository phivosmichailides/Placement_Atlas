#!/usr/bin/env python3
"""Download the registered official sources and record what was received.

    python3 scripts/pathways/fetch.py            # fetch everything
    python3 scripts/pathways/fetch.py --check    # report what has changed since the lock file, without saving
    python3 scripts/pathways/fetch.py severn-    # only ids starting with this

Raw files are kept unmodified in scripts/pathways/raw/ (git-ignored). sources.lock.json records date and SHA-256,
the first day the content was seen, and one line for each earlier copy that was not the same file.
It asks once per page, politely, and follows each site's robots.txt, including rules for AI agents. If a site answers with a bot check, a login page or an error, that source is
reported as unavailable and left alone: nothing here tries to get round an access control, and nothing logs in to Oriel.
A source registered with an accessNote was read and not saved, so it is not asked for, unless it also says "notYetSaved": then nothing is known to stop
a copy being taken, and it is asked for like any other. The copy goes in the lock file, so a later change is noticed. The release still says how the facts were read.
One registered with "from": "research" was saved by the research session, whose own register holds its date and fingerprint, so it is not asked for again.
"""
import concurrent.futures, datetime, functools, re, sys, urllib.error, urllib.request, urllib.robotparser
from urllib.parse import urlsplit
from common import LOCK, RAW, SOURCES, dump, load_lock, page_text, raw_path, sha256
from ingest.provenance import by_hand, lock_entry

AGENT = "PlacementAtlasSourceCheck/1.0"
MAGIC = {"pdf": b"%PDF", "xlsx": b"PK", "png": b"\x89PNG"}
CHALLENGE = re.compile(rb"(?i)just a moment|cf-challenge|verify you are human|captcha|_Incapsula_|access denied")

# This is often run by an AI assistant, so a rule for any of these names is followed too.
NAMES = (AGENT, "ClaudeBot", "Claude-User", "Claude-SearchBot", "Claude-Web", "anthropic-ai")


def allowed(rules, url):
    robots = urllib.robotparser.RobotFileParser()
    robots.parse(rules.splitlines())
    return all(robots.can_fetch(name, url) for name in NAMES)


@functools.lru_cache(None)
def robots_txt(origin):
    try:
        with urllib.request.urlopen(urllib.request.Request(origin + "/robots.txt", headers={"User-Agent": AGENT}), timeout=30) as response:
            return response.read(500_000).decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        if error.code in (404, 410):
            return ""   # no rules published
        raise RuntimeError(f"robots.txt could not be read (HTTP {error.code}), so the page was left alone")


def left_alone(meta): return by_hand(meta) and not meta.get("notYetSaved")


def get(source_id):
    meta = SOURCES[source_id]
    if left_alone(meta):
        raise RuntimeError("this page is read by a person, not by a tool")
    where = urlsplit(meta["url"])
    if not allowed(robots_txt(f"{where.scheme}://{where.netloc}"), meta["url"]):
        raise RuntimeError("the site's robots.txt asks tools like this not to read the page")
    request = urllib.request.Request(meta["url"], headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}")
        body = response.read(40 * 1024 * 1024)
    magic = MAGIC.get(meta["format"])
    if magic and not body.startswith(magic):
        raise RuntimeError(f"expected a {meta['format']} file")
    if meta["format"] == "html" and (len(body) < 2000 or CHALLENGE.search(body[:6000])):
        raise RuntimeError("the site returned a check or an empty page instead of the content")
    return body


def main(args):
    check = "--check" in args
    prefixes = [a for a in args if not a.startswith("--")]
    ids = [s for s in SOURCES if not prefixes or any(s.startswith(p) for p in prefixes)]
    for source_id in [s for s in ids if left_alone(SOURCES[s])]:
        print(f"READ BY HAND {source_id}: last checked {SOURCES[source_id].get('verifiedOn')}")
        ids.remove(source_id)
    kept = [s for s in ids if SOURCES[s].get("from") == "research" and not SOURCES[s].get("notYetSaved")]
    if kept: print(f"{len(kept)} sources come from the research register and were not asked for"); ids = [s for s in ids if s not in kept]
    lock, today, failed = load_lock(), datetime.date.today().isoformat(), []
    RAW.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        jobs = {s: pool.submit(get, s) for s in ids}
    for source_id, job in jobs.items():
        try:
            body = job.result()
        except Exception as error:
            failed.append(source_id)
            print(f"UNAVAILABLE {source_id}: {error}")
            continue
        old = lock.get(source_id, {})
        target = raw_path(source_id)
        previous = target.read_bytes() if target.exists() else None
        target.write_bytes(body)
        # Pages carry changing tokens, so compare the readable text; files are compared byte for byte.
        content = sha256(page_text(source_id).encode()) if SOURCES[source_id]["format"] == "html" else sha256(body)
        state = "same" if old.get("content") == content else "CHANGED" if old else "new"
        if state != "same":
            print(f"{state} {source_id}")
        if check:
            target.unlink() if previous is None else target.write_bytes(previous)
        else:
            lock[source_id] = lock_entry(old, today, sha256(body), content, len(body))
    if not check:
        dump(LOCK, dict(sorted(lock.items())))
    print(f"{len(ids) - len(failed)} of {len(ids)} sources read")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
