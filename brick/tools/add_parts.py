#!/usr/bin/env python3
"""Einzelne LDraw-Teile samt Unterdateien nachladen und nach catalog/geo/ backen (index.json bleibt unberührt).

  python3 tools/add_parts.py 18976 3823 …
"""
import sys, time, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from bake_catalog import LDRAW, bake_part

MIRROR = 'https://cdn.jsdelivr.net/gh/gkjohnson/ldraw-parts-library@master/complete/ldraw/'
OFFICIAL = 'https://library.ldraw.org/library/official/'
gate = threading.Lock()

def get(url):
    for k in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'brick-catalog/1.0'}), timeout=15).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: return None
            time.sleep(3 * (k + 1))
        except Exception: time.sleep(1)

def fetch(rel):
    dest = LDRAW / rel
    if dest.exists(): return True
    data = get(MIRROR + rel)
    if not data:
        with gate: data = get(OFFICIAL + rel); time.sleep(.4)      # LDraw selbst bremst schnelle Abrufe
    if not data: return False
    dest.parent.mkdir(parents=True, exist_ok=True); dest.write_bytes(data); return True

def refs(rel):
    out = set()
    for line in (LDRAW / rel).read_text(errors='ignore').splitlines():
        p = line.split()
        if p and p[0] == '1' and len(p) >= 15:
            n = ' '.join(p[14:]).replace('\\', '/').lower()
            out.add(n)
    return out

def resolve(n):
    if n.startswith('s/'): return fetch('parts/' + n)and 'parts/' + n
    if n.startswith(('48/', '8/')): return fetch('p/' + n) and 'p/' + n
    for d in ('p/', 'parts/'):
        if (LDRAW / d / n).exists(): return d + n
    for d in (('parts/', 'p/') if n[0].isdigit() and n[:4].isdigit() else ('p/', 'parts/')):
        if fetch(d + n): return d + n
    print('   fehlt:', n)

if __name__ == '__main__':
    ids = sys.argv[1:]
    with ThreadPoolExecutor(12) as ex:
        ok = [i for i, r in zip(ids, ex.map(lambda i: fetch(f'parts/{i}.dat'), ids)) if r]
        print('ohne LDraw-Datei:', [i for i in ids if i not in ok])
        todo, seen = {f'parts/{i}.dat' for i in ok}, set()
        while todo:
            seen |= todo
            names = set().union(*(refs(t) for t in todo))
            todo = {r for r in ex.map(resolve, sorted(names)) if r} - seen
    for i in ok:
        n, _ = bake_part(i, force=True)
        print(i, n, 'Dreiecke |', (LDRAW / 'parts' / f'{i}.dat').read_text(errors='ignore').splitlines()[0][2:])
