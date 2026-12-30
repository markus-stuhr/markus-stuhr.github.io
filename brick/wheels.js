// Räder (selbst modelliert, Maße nach den Originalteilen) und Achsplatten mit ihren Zapfen.
// Einheiten: 1 = eine Noppe = 8 mm. Radachse = x, Ursprung = Nabe innen, +x zeigt nach außen.
import * as E from './engine.js?v=8';

const TAU = Math.PI * 2;
// Profil [[Radius, x], …] um die x-Achse drehen; warp(i, winkelIndex) verändert den Radius (Profilblöcke)
function lathe(out, prof, angles, warp) {
  const pt = (i, a) => { const r = prof[i][0] * (warp ? warp(i, a) : 1), w = angles[a % angles.length]; return [prof[i][1], r * Math.cos(w), r * Math.sin(w)]; };
  for (let a = 0; a < angles.length; a++) for (let i = 0; i < prof.length - 1; i++) {
    const p = pt(i, a), q = pt(i + 1, a), r = pt(i + 1, a + 1), s = pt(i, a + 1);
    out.push(...p, ...r, ...q, ...p, ...s, ...r);
  }
}
const round = n => Array.from({ length: n }, (_, i) => i / n * TAU);

// Speiche: Quader von r0 bis r1, Breite b0 → b1, Tiefe x0..x1
function spoke(out, w, r0, r1, b0, b1, x0, x1) {
  const c = Math.cos(w), s = Math.sin(w), P = (r, b, x) => [x, r * c - b * s, r * s + b * c];
  const v = [P(r0, -b0, x0), P(r1, -b1, x0), P(r1, b1, x0), P(r0, b0, x0), P(r0, -b0, x1), P(r1, -b1, x1), P(r1, b1, x1), P(r0, b0, x1)];
  for (const [a, b, c2, d] of [[4, 5, 6, 7], [0, 3, 2, 1], [0, 1, 5, 4], [3, 7, 6, 2]]) out.push(...v[a], ...v[b], ...v[c2], ...v[a], ...v[c2], ...v[d]);
}

function build({ D, W, R, lugs = 0, spokes = 0, deep = 0.12 }) {
  const ro = D / 16, w = W / 8, rr = R / 16, x0 = -0.17, x1 = x0 + w, T = [], F = [];
  // Reifen: Lauffläche mit runden Schultern, Flanken nach innen zur Felge
  const k = Math.min(0.13, (ro - rr) * 0.4), xm = (x0 + x1) / 2, ri = rr * 0.97;
  const arc = (x, s) => [0, 1, 2, 3, 4].map(i => { const a = i / 4 * Math.PI / 2; return [ro - k + k * Math.sin(a), x + s * k * (1 - Math.cos(a))]; });
  const left = [[ri, x0 + 0.05], [ri + 0.03, x0], ...arc(x0, 1)], right = [...arc(x1, -1).reverse(), [ri + 0.03, x1], [ri, x1 - 0.05]];
  if (!lugs) lathe(T, [...left, ...right, left[0]], round(80));
  else {
    // Zwei Reihen Profilblöcke, gegeneinander versetzt; doppelte Winkel ergeben senkrechte Blockkanten
    const half = (prof, shift) => {
      const ang = [], hi = [];
      for (let i = 0; i < lugs; i++) for (const [f, h] of [[0, 1], [0.3, 1], [0.6, 1], [0.6, 0], [0.8, 0], [1, 0]]) { ang.push((i + f + shift) / lugs * TAU); hi.push(h); }
      lathe(T, prof, ang, (i, a) => prof[i][0] > ro - k * 0.75 ? (hi[a % hi.length] ? 1 : 1 - 0.075 / ro) : 1);
    };
    half([...left, [ro, xm - 0.03], [ro - k * 0.8, xm - 0.03]], 0);
    half([[ro - k * 0.8, xm + 0.03], [ro, xm + 0.03], ...right], 0.5);
    lathe(T, [[ro - k * 0.8, xm - 0.03], [ro - k * 0.8, xm + 0.03]], round(80));
    lathe(T, [right.at(-1), left[0]], round(80));
  }
  // Felge: Ring mit Lippe, Boden, Nabe mit Loch, Speichen
  const o = x1 + 0.015, A = round(64), rb = rr * 0.84, bottom = o - deep - 0.12;
  lathe(F, [[rr, x0 + 0.02], [rr, o - 0.03], [rr * 0.985, o], [rr * 0.9, o], [rb, o - 0.05], [rb, bottom], [0.0001, bottom]], A);
  lathe(F, [[0.0001, 0], [rr, 0], [rr, x0 + 0.02]], A);
  const rh = Math.min(0.24, rr * 0.42), top = o - 0.05;
  lathe(F, [[rh, bottom], [rh, top - 0.03], [rh - 0.03, top], [0.1, top], [0.1, top - 0.1], [0.0001, top - 0.1]], round(40));
  for (let i = 0; i < spokes; i++) spoke(F, i / spokes * TAU, rh * 0.8, rb * 1.02, Math.min(0.1, 0.55 / spokes), Math.min(0.075, 0.42 / spokes), bottom - 0.01, top - 0.02);
  return { tyre: E.prepareGeometry(new Float32Array(T)), rim: E.prepareGeometry(new Float32Array(F)), r: ro, w };
}

