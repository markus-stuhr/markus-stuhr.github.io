// Verbindungen: wo Teile aneinander passen (data/conn.json, tools/build_conn.py) und wie ein Teil in der Hand dort sitzt.
// Eine Lage ist immer die Matrix der Teile-Geometrie in der Welt (Ursprung: Mitte, Unterkante). 1 = eine Noppe = 20 LDU.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PAIR = { s: 'S', S: 's', b: 'B', B: 'b', p: 'P', P: 'p', a: 'A', A: 'a', h: 'h', o: 'O', O: 'o' };
const STUD = { s: 1, S: 1 };
let DATA = {};
export const ready = fetch('data/conn.json?v=2').then(r => r.json()).then(d => { DATA = d; frames.clear(); }).catch(() => {});

// ─── Anschlüsse und Raumbedarf eines Teils in seinem eigenen System ──────────
const frames = new Map();
export function frame(part) {
  const key = part.partId ? part.partId : `${part.type}|${part.w}|${part.d}|${part.h}`;
  if (frames.has(key)) return frames.get(key);
  const list = [], raw = part.partId && DATA[part.partId]; let vol = null;
  if (raw) {
    const c = part.origin || raw.c;
    for (const k in PAIR) {
      const a = raw[k] || [], n = STUD[k] ? 6 : 7;
      for (let i = 0; i < a.length; i += n) list.push({ k, p: V(a[i] - c[0], a[i+1] - c[1], a[i+2] - c[2]).divideScalar(20), d: V(a[i+3], a[i+4], a[i+5]).normalize(), h: STUD[k] ? 0 : k === 'h' ? 0 : a[i+6] / 20, fam: k === 'h' ? a[i+6] : 0 });
    }
    const [x, y, z, nx, ny, nz, b] = raw.v, bin = atob(b), at = i => bin.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1;
    vol = { o: V(x - c[0], y - c[1], z - c[2]).divideScalar(20), n: [nx, ny, nz], at: (i, j, k) => at((i * ny + j) * nz + k) };
  } else if (!part.partId) {
    for (let i = 0; i < part.w; i++) for (let j = 0; j < part.d; j++) {
      const x = i - (part.w - 1) / 2, z = j - (part.d - 1) / 2;
      list.push({ k: 'S', p: V(x, 0, z), d: V(0, -1, 0), h: 0 });
      if (part.type === 'brick' || part.type === 'plate') list.push({ k: 's', p: V(x, part.h, z), d: V(0, 1, 0), h: 0 });
    }
    const n = [part.w * 2, Math.max(1, Math.round(part.h / .2)), part.d * 2];
    vol = { o: V(-part.w / 2, 0, -part.d / 2), n, at: () => 1 };
  }
  // Mittige Röhren zählen als „halbe Noppe“: erlaubt, aber nicht die erste Wahl
  const S = list.filter(c => c.k === 'S' && Math.abs(c.d.y) > .9), full = S.filter(c => S.some(e => e !== c && Math.abs(e.p.y - c.p.y) < .01 && Math.abs(Math.hypot(e.p.x - c.p.x, e.p.z - c.p.z) - .5) < .02));
  if (full.length) {
    const x0 = Math.min(...S.map(c => c.p.x)), z0 = Math.min(...S.map(c => c.p.z));
    for (const c of full) c.half = Math.abs((c.p.x - x0) % 1 - .5) < .1 || Math.abs((c.p.z - z0) % 1 - .5) < .1;
  }
  const cells = [];
  if (vol) for (let i = 0; i < vol.n[0]; i++) for (let j = 0; j < vol.n[1]; j++) for (let k = 0; k < vol.n[2]; k++) if (vol.at(i, j, k)) cells.push(V(vol.o.x + (i + .5) * .5, vol.o.y + (j + .5) * .2, vol.o.z + (k + .5) * .5));
  const f = { list, vol, cells, known: !!vol };
  if (raw || !part.partId) frames.set(key, f);
  return f;
}
export const toWorld = (c, m) => ({ ...c, own: c, p: c.p.clone().applyMatrix4(m), d: c.d.clone().transformDirection(m) });

