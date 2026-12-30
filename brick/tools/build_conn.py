#!/usr/bin/env python3
"""data/conn.json: Verbindungsstellen und Raumbedarf je Teil, aus den LDraw-Dateien gemessen.

  c  Bezugspunkt der Geometrie (Mitte, Unterkante) im gedrehten LDraw-System (x, −y, −z)
  s  Noppen            [x, y, z, Richtung]        S  Aufnahmen für Noppen
  b  Stäbe Ø 3,2       [x, y, z, Achse, halbe Länge]   B  Klipse und Löcher dafür
  p  Technik-Pins      P  Pinlöcher               a / A  Kreuzachsen / Kreuzlöcher
  h  Scharniere        o / O  Kugeln / Pfannen
  v  belegter Raum in Zellen von 10 × 4 × 10 LDU: [x0, y0, z0, nx, ny, nz, Bits]
"""
import base64, json, re, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
ROOT = Path(__file__).parent.parent; LD = ROOT / 'ldraw'
FLIP = np.array([1., -1, -1])
# Scharniere: Punkt und Achse im LDraw-System, dazu Familie und Seite (+/−): nur Gegenstücke derselben Familie passen
def _h(p, a, *ids): return {i: (*p, *a, f) for i, f in ids}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
HINGE = {**_h((0, 10, 0), X, ('3937', 1), ('3938', -1), ('6134', -1)), **_h((30, 2, 0), Z, ('44301a', 2), ('44302a', -2)), **_h((26, 4, 0), Z, ('4275b', 3), ('4276b', -3)),
         **_h((0, 0, 0), Y, ('2429', 4), ('2430', -4), ('3831', 5), ('3830', -5))}
MALE = re.compile(r'stud(a|26|2a?|2hr|6a?|10|15|17a?)?\.dat$'); HOLLOW = re.compile(r'stud(2a?|2hr|6a?|17a?)\.dat$')
TUBE = re.compile(r'stud(3|4|23|18)'); CYL = re.compile(r'(?:48/|8/)?(\d+)-(\d+)cyl[ioc]\d*\.dat$')

def find(n):
    for d in ('parts', 'p'):
        if (LD / d / n).exists(): return LD / d / n
def unit(v): return v / (np.linalg.norm(v) or 1)
cache = {}
def lines(n):
    if n not in cache:
        p = find(n); out = []; inv = False
        for l in (p.read_text(errors='ignore').splitlines() if p else []):
            a = l.split()
            if len(a) > 2 and a[0] == '0' and a[1] == 'BFC' and 'INVERTNEXT' in a: inv = True
            elif len(a) > 14 and a[0] == '1':
                v = np.array([float(x) for x in a[2:14]]); out.append((v[:3], v[3:].reshape(3, 3), ' '.join(a[14:]).lower().replace('\\', '/'), inv)); inv = False
            elif a and a[0] in '345': inv = False
        cache[n] = out
    return cache[n]

def walk(n, M, t, inv, out, clip=False):
    for T, R, s, i in lines(n):
        T2, R2 = M @ T + t, M @ R; neg = inv ^ i; base = s.split('/')[-1]; up = R2 @ [0, -1, 0]; ay = np.linalg.norm(up)
        if MALE.match(base):
            out['s'].append((*T2, *unit(up)))
            if HOLLOW.match(base): out['B'].append((*(T2 + up * 2), *unit(up), 2 * ay))
        elif TUBE.match(base):
            out['S'].append((*(T2 + up * 4), *unit(up)))
        elif re.match(r'(connect\d*|confric\d+)\.dat', base): out['p'].append((*T2, *unit(up), 10))
        elif re.match(r'(peghole|connhol|npeghol)', base): out['P'].append((*T2, *unit(up), 5))
        elif re.match(r'axlehol[e\d]', base): out['A'].append((*(T2 - up * .5), *unit(up), ay / 2))
        elif base == 'axle.dat': out['a'].append((*(T2 - up * .5), *unit(up), ay / 2))
        elif re.match(r'joint8ball', base): out['o'].append((*T2, *unit(up), 0))
        elif re.match(r'joint8socket', base): out['O'].append((*T2, *unit(up), 0))
        else:
            m = CYL.match(s); rx, rz = np.linalg.norm(R2[:, 0]), np.linalg.norm(R2[:, 2])
            if m and abs(rx - 4) < .3 and abs(rz - 4) < .3 and ay > .4:
                out['_'].append((T2 - up / 2, unit(up), ay / 2, int(m[1]) / int(m[2]), clip or neg))        # gespiegelte Unterteile dreht LDraw selbst um
            walk(s, R2, T2, neg, out, clip or base.startswith('clip'))

