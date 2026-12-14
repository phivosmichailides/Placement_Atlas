#!/usr/bin/env python3
"""Fail when a versioned file changes without a new ?v= tag.

Why: placementatlas.co.uk sits behind a CDN that keeps every `file?v=...` URL for a
year. If a file's content changes but its ?v= stays the same, edges that already
cached the old content keep serving it, so different visitors get different code.
In December 2026 this left edges serving four different copies of sw.js and sent
phones into a refresh loop.

How: asset-versions.lock.json records a SHA-256 for every `path?v=version` that
the site references. A changed file must get a new ?v= tag.

  python3 scripts/check_asset_versions.py           # check (CI)
  python3 scripts/check_asset_versions.py --update  # record new tags after bumping
"""
import hashlib, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCK = os.path.join(ROOT, 'asset-versions.lock.json')
REF = re.compile(r"""([A-Za-z0-9_./-]+\.(?:js|css|json|svg|webp|png|webmanifest))\?v=([A-Za-z0-9._-]+)""")


def tracked():
    out = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True).stdout.split()
    return [f for f in out if f.endswith(('.html', '.js', '.css')) and not f.startswith(('vendor/', 'tests/'))]


def references():
    refs = {}
    for name in tracked():
        with open(os.path.join(ROOT, name), encoding='utf8', errors='ignore') as fh:
            text = fh.read()
        for match in REF.finditer(text):
            path = match.group(1).lstrip('/')
            while path.startswith('./'):
                path = path[2:]
            if os.path.isfile(os.path.join(ROOT, path)):
                refs.setdefault(f'{path}?v={match.group(2)}', path)
    return refs


def digest(path):
    with open(os.path.join(ROOT, path), 'rb') as fh:
        return hashlib.sha256(fh.read()).hexdigest()


def main():
    update = '--update' in sys.argv
    refs = references()
    lock = {}
    if os.path.exists(LOCK):
        with open(LOCK, encoding='utf8') as fh:
            lock = json.load(fh)
    problems = []
    pwa = open(os.path.join(ROOT, 'pwa.js'), encoding='utf8').read()
    if re.search(r"serviceWorker\.register\(['\"][^'\"]*sw\.js\?", pwa):
        problems.append('pwa.js registers sw.js with a ?v= query. Register plain sw.js: its content changes every release.')
    changed = [key for key, path in refs.items() if key in lock and lock[key] != digest(path)]
    for key in changed:
        problems.append(f'{key}: content changed but the ?v= tag did not. Give it a new ?v= everywhere it is referenced.')
    new = sorted(key for key in refs if key not in lock)
    if update:
        if changed:
            print('\n'.join(problems))
            sys.exit(1)
        lock = {key: lock.get(key) or digest(refs[key]) for key in sorted(refs)}
        with open(LOCK, 'w', encoding='utf8') as fh:
            json.dump(lock, fh, indent=1, sort_keys=True)
            fh.write('\n')
        print(f'Recorded {len(lock)} versioned files ({len(new)} new).')
        return
    for key in new:
        problems.append(f'{key}: new version not recorded. Run: python3 scripts/check_asset_versions.py --update')
    if problems:
        print('\n'.join(problems))
        sys.exit(1)
    print(f'{len(refs)} versioned files match their recorded content.')


if __name__ == '__main__':
    main()