// ─── Passt da schon etwas? Zählt Zellen, die in einem anderen Teil stecken ───
export function overlap(f, m, others) {
  if (!f.cells.length) return 0;
  const pts = f.cells.map(c => c.clone().applyMatrix4(m)), box = new THREE.Box3().setFromPoints(pts); let n = 0;
  const q = V();
  for (const o of others) {
    if (!o.f.vol || !o.box.intersectsBox(box)) continue;
    const v = o.f.vol;
    for (const p of pts) {
      if (!o.box.containsPoint(p)) continue;
      q.copy(p).applyMatrix4(o.inv).sub(v.o);
      const x = q.x / .5, y = q.y / .2, z = q.z / .5, e = .12;                  // knapp am Rand zählt nicht
      const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
      if (i < 0 || j < 0 || k < 0 || i >= v.n[0] || j >= v.n[1] || k >= v.n[2] || !v.at(i, j, k)) continue;
      const inside = (a, b, c) => a >= 0 && b >= 0 && c >= 0 && a < v.n[0] && b < v.n[1] && c < v.n[2] && v.at(a, b, c);
      if ((x - i < e && !inside(i - 1, j, k)) || (x - i > 1 - e && !inside(i + 1, j, k)) || (y - j < e && !inside(i, j - 1, k)) || (y - j > 1 - e && !inside(i, j + 1, k)) || (z - k < e && !inside(i, j, k - 1)) || (z - k > 1 - e && !inside(i, j, k + 1))) continue;
      n++;
    }
  }
  return n;
}

// ─── Lage aus Zielstelle und eigener Stelle ──────────────────────────────────
const AX = [V(1, 0, 0), V(0, 0, 1), V(0, 1, 0)];
// Senkrechte Bezugsrichtung zu einer Achse: erste Hauptrichtung, die quer dazu liegt
function side(axis, m) {
  for (const a of AX) { const e = a.clone(); if (m) e.transformDirection(m); if (Math.abs(e.dot(axis)) < .3) return e.addScaledVector(axis, -e.dot(axis)).normalize(); }
  return V(0, 0, 1);
}
const basis = (u, e) => new THREE.Matrix4().makeBasis(u, e, V().crossVectors(u, e));
/** t: Zielstelle (Welt), hostM: Lage des Ziels, h: eigene Stelle, roll in Grad, flip: Stab andersherum, slide: entlang der Achse */
export function poseAt(t, hostM, h, { roll = 0, flip = false, slide = 0 } = {}) {
  const s = STUD[t.k], n = t.d.clone(), U = s || !flip ? n.clone().negate() : n.clone();
  const E = side(n, s && Math.abs(n.y) > .999 && Math.abs(new THREE.Vector3(0, 1, 0).transformDirection(hostM).y) > .999 ? null : hostM);
  const R = basis(U, E).multiply(basis(h.d, side(h.d)).transpose());
  R.premultiply(new THREE.Matrix4().makeRotationAxis(n, THREE.MathUtils.degToRad(roll)));
  const p = t.p.clone().addScaledVector(n, slide).sub(h.p.clone().applyMatrix4(R));
  return R.setPosition(p);
}
// Wie weit darf ein Stab im Klips rutschen?
export function slideRange(t, h) { return STUD[t.k] || t.k === 'h' || t.k === 'o' || t.k === 'O' ? 0 : Math.max(0, Math.abs(t.h - h.h)); }