def bars(raw):
    """Zylinderstücke Ø 8 LDU zu Achsen zusammenfassen; innen offen = Klips oder Loch, sonst Stab."""
    g = []
    for c, u, h, part, hole in raw:
        for q in g:
            if q['hole'] == hole and abs(u @ q['u']) > .999 and np.linalg.norm(np.cross(c - q['c'], q['u'])) < .3:
                k = (c - q['c']) @ q['u'];
                if k - h < q['hi'] + 9 and k + h > q['lo'] - 9: q['lo'] = min(q['lo'], k - h); q['hi'] = max(q['hi'], k + h); q['area'] += part * 2 * h; break
        else: g.append(dict(hole=hole, c=c, u=u, lo=-h, hi=h, area=part * 2 * h))
    for q in g:
        L = q['hi'] - q['lo']
        if q['area'] / L < (.25 if q['hole'] else .4) or L < (3 if q['hole'] else 6): continue
        yield 'B' if q['hole'] else 'b', (*(q['c'] + q['u'] * (q['lo'] + q['hi']) / 2), *q['u'], L / 2)

def crossings(T, ax, P):
    """Wo schneiden Strahlen entlang ax durch die Punkte P die Dreiecke? Liste je Punkt."""
    o = [k for k in range(3) if k != ax]; a, b, c = (T[:, k][:, o] for k in range(3)); e, f = b - a, c - a
    D = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]; k = np.abs(D) > 1e-6; a, e, f, D, H = a[k], e[k], f[k], D[k], T[k][:, :, ax]
    res = []
    for i in range(0, len(P), 256):
        d = P[i:i+256][:, o][:, None] - a[None]; u = (d[..., 0] * f[:, 1] - d[..., 1] * f[:, 0]) / D; v = (e[:, 0] * d[..., 1] - e[:, 1] * d[..., 0]) / D
        hit = (u >= 0) & (v >= 0) & (u + v <= 1)
        for r in range(len(d)):
            j = hit[r]; res.append(H[j, 0] + u[r, j] * (H[j, 1] - H[j, 0]) + v[r, j] * (H[j, 2] - H[j, 0]))
    return res

def sockets(T, lo, hi):
    """Aufnahmen: Eine Noppe (Radius 6) passt hinein und wird von mindestens drei Seiten gehalten."""
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); A = np.linalg.norm(N, axis=1) / 2; N = np.abs(N) / (2 * A[:, None] + 1e-9)
    for ax in (1, 0, 2):
        o = [k for k in range(3) if k != ax]; flat = N[:, ax] > .999; lev = np.round(T[flat][:, 0, ax] * 2) / 2
        grid = [np.unique(np.concatenate([np.arange(np.ceil(lo[k] / 10), np.floor(hi[k] / 10) + 1) * 10, np.arange((lo[k] + hi[k]) / 2 % 10 + np.floor(lo[k] / 10) * 10, hi[k], 10)]).round(2)) for k in o]
        grid = [g[(g > l + 5) & (g < h - 5)] for g, l, h in zip(grid, lo[o], hi[o])]
        if not len(grid[0]) or not len(grid[1]): continue
        G = np.stack(np.meshgrid(*grid, indexing='ij'), -1).reshape(-1, 2); C = np.zeros((len(G), 3)); C[:, o] = G + [.013, .017]
        X = None
        for L in np.unique(lev):
            if A[flat][lev == L].sum() < 12: continue
            for s in (1, -1):
                if ax != 1 and not (abs(L - (hi if s > 0 else lo)[ax]) < .6): continue
                y = L - s * .6; d = T[:, :, ax] - y; cut = (d.min(1) < 0) & (d.max(1) > 0)
                if cut.sum() < 3: continue
                seg = []
                for t, e in zip(T[cut], d[cut]):
                    q = [t[i] + (t[j] - t[i]) * e[i] / (e[i] - e[j]) for i, j in ((0, 1), (1, 2), (2, 0)) if (e[i] < 0) != (e[j] < 0)]
                    if len(q) == 2: seg.append((q[0][o], q[1][o]))
                a = np.array([q[0] for q in seg]); b = np.array([q[1] for q in seg]) - a; bb = (b ** 2).sum(1) + 1e-12
                if X is None: X = crossings(T, ax, C)
                for g, x in zip(G, X):
                    w = (x - L) * s                       # > 0 liegt außen davor
                    if (w > .3).any() or ((w > -3.4) & (w <= .3)).any(): continue
                    k = np.clip(((g - a) * b).sum(1) / bb, 0, 1); n = a + b * k[:, None] - g; r = np.hypot(*n.T)
                    if r.min() < 5.2: continue
                    n = n[r < 7.7]
                    if len(n) < 3: continue
                    w = np.sort(np.arctan2(n[:, 1], n[:, 0])); gap = max(np.diff(w).max(), w[0] + 2 * np.pi - w[-1])
                    if gap > (3.3 if ((w0 := (x - L) * s) < -.3).any() else 1.7): continue
                    p, u = np.zeros(3), np.zeros(3); p[o] = g; p[ax] = L; u[ax] = s; yield (*p, *u)

