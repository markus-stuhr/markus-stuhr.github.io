// Comic-Pferd: Modell "Cartoon Horse with animations" von Jungle Jim (CC BY 4.0), verkleinert mit build_horse.py.
// Alle Bewegungen entstehen hier: Winkel in der Seitenansicht je Knochen, relativ zur Ruhehaltung.
// Positiv heißt: Bein nach vorn, Nase nach oben. Im Modellraum schaut das Pferd nach -z, die Hülle dreht es um.
import * as T from 'three';
const S = Math.sin, PI = Math.PI, TAU = PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (t, a, b) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); }, bump = (t, a, m, b) => sm(t, a, m) * (1 - sm(t, m, b));
export const SEAT = 'body_top0_034', SCALE = 0.8;
const GROUND = 1.042;

// Bein: s = Schwung, k = Beugung
const front = (o, q, s, k, x = 0) => { o[`leg_front_${q}_top1`] = [s * 0.75 + k * 0.35]; o[`leg_front_${q}_top2`] = [s * 0.25 + k * 0.55]; o[`leg_front_${q}_bot0`] = [-1.55 * k + x]; o[`leg_front_${q}_hoof`] = [-0.7 * k]; };
const hind = (o, q, s, k, x = 0) => { o[`leg_hind_${q}_top1`] = [s * 0.8 + k * 0.6]; o[`leg_hind_${q}_top2`] = [s * 0.15 - k * 1.05]; o[`leg_hind_${q}_bot0`] = [k * 0.95 + x]; o[`leg_hind_${q}_hoof`] = [-0.8 * k]; };
const tail = (o, lift, wave, t, side = 0) => { for (let i = 0; i < 5; i++) o['tail' + i] = [-(i < 2 ? lift * 0.5 : lift * 0.05) + S(t - i * 0.9) * wave * 0.5, 0, S(t * 1 - i * 0.7) * side]; };
const POSE = {
  Idle: [6, 48, (t) => { const a = t * TAU, o = {}; o.pos = [0, S(a * 2) * 0.006, 0]; o.neck0 = [S(a * 2) * 0.03 - bump(t, 0.5, 0.62, 0.8) * 0.18]; o.neck1 = [S(a * 2 - 0.5) * 0.03]; o.head0 = [S(a * 2 - 1) * 0.04 + bump(t, 0.5, 0.65, 0.8) * 0.15, bump(t, 0.12, 0.22, 0.42) * 0.3]; tail(o, 0.05, 0.05, a * 2, 0.12); const k = bump(t, 0.68, 0.76, 0.9); hind(o, 'left', 0.05 * k, 0.28 * k); return o; }],
  Walk: [1, 20, (t) => { const o = {}, L = (f, q, p) => { const a = (t + p) * TAU; f(o, q, S(a) * 0.42, Math.max(0, Math.cos(a)) * 0.42); }; L(hind, 'left', 0); L(front, 'left', 0.75); L(hind, 'right', 0.5); L(front, 'right', 0.25); o.pos = [0, S(t * 2 * TAU) * 0.018, 0]; o.body = [S(t * 2 * TAU + 1) * 0.02, 0, S(t * TAU) * 0.03]; o.neck0 = [S(t * 2 * TAU) * 0.07]; o.head0 = [-S(t * 2 * TAU) * 0.05]; tail(o, 0.2, 0.08, t * TAU, 0.12); return o; }],
  Gallop: [0.52, 20, (t) => { const o = {}, L = (f, q, p, m) => { const a = (t + p) * TAU; f(o, q, S(a) * m + 0.08, Math.max(0, Math.cos(a - 0.25)) * 0.85); }; L(hind, 'left', 0, 0.95); L(hind, 'right', 0.92, 0.95); L(front, 'left', 0.52, 1.0); L(front, 'right', 0.42, 1.0); const a = t * TAU; o.pos = [0, 0.09 + S(a * 1 + 2.6) * 0.1, 0]; o.body = [S(a + 0.6) * 0.13]; o.body_top1 = [S(a + 1.2) * 0.05]; o.neck0 = [-0.28 - S(a + 0.4) * 0.14]; o.neck1 = [-0.12 - S(a) * 0.1]; o.head0 = [0.28 + S(a) * 0.1]; tail(o, 1.25, 0.28, a, 0.06); return o; }],
  Gallop_Jump: [1, 28, (t) => { const o = {}, up = bump(t, 0.12, 0.45, 0.9), g = bump(t, 0, 0.12, 0.3), l = sm(t, 0.55, 0.85); o.pos = [0, -0.1 * g, 0]; o.body = [0.34 * bump(t, 0.05, 0.28, 0.55) - 0.3 * bump(t, 0.5, 0.72, 0.98)]; for (const q of ['left', 'right']) { const d = q === 'left' ? 0 : 0.12; front(o, q, 0.75 * up + 0.3 * l * (1 - sm(t, 0.85, 1)) + d * up, 0.85 * up * (1 - l)); hind(o, q, -0.9 * bump(t, 0.08, 0.35, 0.65) + 0.8 * bump(t, 0.55, 0.78, 1), 0.5 * g + 0.7 * bump(t, 0.4, 0.62, 0.9)); } o.neck0 = [-0.3 * up]; o.head0 = [0.2 * up]; tail(o, 1.1 * up + 0.1, 0.15, t * TAU, 0.05); return o; }],
  // Vorderhufe schlagen zu, Treffer bei etwa 45 %
  Attack_Kick: [1, 28, (t) => { const o = {}, r = bump(t, 0.02, 0.32, 0.8), h = bump(t, 0.3, 0.45, 0.7); o.pos = [0, 0.2 * r, 0.12 * r]; o.body = [0.55 * r]; front(o, 'left', 0.35 * r + 1.0 * h, 0.95 * r * (1 - h)); front(o, 'right', 0.2 * r + 0.95 * bump(t, 0.36, 0.52, 0.75), 0.95 * r * (1 - bump(t, 0.36, 0.52, 0.75))); for (const q of ['left', 'right']) hind(o, q, -0.45 * r, 0.12 * r); o.neck0 = [0.25 * r - 0.35 * h]; o.head0 = [-0.4 * r]; tail(o, 0.6 * r + 0.05, 0.15, t * TAU * 2, 0.1); return o; }],
  // Zurückzucken nach einem Treffer
  Idle_HitReact1: [0.8, 22, (t) => { const o = {}, r = bump(t, 0, 0.18, 0.9); o.pos = [0, -0.05 * r, 0.14 * r]; o.body = [0.1 * r, 0, 0.1 * S(t * 14) * (1 - t)]; for (const q of ['left', 'right']) { front(o, q, 0.3 * r, 0.12 * r); hind(o, q, 0.25 * r, 0.3 * r); } o.neck0 = [0.45 * r]; o.neck1 = [0.2 * r]; o.head0 = [0.3 * r - 0.5 * bump(t, 0.15, 0.4, 0.9), 0.3 * S(t * 16) * (1 - t) * r]; tail(o, 0.7 * r, 0.2, t * TAU * 2, 0.2); return o; }],
  // Steigen und Strampeln; das Aufrichten selbst macht kit.rear
  Idle_HitReact2: [1, 32, (t) => { const o = {}, r = sm(t, 0, 0.18) * (1 - sm(t, 0.82, 1)), p = t * TAU * 2.5; front(o, 'left', (0.75 + 0.45 * S(p)) * r, (0.6 - 0.35 * S(p)) * r); front(o, 'right', (0.75 - 0.45 * S(p)) * r, (0.6 + 0.35 * S(p)) * r); for (const q of ['left', 'right']) hind(o, q, -0.12 * r, 0.22 * r); o.neck0 = [0.22 * r + 0.08 * S(p) * r]; o.head0 = [-0.45 * r + 0.12 * S(p + 1) * r, 0.12 * S(p) * r]; tail(o, 0.6 * r + 0.05, 0.2, p, 0.2); return o; }],
  // Vorderbeine knicken ein, dann kippt es auf die Seite
  Death: [1.25, 36, (t) => { const o = {}, k = sm(t, 0, 0.35), f = sm(t, 0.25, 0.72), b = bump(t, 0.7, 0.8, 0.95) * 0.06; o.pos = [0.25 * f, -0.17 * k - 0.59 * f + b, 0]; o.body = [-0.3 * k * (1 - f), 0, -PI / 2 * f + b]; for (const [q, d] of [['left', 0], ['right', 0.25]]) { front(o, q, 0.35 * k + 0.25 * f * d * 4, 0.9 * k * (1 - f * 0.65) + d * 0.3 * f); hind(o, q, 0.3 * k - 0.35 * f + d * f, 0.75 * k * (1 - f * 0.65)); } o.neck0 = [0.2 * k - 0.45 * f, 0, -0.12 * f]; o.neck1 = [-0.1 * f, 0, -0.12 * f]; o.head0 = [0.15 * k - 0.1 * f, 0, -0.1 * f]; tail(o, 0.4 * k, 0.05, t * 6, 0.05); return o; }],
};

