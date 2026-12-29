#!/usr/bin/env python3
"""data/plates.json: Höhe jedes Noppenfelds der Relief-Platten (LDraw-Einheiten, +1000 = Feld hat eine Noppe)."""
import json, math, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from bake_catalog import LDRAW, ROOT, find_dat, identity, mat_apply, mat_mul, parse_matrix_line

STUD = re.compile(r'stud\w*\.dat$')
def walk(path, m, tris, studs):
    for line in path.read_text(errors='replace').splitlines():
        p = line.split()
        if not p: continue
        if p[0] == '1' and len(p) >= 15:
            lm, name = parse_matrix_line(p); c = mat_mul(m, lm); f = find_dat(name)
            if STUD.search(name.lower()) and 'stug' not in name.lower(): studs.append(mat_apply(c, 0, 0, 0))
            elif f: walk(f, c, tris, studs)
        elif p[0] in '34' and p[0] != '0':
            n = int(p[0]); v = [mat_apply(m, *map(float, p[2 + 3 * i:5 + 3 * i])) for i in range(n)]
            tris.append(v[:3]);  n == 4 and tris.append([v[0], v[2], v[3]])

out = {}
for pid in ['3947', '2552', '6092', '30271', '51542', '6024']:
    tris, studs = [], []; walk(LDRAW / 'parts' / f'{pid}.dat', identity(), tris, studs)
    xs = [v[0] for t in tris for v in t]; zs = [v[2] for t in tris for v in t]
    w, d = round((max(xs) - min(xs)) / 20), round((max(zs) - min(zs)) / 20); ox, oz = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2
    P = [(t[0], t[1], t[2]) for t in tris]; h = [0] * (w * d); S = [-.44, -.22, 0, .22, .44]
    for a, b, c in P:                                       # z und y drehen sich wie in catalogGeometry um
        A, B, C = [((v[0] - ox) / 20 + w / 2, -(v[2] - oz) / 20 + d / 2, -v[1]) for v in (a, b, c)]
        det = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(det) < 1e-9: continue
        for i in range(max(0, int(min(A[0], B[0], C[0]))), min(w, int(max(A[0], B[0], C[0])) + 1)):
            for k in range(max(0, int(min(A[1], B[1], C[1]))), min(d, int(max(A[1], B[1], C[1])) + 1)):
                for sx in S:
                    for sz in S:
                        x, z = i + .5 + sx, k + .5 + sz
                        u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (z - C[1])) / det; v = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (z - C[1])) / det
                        if u < -1e-6 or v < -1e-6 or u + v > 1 + 1e-6: continue
                        y = u * A[2] + v * B[2] + (1 - u - v) * C[2]
                        if y > h[k * w + i]: h[k * w + i] = y
    h = [math.ceil(y - .01) for y in h]; off = 0
    for x, y, z in studs:
        fx, fz = (x - ox) / 20 + w / 2, -(z - oz) / 20 + d / 2; i, k = int(fx), int(fz)
        if abs(fx - i - .5) > .05 or abs(fz - k - .5) > .05 or not (0 <= i < w and 0 <= k < d): off += 1; continue
        h[k * w + i] = 1000 + round(-y)
    out[pid] = {'w': w, 'd': d, 'ox': ox / 20, 'oz': -oz / 20, 'h': h}
    print(pid, w, d, 'Noppen', len(studs), 'neben dem Raster', off, 'Höhen', sorted({v - 1000 for v in h if v >= 1000}))
(ROOT / 'data' / 'plates.json').write_text(json.dumps(out, separators=(',', ':')))