def volume(T, lo, hi):
    step = np.array([10., 4, 10]); n = np.maximum(1, np.round((hi - lo) / step - .05).astype(int)); o = lo.copy()
    for k in (0, 2): o[k] = (lo[k] + hi[k]) / 2 - n[k] * 5
    o[1] = hi[1] - n[1] * 4                                # Unterkante zählt, oben dürfen Noppen überstehen
    ix = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3); P = o + (ix + .5) * step + [.031, .023, .017]
    c = np.zeros(len(P), int)
    for ax in range(3):
        q = [k for k in range(3) if k != ax]; key = ix[:, q[0]] * n[q[1]] + ix[:, q[1]]; first = np.unique(key, return_index=True)[1]
        X = dict(zip(key[first], crossings(T, ax, P[first])))
        for i, k in enumerate(key):
            x = X[k]; c[i] += (x > P[i, ax]).any() * (.5 if ax == 1 else 1); c[i] += (x < P[i, ax]).any()
    full = c >= 5                                          # unten offen ist erlaubt (hohle Steine), oben offen nicht
    # Ins gedrehte System (y und z laufen andersherum)
    B = full.reshape(n)[:, ::-1, ::-1]
    return [round(float(v), 2) for v in (o[0], -(o[1] + n[1] * 4), -(o[2] + n[2] * 10))] + [int(v) for v in n] + [base64.b64encode(np.packbits(B.reshape(-1))).decode()]

def part(i):
    try: d = json.load(open(ROOT / f'catalog/geo/{i}.json'))
    except Exception: return i, None
    if not d.get('positions') or not find(i + '.dat'): return i, None
    V = np.array(d['positions'], float).reshape(-1, 3); T = V[np.array(d['indices']).reshape(-1, 3)]; lo, hi = V.min(0), V.max(0)
    out = {k: [] for k in ('s', 'S', 'b', 'B', 'p', 'P', 'a', 'A', 'h', 'o', 'O', '_')}
    walk(i + '.dat', np.eye(3), np.zeros(3), False, out)
    for k, v in bars(out.pop('_')): out[k].append(v)
    out['S'] += list(sockets(T, lo, hi)); out['h'] = [HINGE[i]] if i in HINGE else []
    if i == '48729b': out['B'].append((0, 0, 0, 0, 0, 1, 4))
    if out['h']: out['b'] = []; out['B'] = [q for q in out['B'] if abs(q[3]) < .9]
    r = {'c': [round(float(v), 2) for v in ((lo[0] + hi[0]) / 2, -hi[1], -(lo[2] + hi[2]) / 2)]}
    for k, l in out.items():
        seen, flat = set(), []
        for q in l:
            v = [*(np.array(q[:3]) * FLIP), *(np.array(q[3:6]) * FLIP), *q[6:]]; v = [round(float(x), 1 if j < 3 or j > 5 else 3) + 0. for j, x in enumerate(v)]
            key = (*[round(x) for x in v[:3]], *([abs(round(x, 1)) for x in v[3:6]] if len(v) > 6 else [round(x, 1) + 0. for x in v[3:6]]))
            if key in seen: continue
            seen.add(key); flat += [int(x) if x == int(x) else x for x in v]
        if flat: r[k] = flat
    r['v'] = volume(T, lo, hi); return i, r

if __name__ == '__main__':
    ids = sys.argv[1:]
    if not ids:
        f = json.load(open(ROOT / 'data/forms.json')); ids = {p['id'] for c in f['categories'] for p in c['parts']}
        for n in ('f40', 'delorean', 'delorean-flug'): ids |= {r[0] for r in json.load(open(ROOT / f'data/{n}.json'))['s'] if r[0]}
    with ProcessPoolExecutor(6) as ex: res = {i: r for i, r in ex.map(part, sorted(ids), chunksize=8) if r}
    if '3668' in res: res['3668v'] = res['3668']           # gleiche Form, nur die Räder sitzen tiefer
    if sys.argv[1:]:
        for i, r in res.items(): print(i, json.dumps(r))
    else:
        json.dump(res, open(ROOT / 'data/conn.json', 'w'), separators=(',', ':')); print(len(res), 'Teile')