function clips(rest) {
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), q = new T.Quaternion(), r = new T.Quaternion(), v = new T.Vector3(), out = {};
  for (const [name, [dur, n, fn]] of Object.entries(POSE)) {
    const times = Array.from({ length: n + 1 }, (_, i) => i / n * dur), rot = {}, pos = [];
    for (let i = 0; i <= n; i++) {
      const o = fn(i / n), B = rest.body;
      for (const k in rest) { const [x = 0, y = 0, z = 0] = o[k] || []; r.setFromAxisAngle(X, x); if (y) r.premultiply(q.setFromAxisAngle(Y, y)); if (z) r.premultiply(q.setFromAxisAngle(Z, z)); const { P, L } = rest[k]; q.copy(P).invert().multiply(r).multiply(P).multiply(L); (rot[k] ||= []).push(q.x, q.y, q.z, q.w); }
      v.set(...(o.pos || [0, 0, 0])).applyQuaternion(q.copy(B.P).invert()).divideScalar(B.scale).add(B.pos); pos.push(v.x, v.y, v.z);
    }
    out[name] = new T.AnimationClip(name, dur, [...Object.keys(rot).map((k) => new T.QuaternionKeyframeTrack(rest[k].name + '.quaternion', times, rot[k])), new T.VectorKeyframeTrack(rest.body.name + '.position', times, pos)]);
  }
  return out;
}