// ─── Kandidaten zur Stelle unter dem Zeiger, beste zuerst ────────────────────
/** held: frame, hit: { point, normal }, hosts: [{ b, m, f }] in der Nähe, others: für die Kollision, taken(t): schon belegt? */
export function options(held, hit, hosts, { others, taken, roll = 0, near = null, limit = 40 }) {
  const list = [], want = {}; for (const c of held.list) (want[c.k] ||= []).push(c);
  for (const host of hosts) for (const c of host.f.list) {
    const mine = want[PAIR[c.k]]; if (!mine) continue;
    const t = toWorld(c, host.m); let dist, along = 0;
    if (STUD[c.k]) {
      const v = hit.point.clone().sub(t.p), up = v.dot(t.d), flat = v.addScaledVector(t.d, -up).length();
      dist = Math.hypot(flat, up);
      const onStud = c.k === 's' && flat < .36 && up > -.45 && up < .3;      // auch durch eine hohle Noppe hindurch
      if (!onStud && (hit.normal.dot(t.d) < .6 || Math.abs(up) > .35)) continue;
      if (dist > 1.1) continue;
    } else {
      const reach = c.k === 'h' ? 1 : t.h; along = THREE.MathUtils.clamp(hit.point.clone().sub(t.p).dot(t.d), -reach, reach);
      dist = hit.point.distanceTo(t.p.clone().addScaledVector(t.d, along)); if (c.k === 'h' && host.b === hit.brick) dist = Math.min(dist, .5);   // Scharnier: das ganze Gegenstück zählt
      if (dist > (c.k === 'h' ? .8 : .55)) continue;
      dist = Math.max(0, dist - .2);
    }
    if (taken(t)) continue;
    for (const h of mine) {
      if (h.fam + c.fam) continue;                                               // Scharnier: nur das Gegenstück
      if (STUD[c.k]) { list.push({ t, h, host, dist, flips: [false] }); continue; }
      const r = slideRange(t, h); let s = THREE.MathUtils.clamp(Math.round(along * 4) / 4, -r, r);
      if (h.k === 'b' && t.h < .15) s = r;                                        // Stab steckt mit dem Ende im Loch
      if (h.k === 'B' && h.h < .15) s = along < 0 ? -r : r;                       // hohle Noppe aufs Stabende
      if ('pP'.includes(h.k)) s = 0;                                              // Pin: Bund liegt am Loch an
      list.push({ t, h, host, dist, slide: s, flips: [false, true] });
    }
  }
  const mid = held.mid ||= (held.vol ? V(held.vol.o.x + held.vol.n[0] / 4, 0, held.vol.o.z + held.vol.n[2] / 4) : V());
  const out = [];
  for (const o of list) for (const flip of o.flips) for (const turn of STUD[o.t.k] || near ? [0] : [0, 90, 180, 270]) {     // um einen Stab herum passt es oft nur auf einer Seite
    let r = roll + turn;
    if (near) { let best = -2; for (let k = 0; k < 360; k += 90) { const q = new THREE.Quaternion().setFromRotationMatrix(poseAt(o.t, o.host.m, o.h, { roll: k, flip, slide: o.slide })), a = Math.abs(q.dot(near)); if (a > best + 1e-3) { best = a; r = k + roll; } } o.fit = best; }
    const m = poseAt(o.t, o.host.m, o.h, { roll: r, flip, slide: o.slide || 0 }), c = mid.clone().applyMatrix4(m).sub(hit.point), n = o.t.d;
    const away = STUD[o.t.k] ? c.addScaledVector(n, -c.dot(n)).length() : 0;
    out.push({ ...o, flip, roll: r - roll, turn, m, score: away + o.dist * .5 + (o.h.half ? .3 : 0) + (flip ? .05 : 0) + (turn ? .1 : 0) - (near && !STUD[o.t.k] ? o.fit * .3 : 0) });
  }
  out.sort((a, b) => a.score - b.score); out.length = Math.min(out.length, limit);
  const studs = hosts.flatMap(h => h.f.list.filter(c => c.k === 's' || c.k === 'S').map(c => toWorld(c, h.m)));
  const seen = [];
  for (const o of out) {
    o.hits = overlap(held, o.m, others); o.mates = 0;
    if (STUD[o.t.k]) for (const c of held.list) if (STUD[c.k] && !c.half) { const w = toWorld(c, o.m); if (studs.some(s => s.k === PAIR[c.k] && s.p.distanceToSquared(w.p) < .002 && s.d.dot(w.d) < -.99)) o.mates++; }
    o.score += (o.hits > 1 ? 3 + Math.min(o.hits, 40) * .02 : 0) - .25 * Math.min(o.mates, 4);
  }
  return out.sort((a, b) => a.score - b.score).filter(o => { const e = o.m.elements; if (seen.some(s => s.every((v, i) => Math.abs(v - e[i]) < .02))) return false; seen.push([...e]); return true; });
}

// ─── Wer hängt an wem? ───────────────────────────────────────────────────────
/** items: [{ b, m, f }] → Map b → Liste { b, c (eigene Stelle), o (fremde Stelle) } */
export function graph(items) {
  const G = new Map(items.map(i => [i.b, []])), grid = new Map(), axial = [], key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
  for (const i of items) for (const c of i.f.list) {
    const w = toWorld(c, i.m); w.b = i.b;
    if (!STUD[c.k]) { axial.push(w); continue; }
    const k = key(Math.round(w.p.x * 4), Math.round(w.p.y * 4), Math.round(w.p.z * 4)); (grid.get(k) || grid.set(k, []).get(k)).push(w);
  }
  const link = (a, b) => { G.get(a.b).push({ b: b.b, c: a, o: b }); G.get(b.b).push({ b: a.b, c: b, o: a }); };
  for (const l of grid.values()) for (const a of l) if (a.k === 's') {
    const r = [a.p.x, a.p.y, a.p.z].map(v => { const g = v * 4, n = Math.round(g); return Math.abs(g - n) > .3 ? [n, n + Math.sign(g - n)] : [n]; });
    for (const x of r[0]) for (const y of r[1]) for (const z of r[2]) for (const b of grid.get(key(x, y, z)) || []) if (b.k === 'S' && b.b !== a.b && a.p.distanceToSquared(b.p) < .006 && a.d.dot(b.d) < -.98) link(a, b);
  }
  const fem = axial.filter(c => 'BPAO'.includes(c.k) || c.fam < 0);
  for (const a of axial) if ('bpao'.includes(a.k) || a.fam > 0) for (const b of fem) if (b.k === PAIR[a.k] && b.b !== a.b && !(a.fam + b.fam)) {
    const v = b.p.clone().sub(a.p), s = v.dot(a.d); if (Math.abs(s) > a.h + b.h + .02) continue;
    if (a.k === 'o' ? v.length() < .1 : Math.abs(a.d.dot(b.d)) > .98 && v.addScaledVector(a.d, -s).lengthSq() < .006) link(a, b);
  }
  return G;
}
