#!/usr/bin/env python3
"""data/f40.json: Testmodell Ferrari F40 (Speed Champions 76934), Teil für Teil in LDraw-Koordinaten gesetzt.

Zeigt, was der Editor können muss: seitlich, kopfüber und schräg sitzende Teile. Einheiten: 20 = eine Noppe, y nach unten,
Front = +z. p(Teil, Farbe, x, y, z, u, f): u = Richtung der Noppen, f = Richtung der Teile-Vorderseite (-z im Teil).
step(n) entspricht dem Bauschritt der Anleitung. Einige verdeckte Teile sitzen nach Augenmaß.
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

# ─── Bauschritte ───
W=[(-1,'L','R'),(1,'R','L')]
step(1); p(3385,'black',0,0,0); p(34103,'yellow',0,8,50)
for s in(-1,1): p(85861,'lbg',40*s,8,50)
step(2)
for s in(-1,1): p(77850,'black',30*s,0,50)
step(3)
for s in(-1,1): p(15397,'brown',30*s,-8,70)
step(4); p(3023,'green',0,-8,50)
for s in(-1,1): p(98138,'tan',50*s,-8,50)
step(5); p(3005,'black',-40,-8,30); p(3010,'black',10,-8,30)
step(6); p(3668,'dbg',0,-16,100)
for s in(-1,1): p(3749,'tan',60*s,-6,100,'U','F' if s>0 else 'B')
step(7)
for s in(-1,1): p(32828,'red',10*s,0,110,'U','L')
step(8); p('3068b','yellow',0,-8,100)
for s in(-1,1): p(36841,'lbg',30*s,-8,110,'U','F')
step(9)
for s in(-1,1): p(77850,'black',30*s,2,132,'F','U')
step(10); p(77845,'lbg',0,8,-20,'U','L')
for s in(-1,1): p(1748,'red',30*s,8,10,'U','F')
step(11)
for s in(-1,1):
  for x in(20,40): p(44861,'red',x*s,8,-20,'U','L')
step(12)
for s in(-1,1): p(15573,'tan',30*s,8,-50)
step(13); p(3710,'tan',0,0,-50)
step(14); p(77850,'black',0,0,-10,'U','L'); p('3070b','black',0,-8,-10); p(85861,'black',0,-8,10); p(85861,'black',0,-8,-30); p(32828,'black',0,-16,-30,'U','L')
step(15); p(90370,'black',0,-16,10)
step(16); p(3666,'black',0,8,-90)
for s in(-1,1): p(85861,'lbg',50*s,0,-90)
step(17); p(3666,'red',0,-8,-90)
for s,o,i in W: p(36841,'lbg',50*s,-8,-70,'U',o)
step(18)
for s in(-1,1): p(35480,'lbg',50*s,-16,-80,'U','L')
step(19); p(3001,'black',0,-24,-60)
step(20)
for s,o,i in W:
  p(3666,'black',72*s,2,0,o,'U'); p(6636,'red',80*s,2,-20,o,'U'); p(85861,'black',72*s,2,-70,o,'U')
step(21); p(3668,'dbg',0,-16,-120); p(3023,'green',0,0,-110)
for s in(-1,1): p(3749,'tan',60*s,-6,-120,'U','F' if s>0 else 'B')
step(22); p(3710,'tan',0,-8,-110)
step(23); p(3022,'brown',0,-16,-100)
step(24)
for s in(-1,1): p(4070,'tan',10*s,-16,-130)
step(25)
for s in(-1,1): p(3386,'lbg',30*s,-8,-130); p(77850,'black',30*s,-16,-110,'U','L')
step(26)
for s,o,i in W: p(60897,'black',30*s,-2,-148,'B',o); p(20482,'red',50*s,-2,-148,'F','U')
step(27); p(3031,'black',0,-24,-120)
step(28); p(3020,'lbg',0,-32,-100,'U','L')
step(29)
for s in(-1,1):
  for z in(-80,-120): p(35480,'lbg',30*s,-32,z,'U','L')
step(30)
for s in(-1,1): p(99780,'black',20*s,-32,-150)
step(31)
for s,o,i in W: p(3387,'red',60*s,-40,-120,'U',o)
step(32); p(3460,'red',0,-40,-150)
step(33)
for s in(-1,1): p(3024,'red',70*s,-40,-90)
step(34); p(3023,'green',0,-6,-148,'B','U'); p(2540,'white',0,-6,-156,'B','D'); p('2412b','red',0,-6,-164,'B','U')
step(35); p(77845,'black',0,-34,-172,'B','U')
step(36); p(54200,'black',0,-16,-30,'U','F')
step(37)
for z in(-90,-110,-130): p(15573,'black',0,-40,z)
for s in(-1,1): p(44861,'black',10*s,-40,-60,'U','R')
step(39); p(63864,'black',20,-16,30); p('3829c01','black',-30,-16,30,'U','F')
step(40)
for s in(-1,1): p(3710,'red',70*s,-48,-120,'U','L')
step(41)
for s,o,i in W:
  p(3666,'red',62*s,-16,-20,'U',o); p(2921,'red',62*s,-40,-70,'U',i); p(60477,'red',62*s,-40,10,'U','B'); p(86996,'red',62*s,-32,30); p(61252,'red',62*s,-40,30,'U','F'); p(6636,'red',62*s,-48,-20,'U',o)
step(38)
tl=np.radians(11); up=np.array([0,-np.cos(tl),-np.sin(tl)]); fw=np.array([0,-np.sin(tl),np.cos(tl)])
for s in(-1,1):
  c=np.array([30*s,2,-30.])+22*up-2*fw
  P.append(('48336','red',c+0*fw,ori(fw,-up),38)); P.append(('15068','red',c-0*fw,ori(fw,up),38))
step(43)
for s in(-1,1): p(77845,'black',50*s,-40,-100,'U','L'); p(35480,'lbg',50*s,-48,-80,'U','L')
step(44)
for s in(-1,1):
  p(77844,'black',50*s,-48,-150,'U','B' if s<0 else 'R')
step(45); p(35480,'lbg',0,-48,-100,'U','L'); p(30162,'lbg',0,-54,-90,'U','F'); p(24246,'lbg',0,-56,-110,'U','B')
step(46); p(3023,'clear',0,-56,-150)
for s in(-1,1): p(35787,'red',40*s,-56,-140,'U','B' if s<0 else 'R')
step(47)
for s,o,i in W: p(63864,'red',70*s,-56,-130,'U',o)
step(48); p(5091,'red',70,-56,-80,'U','R'); p(5092,'red',-70,-56,-80,'U','R')
step(49)
# Heckfenster: Achse a (vorn-oben), am Bügel in den Klipsen drehbar
th=np.radians(11); a=np.array([0,-np.sin(th),np.cos(th)]); dn=np.array([0,np.cos(th),np.sin(th)])
R0=np.array([0,-46,-50.])-86*a-22*dn
def q(part,col,h,f): 
    P.append((part,col,R0+h*a,ori(a,f),STEP[0]))
q('87544','clear',72,dn); q('3023','clear',80,-dn); q('48336','red',88,dn); q('2412b','red',96,-dn)
step(50)
for s in(-1,1): p(3005,'black',30*s,-56,-130); p('3070b','clear',30*s,-64,-130)
step(51)
for s in(-1,1):
  x=30*s
  p(87087,'dbg',x,-56,-50); p(86996,'red',x,-72,-50); p('3070b','red',x,-80,-50)
  p(36840,'black',x,-46,-68,'B','U'); p(85861,'lbg',x,-46,-76,'B','U'); p(87087,'dbg',x,-56,-86)
  p(3024,'black',x,-68,-70); p('3070b','clear',x,-76,-70)
  p(3024,'black',x,-64,-86); p('3070b','clear',x,-72,-86)
  p(36840,'black',x,-46,-104,'B','U'); p(85861,'lbg',x,-46,-112,'B','U'); p('3070b','clear',x,-68,-106)
step(52); p(5091,'clear',20,-64,-150,'U','B'); p(5092,'clear',-20,-64,-150,'U','F')
step(53)
for s in(-1,1): p(3024,'red',50*s,-56,-50.3)
p(3388,'red',50,-48.8,-90.3,'U','B'); p(3389,'red',-50,-48.8,-90.3,'U','B')
step(54)
for s in(-1,1): p(85861,'yellow',50*s,-16,70)
step(55)
p(4304,'white',0,-24,70,'U','F'); p(3023,'yellow',0,-24,50); p(4304,'white',0,-40,50,'U','B'); p(85984,'black',0,-34,36,'B','U')
step(56)
p(3386,'lbg',-30,-24,50,'U','L'); p(86996,'red',-30,-40,50); p(54200,'black',-30,-39.4,47.5,'U','B')
step(57)
p(3386,'lbg',30,-24,50,'U','R'); p(3386,'lbg',30,-40,50,'U','B'); p('3070b','black',30,-48,50); p(54200,'black',30,-34,40,'B','U')
for s,o,i in W: p(35480,'black',48*s,-28,50,o,'F')
step(58)
for s,o,i in W: p(78258,'tan',54*s,-18,50,o,'F')
step(59)
for s,o,i in W: p(4735,'red',72*s,-18,50,o,'U')
step(60)
for s,o,i in W: p(63864,'red',80*s,-18,50,o,'F')
step(61)
for s in(-1,1): p(60477,'black',30*s,-32,70,'U','F')
step(62)
for s,o,i in W: p(3387,'red',60*s,-40,100,'U',o); p(3023,'yellow',50*s,-40,100,'U',o)
step(63); p(3460,'red',0,-40,70)
step(64); p(3022,'black',0,-48,60); p(5092,'black',-40,-48,70,'U','F'); p(5091,'black',40,-48,70,'U','B')
step(65)
for s,o,i in W: p('3069b','red',70*s,-48,80,'U',o)
p(5092,'red',50,-48,80,'U','L'); p(5091,'red',-50,-48,80,'U','L')
step(66)
for s in(-1,1): p(15068,'red',60*s,-32,120,'U','F')
step(67)
p(3710,'dbg',0,2,148,'F','U'); p(3666,'black',0,2,156,'F','U')
for s,o,i in W: p(36840,'dbg',50*s,2,148,'F',o); p(77850,'dtan',30*s,2,140,'F','U')
for x in(-30,-10,10,30): p(20482,'dbg',x,2,164,'F','U')
step(68)
for s in(-1,1): p(99780,'red',20*s,4,182,'U','B'); p(85984,'black',20*s,4,182,'U','F')
step(69)
for s,o,i in W: p(4070,'black',50*s,2,180,'F',o); p(3024,'black',64*s,2,170,o,'U'); p(3024,'black',72*s,2,170,o,'U')
step(70)
for s,o,i in W: p(79389,'black',72*s,2,150,o,'U'); p('3070b','orange',62*s,-20,150); p('3070b','clear',42*s,-20,150)
step(71)
p(24299,'red',80,-8,160,'R','F'); p(24307,'red',-80,-8,160,'L','F')
step(72)
for s,o,i in W: p(3024,'black',50*s,2,188,'F','U'); p(11477,'red',60*s,2,180,'F',o)
step(74)
p(3023,'yellow',0,-18,92,'F','U'); p(3937,'white',0,-18,116,'F','U')
th=np.radians(22); ha=np.array([0,np.sin(th),np.cos(th)]); hd=np.array([0,np.cos(th),-np.sin(th)]); H=np.array([0,-29.4,95.6])
def h(part,col,x,y,z,f=None):
    P.append((str(part),col,H+hd*y+ha*z+np.array([x,0,0.]),ori(-hd,ha if f is None else f),STEP[0]))
h(6134,'brown',0,0,10,-ha)
step(75)
h(3020,'lbg',0,-8,20); h(88930,'red',0,-8,0,-ha); h(26601,'black',-20,-16,40); h(26601,'black',20,-16,40,'R'); h(32803,'black',0,-16,70)
h(1748,'red',0,-24,30); h(25269,'red',-30,-24,30); h(25269,'red',30,-24,30,'R')
step(76); h(4162,'red',0,-24,50)
step(77); h(87079,'red',0,-24,80)
step(78); p(3034,'black',0,-12,-180,'D','B')
step(79)
for s,o,i in W: p(3023,'red',70*s,-4,-180,'D',o); p(36840,'dbg',50*s,-4,-170,'D','F')
step(80)
for s in(-1,1): p(61409,'red',70*s,-4,-180,'D','B'); p(11477,'red',50*s,-4,-180,'D','B')
step(81); p(41740,'red',0,-4,-190,'D','B')
for s in(-1,1): p(15712,'dbg',30*s,-4,-170,'D','B')
step(82); p(30374,'black',40,2,-170,'R','U')
step(83)
for s,o,i in W: p(54200,'red',30*s,-4,-190,'D',o)
step(84)
for x in(-15,0,15): p(11090,'silver',x,2,-170,'F','U')
step(86); p(3710,'tan',0,-34,-172,'B','D')
for s in(-1,1): p(99781,'lbg',20*s,-34,-180,'B','D'); p(99780,'black',20*s,-34,-188,'B','D'); p('2412b','black',20*s,-34,-196,'B','D')
step(87)
for s in(-1,1): p(73825,'black',70*s,-34,-168,'B','D')
step(89); p(5090,'black',0,-34,-168,'B','U')
for s in(-1,1): p('2412b','red',20*s,-56,-170)
step(90); p(2431,'red',0,-56,-190)
step(91)
for s,o,i in W: p(99780,'red',50*s,-56,-180,'U',o)
step(92)
for s in(-1,1): p(77808,'black',60*s,-34,-192,'B','U'); p(98138,'tred',50*s,-34,-200,'B','U'); p(98138,'orange',70*s,-34,-200,'B','U')
step(94)
for s,o,i in W: p(3023,'red',72*s,-58,-180,o,'U'); p(15068,'red',64*s,-68,-180,o,'U')
step(95); p(69729,'red',0,-84,-180)
for s,o,i in W: p(99780,'red',50*s,-76,-180,'U',o)
step(97)
for s,o,i in W: p(15210,'red',70.3*s,-34,-176,'U',o)
step(101); p(65633,'clear',0,-80,-29.8,'U','F')
step(100); p(80326,'red',20,12,-160,'R','B')
step(102)
for s,o,i in W: p(80179,'red',64*s,-58,50,o,'B')

# ─── Aufdruck der Kabine: rotes Dach und Fensterrahmen als eigene dünne Schale (65633d) ───
geo = {}
def load(i):
    if i not in geo: geo[i] = json.load(open(f'{ROOT}/catalog/geo/{i}.json'))
    return geo[i]
def roof():
    d = load('65633'); v = np.array(d['positions'], float).reshape(-1, 3); T = v[np.array(d['indices']).reshape(-1, 3)]
    N = np.cross(T[:,1]-T[:,0], T[:,2]-T[:,0]); A = np.linalg.norm(N, axis=1); N /= A[:,None] + 1e-9
    def clip(poly, n, c):                    # behält n·p >= c
        out = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            da, db = a @ n - c, b @ n - c
            if da >= 0: out.append(a)
            if da * db < 0: out.append(a + (b - a) * da / (da - db))
        return out
    out = []
    def add(poly, n):
        poly = [q + n * 0.3 for q in poly]
        for k in range(1, len(poly) - 1): out.append([poly[0], poly[k], poly[k + 1]])
    side = [i for i in range(len(T)) if A[i] > 1 and abs(abs(N[i][0]) - .7) < .1 and N[i][1] < -.6]
    front = [i for i in range(len(T)) if A[i] > 1 and .1 < abs(N[i][0]) < .35 and N[i][1] < -.8 and N[i][2] < -.2 and abs(T[i][:,0]).max() > 45]
    edge = {}                                # A-Säule: gemeinsame Kante von Scheibe und Seitenfenster
    for s in (-1, 1):
        a = {tuple(q.round(1)) for i in side for q in T[i] if q[0] * s > 0}; b = {tuple(q.round(1)) for i in front for q in T[i] if q[0] * s > 0}
        k = sorted(a & b, key=lambda q: q[2]); edge[s] = (np.array(k[0]), np.array(k[-1]))
    x = lambda *q: np.array(q, float)
    for i in range(len(T)):
        n, t = N[i], [q for q in T[i]]
        if A[i] < 1e-3: continue
        if n[1] < -.98 and max(q[1] for q in t) < .5: add(t, n)                                  # Dach
        elif abs(n[0]) > .98 and n[0] * t[0][0] > 0 and max(abs(q[0]) for q in t) > 58: add(t, n)  # Schweller
        elif n[2] > .98 and max(q[2] for q in t) > 9: add(t, n)                                   # hintere Kante
        elif i in side or i in front:
            s = 1 if n[0] > 0 else -1; a, b = edge[s]; along = (b - a) / np.linalg.norm(b - a); w = np.cross(n, along)
            if w @ (np.mean(t, 0) - a) < 0: w = -w
            pillar = clip(t, -w, -(w @ a) - 4.5)
            if len(pillar) > 2: add(pillar, n)
            if i in side:
                rest = clip(t, w, w @ a + 4.5)
                rear = clip(rest, x(0, 0, 1), 1) if len(rest) > 2 else []
                if len(rear) > 2: add(rear, n)
                low = clip(clip(rest, x(0, 0, -1), -1), x(0, 1, 0), 18) if len(rest) > 2 else []
                if len(low) > 2: add(low, n)
    q = np.array(out).reshape(-1, 3).round(3)
    r = {'positions': q.flatten().tolist(), 'indices': list(range(len(q))), 'bbox': [*q.min(0).tolist(), *q.max(0).tolist()]}
    json.dump(r, open(f'{ROOT}/catalog/geo/65633d.json', 'w'), separators=(',', ':')); geo['65633d'] = r
roof(); step(101); t, R = next((q[2], q[3]) for q in P if q[0] == '65633'); P.append(('65633d', 'red', t, R, 101))

# ─── LDraw → Editor: x, −y, −z; Lage = Mitte der Hülle, Unterkante. Siehe catalogGeometry in engine.js ───
HEX = dict(black='#1B2A34', red='#B40000', dbg='#595D6B', lbg='#AFB5C7', tan='#DFC176', dtan='#958A73', green='#257A3E', yellow='#F2CD37',
           brown='#82422A', white='#FFFFFF', clear='#FCFCFC', orange='#F08F1C', tred='#C91A09', silver='#A5A9B4')
F = np.diag([1., -1, -1]); GROUND = 24       # Unterkante der Reifen
def quat(m):
    w = np.sqrt(max(0, 1 + m[0,0] + m[1,1] + m[2,2])) / 2; q = np.sqrt(np.maximum(0, 1 + 2 * np.diag(m) - np.trace(m))) / 2
    if w > 1e-3: q = np.copysign(q, [m[2,1]-m[1,2], m[0,2]-m[2,0], m[1,0]-m[0,1]])
    else:
        k = int(np.argmax(q)); q = np.array([q[k] if j == k else (m[k,j] + m[j,k]) / (4 * q[k]) for j in range(3)])
    return [round(float(v), 6) for v in (*q, w)]
# Räder sitzen an den Lochsteinen (3668); der Boden kommt zuerst, an ihm rastet das Auto ein
P.sort(key=lambda q: q[4]); rows = []; hosts = []
for part, col, t, R, _ in P:
    b = load(part)['bbox']; Q = F @ R @ F
    c = np.array([(b[0] + b[3]) / 2, -b[4], -(b[2] + b[5]) / 2]); half = np.array([(b[3] - b[0]) / 2, 0, (b[5] - b[2]) / 2]); h = b[4] - b[1]
    corner = np.array([[x * half[0], y * h, z * half[2]] for x in (-1, 1) for y in (0, 1) for z in (-1, 1)]) @ Q.T
    pos = (Q @ c + F @ t + [0, GROUND, 0]) / 20
    turn = next((k * 90 for k, (cs, sn) in enumerate([(1, 0), (0, 1), (-1, 0), (0, -1)]) if np.allclose(Q, [[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]], atol=1e-4)), None)
    w, d = max(1, round(half[0] / 10 + 1e-6)), max(1, round(half[2] / 10 + 1e-6))
    if turn is None: pos += np.array([(corner[:,0].min() + corner[:,0].max()) / 2, corner[:,1].min(), (corner[:,2].min() + corner[:,2].max()) / 2]) / 20
    if part == '3668': hosts.append(len(rows))
    rows.append([part, 'brick', w, d, HEX[col], *(round(float(v), 4) for v in (pos[0], pos[2], pos[1])), turn or 0, quat(Q) if turn is None else 0, 'f40'])
n = len(rows)
for h in hosts: rows += [['sc-29117b', 'rad', h, k, HEX['silver']] for k in (0, 1)]
json.dump({'v': 1, 'g': {'kind': 'none'}, 's': rows}, open(f'{ROOT}/data/f40.json', 'w'), separators=(',', ':'))
print(n, 'Teile,', sum(1 for r in rows if len(r) > 9 and r[9]), 'davon gedreht;', len(rows) - n, 'Räder')