// Dreiecke der Körperoberfläche an Ebenen abschneiden und nach außen versetzen: passt dadurch exakt
function cover(geo, planes, off, color, skip) {
  const A = geo.attributes, ix = geo.index.array, P = [], N = [], C = [], SI = [], SW = [], c = new T.Color(color);
  const get = (i) => ({ p: [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], n: [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], i });
  const mix = (a, b, t) => ({ p: a.p.map((x, k) => x + (b.p[k] - x) * t), n: a.n.map((x, k) => x + (b.n[k] - x) * t), i: t < 0.5 ? a.i : b.i });
  for (let f = 0; f < ix.length; f += 3) {
    if (skip && (skip(ix[f]) || skip(ix[f + 1]) || skip(ix[f + 2]))) continue;
    let poly = [get(ix[f]), get(ix[f + 1]), get(ix[f + 2])];
    for (const [ax, sg, d] of planes) { const o = [], e = (u) => sg * (u.p[ax] - d); for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ea = e(a), eb = e(b); if (ea >= 0) o.push(a); if (ea * eb < 0) o.push(mix(a, b, ea / (ea - eb))); } poly = o; if (!poly.length) break; }
    for (let i = 1; i + 1 < poly.length; i++) for (const u of [poly[0], poly[i], poly[i + 1]]) { P.push(...u.p.map((x, k) => x + u.n[k] * off)); N.push(...u.n); C.push(c.r, c.g, c.b); for (let k = 0; k < 4; k++) { SI.push(A.skinIndex.getComponent(u.i, k)); SW.push(A.skinWeight.getComponent(u.i, k)); } }
  }
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['skinWeight', SW, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); return g;
}

// An Texturnähten liegen Punkte doppelt: gemeinsame Normale, sonst reißt die Decke dort auf
function weld(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2000)).join(), N = new Float32Array(p.count * 3), v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { const k = key(i); v.fromBufferAttribute(n, i); (m.get(k) || m.set(k, new T.Vector3()).get(k)).add(v); }
  for (let i = 0; i < p.count; i++) v.copy(m.get(key(i))).normalize().toArray(N, i * 3);
  const o = g.clone(); o.setAttribute('normal', new T.BufferAttribute(N, 3)); return o;
}

