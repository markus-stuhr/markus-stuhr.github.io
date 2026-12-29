#!/usr/bin/env python3
"""data/cars.json: Ober- und Unterkante je Noppenfeld für Autoteile, die nicht einfach quaderförmig sind.
Werte in LDraw-Einheiten über der Unterkante; null = hier ist nichts. Zeilen laufen entlang z der App."""
import json, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from bake_catalog import LDRAW, ROOT, identity
from build_plates_walk import walk

# id: Breite x Tiefe in Noppen, Mitte (x, z) im LDraw-Raum
PARTS = {'52036': (12, 4, 0, 0), '28324': (12, 6, 0, 0), '52037': (16, 6, 0, 0), '65634': (6, 12, 0, 0), '24151': (4, 4, 0, 0),
         '3788': (4, 2, 0, 0), '3787': (4, 2, 0, 0), '60212': (4, 2, 0, 0), '50745': (4, 2, 0, 0), '35789': (4, 2, 0, 0), '18974': (4, 2, 0, 0), '49097': (2, 2, 0, 0),
         '28326': (4, 3, 0, -10), '98835': (4, 3, 0, -20), '93587': (4, 3, 0, -20), '47755': (2, 4, 0, 0), '79756': (4, 1, 0, 0),
         '3823': (4, 2, 0, -10), '2437': (4, 3, 0, 0), '4866': (4, 3, 0, 0), '84954': (4, 3, 0, 0), '72475': (4, 3, 0, -20), '35299': (6, 3, 0, -20)}
# Glatte Wanne ragt 4 Einheiten unter die Aufsteckebene; zählt nicht als Auflage
SMOOTH = {'52036': 16, '28324': 16}
S = [-.46, -.3, -.1, .1, .3, .46]

if __name__ == '__main__':
    out = {}
    for pid, (w, d, cx, cz) in PARTS.items():
        tris, studs = [], []; walk(LDRAW / 'parts' / f'{pid}.dat', identity(), tris, studs)
        top = [None] * (w * d); bot = [None] * (w * d)
        for t in tris:
            A, B, C = [((v[0] - cx) / 20 + w / 2, -(v[2] - cz) / 20 + d / 2, v[1]) for v in t]
            det = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
            if abs(det) < 1e-9: continue
            flat = max(A[2], B[2], C[2]) - min(A[2], B[2], C[2]) < .05
            for i in range(max(0, int(min(A[0], B[0], C[0]))), min(w, int(max(A[0], B[0], C[0])) + 1)):
                for k in range(max(0, int(min(A[1], B[1], C[1]))), min(d, int(max(A[1], B[1], C[1])) + 1)):
                    for sx in S:
                        for sz in S:
                            x, z = i + .5 + sx, k + .5 + sz
                            u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (z - C[1])) / det; v = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (z - C[1])) / det
                            if u < -1e-6 or v < -1e-6 or u + v > 1 + 1e-6: continue
                            y = u * A[2] + v * B[2] + (1 - u - v) * C[2]; q = k * w + i
                            top[q] = y if top[q] is None else min(top[q], y)
                            b = math.ceil((y - .1) / 8) * 8 if flat else y          # hohle Unterseite → Wandunterkante
                            if pid in SMOOTH: b = min(b, SMOOTH[pid])
                            bot[q] = b if bot[q] is None else max(bot[q], b)
        for x, y, z in studs:
            i, k = int((x - cx) / 20 + w / 2), int(-(z - cz) / 20 + d / 2)
            if 0 <= i < w and 0 <= k < d: top[k * w + i] = y
        base = max(b for b in bot if b is not None); r = lambda l: [None if y is None else round(base - y, 1) for y in l]
        out[pid] = {'w': w, 'd': d, 'ox': cx / 20, 'oz': -cz / 20, 'base': base, 'h': base - min(t for t in top if t is not None), 't': r(top), 'b': r(bot)}
        print(pid, 'base', base, 'h', out[pid]['h'], '| unten', [out[pid]['b'][k * w:(k + 1) * w] for k in range(d)] if w * d <= 12 else sorted({str(v) for v in out[pid]['b']}))
    (ROOT / 'data' / 'cars.json').write_text(json.dumps(out, separators=(',', ':')))
