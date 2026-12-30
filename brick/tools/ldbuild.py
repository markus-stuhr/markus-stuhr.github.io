"""Gemeinsames Werkzeug für die Bauskripte der Vorlagen: Teile in LDraw-Koordinaten setzen, als Editor-Modell schreiben.

20 = eine Noppe, y nach unten, Front = +z. p(Teil, Farbe, x, y, z, u, f): u = Richtung der Noppen, f = Richtung der Teile-Vorderseite (-z im Teil).
"""
import json, os
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D=dict(U=(0,-1,0),D=(0,1,0),L=(-1,0,0),R=(1,0,0),F=(0,0,1),B=(0,0,-1))
def ori(u,f):
    u=np.array(D[u] if isinstance(u,str) else u,float); f=np.array(D[f] if isinstance(f,str) else f,float)
    return np.stack([np.cross(u,f),-u,-f],1)
def rot(ax,deg):
    a=np.radians(deg);c,s=np.cos(a),np.sin(a)
    return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
P=[];STEP=[0]
def step(n): STEP[0]=n
def p(part,col,x,y,z,u='U',f='B',M=None):
    P.append((str(part),col,np.array([x,y,z],float),ori(u,f) if M is None else M,STEP[0]))

def at(part, col, own, ziel, u='U', f='B', M=None):
    """Setzt das Teil so, dass sein eigener Punkt `own` auf `ziel` liegt."""
    M = ori(u, f) if M is None else M
    p(part, col, *(np.array(ziel, float) - M @ np.array(own, float)), M=M)
def corner(col, x, y, z, sx, sz):
    """Eckplatte 2420: (x, z) = Ecknoppe, Arme nach sx und sz."""
    for f in 'BFLR':
        a = ori('U', f) @ [1, 0, 1]
        if np.allclose(a, [sx, 0, sz], atol=.1): p(2420, col, x, y, z, 'U', f)

HEX = dict(black='#1B2A34', red='#B40000', dbg='#595D6B', lbg='#AFB5C7', tan='#DFC176', dtan='#958A73', green='#257A3E', yellow='#F2CD37', brown='#82422A', white='#FFFFFF',
           orange='#FE8A18', silver='#A5A9B4', grau='#9C9C9C', blue='#0055BF', dblue='#003380', sgreen='#A0BCAC', clear='#FCFCFC', tred='#C91A09', torange='#F08F1C', tgreen='#84B68D', aqua='#AEEFEC')
geo = {}
def load(i):
    if i not in geo: geo[i] = json.load(open(f'{ROOT}/catalog/geo/{i}.json'))
    return geo[i]
def save_geo(i, V, I):
    V, I = np.array(V, float), np.array(I)
    r = {'partId': i, 'triCount': len(I), 'positions': V.round(2).flatten().tolist(), 'indices': I.flatten().tolist(), 'bbox': [*V.min(0).round(2).tolist(), *V.max(0).round(2).tolist()]}
    json.dump(r, open(f'{ROOT}/catalog/geo/{i}.json', 'w'), separators=(',', ':')); geo[i] = r

# LDraw → Editor: x, −y, −z; Lage = Mitte der Hülle, Unterkante. Siehe catalogGeometry in engine.js
F = np.diag([1., -1, -1])
def quat(m):
    w = np.sqrt(max(0, 1 + m[0,0] + m[1,1] + m[2,2])) / 2; q = np.sqrt(np.maximum(0, 1 + 2 * np.diag(m) - np.trace(m))) / 2
    if w > 1e-3: q = np.copysign(q, [m[2,1]-m[1,2], m[0,2]-m[2,0], m[1,0]-m[0,1]])
    else:
        k = int(np.argmax(q)); q = np.array([q[k] if j == k else (m[k,j] + m[j,k]) / (4 * q[k]) for j in range(3)])
    return [round(float(v), 6) for v in (*q, w)]
def export(name, ground, wheels=None):
    """Schreibt data/<name>.json. wheels: {Achsteil: (Rad, Farbe)}; ground = tiefster Punkt in LDraw-Einheiten."""
    rows, hosts = [], []
    for part, col, t, R, _ in sorted(P, key=lambda q: q[4]):
        b = load(part)['bbox']; Q = F @ R @ F
        c = np.array([(b[0] + b[3]) / 2, -b[4], -(b[2] + b[5]) / 2]); half = np.array([(b[3] - b[0]) / 2, 0, (b[5] - b[2]) / 2]); h = b[4] - b[1]
        k = np.array([[x * half[0], y * h, z * half[2]] for x in (-1, 1) for y in (0, 1) for z in (-1, 1)]) @ Q.T
        pos = (Q @ c + F @ t + [0, ground, 0]) / 20
        turn = next((n * 90 for n, (cs, sn) in enumerate([(1, 0), (0, 1), (-1, 0), (0, -1)]) if np.allclose(Q, [[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]], atol=1e-4)), None)
        w, d = max(1, round(half[0] / 10 + 1e-6)), max(1, round(half[2] / 10 + 1e-6))
        if turn is None: pos += np.array([(k[:,0].min() + k[:,0].max()) / 2, k[:,1].min(), (k[:,2].min() + k[:,2].max()) / 2]) / 20
        if part in (wheels or {}): hosts.append((len(rows), wheels[part]))
        rows.append([part, 'brick', w, d, HEX[col], *(round(float(v), 4) for v in (pos[0], pos[2], pos[1])), turn or 0, quat(Q) if turn is None else 0, name])
    for h, (rad, col) in hosts: rows += [[rad, 'rad', h, n, HEX[col]] for n in (0, 1)]
    json.dump({'v': 1, 'g': {'kind': 'none'}, 's': rows}, open(f'{ROOT}/data/{name}.json', 'w'), separators=(',', ':'))
    print(name, len(rows), 'Teile')