export function toonHorse(gltf, side, { clone, merge, recolor }) {
  const src = clone(gltf.scene), root = new T.Group(); let sk; src.traverse((o) => { if (o.isSkinnedMesh) sk = o; }); src.updateMatrixWorld(true);
  // Ruhehaltung: Knochen aus den Bindungsmatrizen
  sk.skeleton.pose(); src.updateMatrixWorld(true);
  const n = sk.geometry.attributes.position.count, p = new T.Vector3(), q = new T.Vector3(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), at = sk.geometry.attributes;
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(at.position, i); q.fromBufferAttribute(at.normal, i).add(p); sk.applyBoneTransform(i, p); sk.applyBoneTransform(i, q); p.applyMatrix4(sk.matrixWorld); q.applyMatrix4(sk.matrixWorld).sub(p).normalize(); p.y += GROUND; p.toArray(P, i * 3); q.toArray(N, i * 3); }
  const rest = {}, bn = sk.skeleton.bones, w = new T.Vector3();
  for (const b of bn) { const k = b.name.replace(/_\d+$/, ''), pq = b.parent.getWorldQuaternion(new T.Quaternion()); rest[k] = { name: b.name, P: pq, L: b.quaternion.clone(), pos: b.position.clone(), scale: b.parent.getWorldScale(w).x }; }
  for (const k of ['_rootJoint', 'RL_BoneRoot', 'rig', 'root']) delete rest[k];
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', at.uv); g.setAttribute('skinIndex', at.skinIndex); g.setAttribute('skinWeight', at.skinWeight); g.setIndex(sk.geometry.index);
  const lift = new T.Group(); lift.position.y = GROUND; lift.add(src); const turn = new T.Group(); turn.add(lift); root.add(turn); root.updateMatrixWorld(true);
  const skel = new T.Skeleton(bn, bn.map((b) => b.matrixWorld.clone().invert())); const map = sk.material.map; sk.removeFromParent();
  const add = (geo, m, tag) => { const s = new T.SkinnedMesh(geo, m); s.userData.tag = tag; s.userData.horse = true; s.frustumCulled = false; turn.add(s); s.bind(skel, new T.Matrix4()); };
  const white = (h, s, l) => { const k = sm(l, 0.09, 0.21); return [k < 0.4 ? 215 : 36, 0.2, l * 1.2 * (1 - k) + Math.min(0.93, 0.5 + l * 1.05) * k]; }, black = (h, s, l) => (l < 0.14 ? [352, 0.62, 0.05 + l * 0.75] : [285, 0.1, 0.025 + l * 0.32]);
  add(g, new T.MeshStandardMaterial({ map: recolor(map, side === 'w' ? white : black), roughness: 0.62 }), 'tex');
  // Schabracke mit Goldborte und Sattel
  const cl = side === 'w' ? 0x1b3f9e : 0x6a121d, top = GROUND, Z0 = -0.2, Z1 = 0.66, Y0 = top - 0.2, e = 0.045, W = weld(g);
  add(merge([cover(W, [[2, 1, Z0], [2, -1, Z1], [1, 1, Y0]], 0.014, 0xb98a2c), cover(W, [[2, 1, Z0 + e], [2, -1, Z1 - e], [1, 1, Y0 + e]], 0.032, cl), cover(W, [[2, 1, -0.02], [2, -1, 0.36], [1, 1, top + 0.13]], 0.06, 0x4a2c1a)]), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide }), 'tex');
  if (side === 'b') { // Glühende Augen
    const E = [0, 0]; for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 1] - top - 0.64) < 0.05 && Math.abs(P[i * 3 + 2] + 1.04) < 0.05) { const x = P[i * 3]; E[x > 0 ? 1 : 0] = x > 0 ? Math.max(E[1], x) : Math.min(E[0], x); }
    const hb = bn.findIndex((b) => /^head0_\d/.test(b.name)), gs = E.map((x) => { const s = new T.SphereGeometry(0.046, 14, 10).scale(0.45, 1, 1).translate(x, top + 0.64, -1.04), c = s.attributes.position.count; s.deleteAttribute('uv'); s.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(c * 4).map((_, i) => (i % 4 ? 0 : hb)), 4)); s.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : 1)), 4)); return s; });
    add(merge(gs), new T.MeshBasicMaterial({ color: new T.Color(0x49ff8f).multiplyScalar(4) }), 'eye');
  }
  turn.rotation.y = PI; turn.scale.setScalar(SCALE); root.updateMatrixWorld(true);
  return { root, clips: clips(rest) };
}
