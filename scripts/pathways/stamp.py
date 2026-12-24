#!/usr/bin/env python3
"""Give every medicine and dentistry file one shared version:  python3 scripts/pathways/stamp.py [--check]

Why: browsers keep a file for hours, and the network in front of the site keeps every `file?v=...` address for a year.
A new address is the only way a correction reaches someone who has visited before. All files share one version, so a
page asks for files of its own release only.

The version is the time it was made and a fingerprint of the content. Run this after any change in pathways/ (build.py
does it for the data). --check changes nothing and fails if the version is out of date, or was live before: after
undoing a release, the old addresses may already hold the newer files.
"""
import datetime, hashlib, re, subprocess, sys
from pathlib import Path
from common import ROOT

VERSION = re.compile(r"^const VERSION = '([^']*)';", re.M)
# Links between files: imports in the modules, and the style sheet and scripts in the page.
LINKS = {".js": re.compile(r"""(\b(?:from|import)\s*\(?\s*['"])(\.{1,2}/[^'"?\n]+\.js)(?:\?v=[^'"]*)?(['"])"""),
         ".html": re.compile(r"""((?:href|src)=")((?:app/[^"?]+\.js|styles\.css))(?:\?v=[^"]*)?(")""")}


def files(folder):
    return sorted([folder / "index.html", folder / "styles.css", folder / "sw.js", *folder.glob("app/**/*.js"), *(p for p in folder.glob("data/*.json") if p.name != "review.json")])


def write(path, text, version):
    """The file's text with this version in every link. An empty version removes it."""
    if path.name == "sw.js": return VERSION.sub(f"const VERSION = '{version}';", text)
    link = LINKS.get(path.suffix)
    return link.sub(lambda m: f"{m[1]}{m[2]}{'?v=' + version if version else ''}{m[3]}", text) if link else text


def fingerprint(folder):
    total = hashlib.sha256()
    for path in files(folder):
        total.update(f"{path.relative_to(folder).as_posix()}\0{write(path, path.read_text('utf-8'), '')}\0".encode())
    return total.hexdigest()[:10]


def current(folder):
    return VERSION.search((folder / "sw.js").read_text("utf-8"))[1]


def used_before(version, root=ROOT):
    """True if main held this version earlier and has moved on since, even if an undo has already brought it back.
    Needs git history; without it, nothing is claimed."""
    def git(*args): return subprocess.run(["git", *args], cwd=root, capture_output=True, text=True).stdout
    live = f"'{version}'" in git("show", "origin/main:pathways/sw.js")
    changes = git("log", "--first-parent", "-m", "--format=%h", f"-S'{version}'", "origin/main", "--", "pathways/sw.js").split()
    return len(changes) > (1 if live else 0)


def check(folder=ROOT / "pathways"):
    version = current(folder)
    bad = [f"{p.relative_to(folder).as_posix()}: a link does not carry version {version}" for p in files(folder) if write(p, p.read_text("utf-8"), version) != p.read_text("utf-8")]
    if not version.endswith(f"-{fingerprint(folder)}"): bad.append("a file changed but the version did not")
    return bad


def stamp(folder=ROOT / "pathways", now=None, again=False):
    if not check(folder) and not again: return current(folder)
    version = f"{now or datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')}-{fingerprint(folder)}"
    for path in files(folder):
        old = path.read_text("utf-8"); new = write(path, old, version)
        if new != old: path.write_text(new, "utf-8")
    return version


if __name__ == "__main__":
    if "--check" in sys.argv:
        problems = check() + (["this version was live before"] if used_before(current(ROOT / "pathways")) else [])
        for problem in problems: print(problem)
        print("Run: python3 scripts/pathways/stamp.py" if problems else f"Version {current(ROOT / 'pathways')} is up to date.")
        sys.exit(1 if problems else 0)
    print("Version", stamp(again=used_before(current(ROOT / "pathways"))))