// D/W = Reifen-Durchmesser und -Breite in mm, R = Felgen-Durchmesser
export const WHEELS = {
  'wheel-14-6':  { D: 14, W: 6, R: 11, spokes: 8 },
  'wheel-15-6':  { D: 15, W: 6, R: 8.5, lugs: 16, spokes: 4 },
  'wheel-14-9':  { D: 14, W: 9, R: 9, spokes: 5, deep: 0.16 },
  'wheel-21-10': { D: 21, W: 9.9, R: 14, spokes: 6, deep: 0.16 },
  'wheel-21-12': { D: 21, W: 12, R: 12, lugs: 18, spokes: 5, deep: 0.2 },
};
// Speed-Champions-Rad: Felge 18976, Reifen 18977 und die steckbaren Radkappen (Geometrie LDraw)
export const CAPS = ['18978a', '18978b', '18979a', '18979b', '24308a', '24308b', '29117a', '29117b'];
WHEELS['sc'] = { cap: null }; WHEELS['sc-14769'] = { cap: '14769' };   // glatte Rundfliese als Radkappe (DeLorean)
 for (const c of CAPS) WHEELS['sc-' + c] = { cap: c };

const cache = {}, geo = {};
const part = id => (geo[id] ||= fetch(new URL(`catalog/geo/${id}.json`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete geo[id]; throw e; }));
// LDraw-Achse z (außen = −z) → Radachse x (außen = +x); dz: Lage des Teils auf der Reifenachse
function turn(d, dz) {
  const P = new Float32Array(d.indices.length * 3), p = d.positions;
  d.indices.forEach((v, i) => { P[i*3] = (14 - p[v*3+2] - dz) / 20 - 0.17; P[i*3+1] = -p[v*3+1] / 20; P[i*3+2] = -p[v*3] / 20; });
  return E.prepareGeometry(P);
}
// Rundfliese: Oberseite (y = 0) zeigt nach außen
function tile(d) {
  const P = new Float32Array(d.indices.length * 3), p = d.positions;
  d.indices.forEach((v, i) => { P[i*3] = 1.2 - p[v*3+1] / 20; P[i*3+1] = p[v*3+2] / 20; P[i*3+2] = -p[v*3] / 20; });
  return E.prepareGeometry(P);
}
async function champion({ cap }) {
  const [t, r, c] = await Promise.all([part('18977'), part('18976'), cap && part(cap)]);
  const rim = turn(r, 6);
  return { tyre: turn(t, 0), rim: c ? cap === '14769' ? tile(c) : turn(c, -10) : rim, hub: c ? rim : null, r: 1.5, w: 1.4 };
}
// → { tyre, rim (in Wunschfarbe), hub? (dunkle Felge hinter der Radkappe), r, w }
export const wheelGeometry = async id => (cache[id] ||= WHEELS[id].cap !== undefined ? await champion(WHEELS[id]) : build(WHEELS[id]));

// Achsplatten: base = Unterkante in LDraw-Einheiten, h = Stapelhöhe, pins = Radnaben [x, z, Richtung x, Richtung z].
// Die Zapfenmitte liegt bei allen 5 LDU unter dem LDraw-Ursprung.
const pair = x => [[x, 0, 1, 0], [-x, 0, -1, 0]];
export const AXLES = {
  4600:  { base: 8,  h: 0.4, w: 2, d: 2, pins: pair(1.3) },
  2926:  { base: 8,  h: 0.4, w: 4, d: 1, pins: pair(2.3) },
  6157:  { base: 16, h: 0.4, w: 2, d: 2, pins: pair(1.8) },
  11002: { base: 16, h: 0.4, w: 2, d: 2, pins: pair(1.8) },
  39767: { base: 16, h: 0.4, w: 2, d: 2, pins: pair(1.83) },
  4488:  { base: 16, h: 0.8, w: 2, d: 2, pins: [[1.3, 0, 1, 0]] },
  67688: { base: 16, h: 0.8, w: 2, d: 2, pins: [[1.3, 0, 1, 0]] },
  66897: { base: 8,  h: 0.4, w: 2, d: 1, pins: [[0, 0.8, 0, 1]] },
  3668:  { base: 32, h: 1.6, w: 6, d: 2, p: 1.1, pins: pair(2.8) },   // Technic-Motorblock 2×6, Räder auf Pins in den Endlöchern
  '3668v': { base: 32, h: 1.6, w: 6, d: 2, p: 0.7, pins: pair(2.8) },   // wie 3668, Räder eine Plattenhöhe tiefer (Vorderachse des DeLorean)
  21445: { base: 8,  h: 0.4, w: 2, d: 1, pins: [[0, 0.8, 0, 1]] },
};
export const pinHeight = a => a.p ?? (a.base - 5) / 20;
