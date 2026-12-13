#!/usr/bin/env python3
"""Build the render-blocking CSS bundles for index.html.

Why: index.html used to load ~45 separate blocking stylesheets. On a mobile
connection each one is another request the browser must finish before it can
paint, which PageSpeed reported as ~1.5 s of render-blocking time.

How it works: index.html keeps the list of source stylesheets, in cascade
order, inside a manifest comment:

    <!-- atlas-css-bundle:core
    map-focus.css?v=20261122mapstable1
    pwa.css?v=20261108atlas1
    -->
    <link rel="stylesheet" href="/bundles/atlas-core.css?v=HASH" data-atlas-bundle="core">

Edit the source .css files and the manifest as before, then run:

    python3 scripts/build_css_bundles.py

It concatenates the files (in order), strips comments and spare whitespace,
writes bundles/atlas-NAME.css and refreshes the ?v= hash in index.html.
`--check` exits non-zero if any bundle is stale (used by tests/CI).
"""
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
OUT = ROOT / "bundles"
MANIFEST = re.compile(r"<!-- atlas-css-bundle:([a-z0-9-]+)\n(.*?)-->", re.S)


def minify(css: str) -> str:
    out, i, n = [], 0, len(css)
    while i < n:
        c = css[i]
        if c in "\"'":  # keep strings untouched
            j = i + 1
            while j < n and css[j] != c:
                j += 2 if css[j] == "\\" else 1
            out.append(css[i:j + 1]); i = j + 1
        elif css.startswith("/*", i):
            j = css.find("*/", i + 2)
            i = n if j < 0 else j + 2
        else:
            out.append(c); i += 1
    css = "".join(out)
    css = re.sub(r"[ \t]*\n\s*", "\n", css)
    css = re.sub(r"\n{2,}", "\n", css)
    return css.strip() + "\n"


def build(name: str, body: str):
    parts = []
    for line in body.split():
        path = ROOT / line.split("?", 1)[0].lstrip("/")
        if not path.is_file():
            sys.exit(f"bundle {name}: missing {line}")
        # Keep each source name so devtools stays readable.
        parts.append(f"/* {line} */\n" + minify(path.read_text(encoding="utf-8")))
    return "".join(parts)


def main(check: bool) -> int:
    html = INDEX.read_text(encoding="utf-8")
    stale = []
    for name, body in MANIFEST.findall(html):
        css = build(name, body)
        digest = hashlib.sha256(css.encode()).hexdigest()[:12]
        target = OUT / f"atlas-{name}.css"
        link = re.compile(rf'href="/bundles/atlas-{name}\.css\?v=[^"]*"')
        if not link.search(html):
            sys.exit(f"bundle {name}: no <link> to /bundles/atlas-{name}.css in index.html")
        current = target.read_text(encoding="utf-8") if target.exists() else None
        if current != css or f"atlas-{name}.css?v={digest}" not in html:
            stale.append(name)
            if not check:
                OUT.mkdir(exist_ok=True)
                target.write_text(css, encoding="utf-8")
                html = link.sub(f'href="/bundles/atlas-{name}.css?v={digest}"', html)
    if check:
        if stale:
            print("Stale CSS bundles: " + ", ".join(stale) + " — run python3 scripts/build_css_bundles.py")
            return 1
        print("CSS bundles up to date")
        return 0
    INDEX.write_text(html, encoding="utf-8")
    print("Rebuilt: " + (", ".join(stale) or "nothing (already fresh)"))
    return 0


if __name__ == "__main__":
    sys.exit(main("--check" in sys.argv))
