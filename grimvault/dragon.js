// Der Drache im Hort: selbst modelliert aus Schläuchen und Ringen, liegt hinter den Untoten auf seinem Gold.
// Er döst mit halb offenen Augen, folgt den Kämpfen mit dem Kopf und speit bei Schach und Matt Feuer.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, noiseTex, scaly, membrane } from './shaders.js';
import { rnd } from './clock.js';
import { snd } from './sound.js';
const { sin, cos, PI, max, min, pow, abs } = Math, TAU = PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const SCALE = [0x6e0f12, 0x8c1a16, 0x520c12], BELLY = 0xf0c078, HORN = 0xe8d2a6;
const paint = (g, fn) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new T.Color(); for (let i = 0; i < n; i++) { fn(k, i, g.attributes.position); k.toArray(c, i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const plain = (g, col) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return paint(q, (k) => k.set(col)); };
// sk: Lage auf der Haut (rundum, längs, Bauchanteil, 1 = Schuppen, 0 = Horn). fuse ergänzt es, wo es fehlt
const fuse = (list) => mergeGeometries(list.map((g) => { if (g.index) g = g.toNonIndexed(); if (!g.attributes.sk) g.setAttribute('sk', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); return g; }));
const BACK = new T.Color(0x7d1512), SIDE = new T.Color(0xa8241a), BEL = new T.Color(BELLY), ss = (x, y, v) => { v = min(1, max(0, (v - x) / (y - x))); return v * v * (3 - 2 * v); };

// Schlauch mit glatten Normalen; set(curve) verbiegt ihn, N Schuppen passen rundum, dir gibt ihre Richtung an
let S = 30; const a = V(), b = V(), t0 = V(), side = V(), nrm = V();
function tube(n, rad, flat = 0.92, N = 30, dir = -1, belly = 1) {
  const C = S + 1, P = new Float32Array((n + 1) * C * 3), Q = new Float32Array(P.length), K = new Float32Array((n + 1) * C * 4), ix = [], g = new T.BufferGeometry(); for (let j = 0; j < n; j++) for (let i = 0; i < S; i++) { const p = j * C + i; ix.push(p, p + C, p + C + 1, p, p + C + 1, p + 1); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); g.setAttribute('sk', new T.BufferAttribute(K, 4)); g.setIndex(ix); let first = true;
  g.userData.set = (c) => { const len = first ? c.getLength() : 0; let y = 0; for (let j = 0; j <= n; j++) { const u = j / n, r = rad(u), sl = (rad(min(1, u + 0.01)) - rad(max(0, u - 0.01))) / 0.02; c.getPoint(u, a); c.getTangent(u, t0); side.crossVectors(UP, t0).normalize(); nrm.crossVectors(t0, side); if (first) y += len / n * N / (TAU * r) * 0.62;
      for (let i = 0; i <= S; i++) { const w = i / S * TAU, p = j * C + i, cw = cos(w), sw = sin(w); b.copy(a).addScaledVector(side, cw * r).addScaledVector(nrm, sw * r * flat).toArray(P, p * 3); b.set(0, 0, 0).addScaledVector(side, cw).addScaledVector(nrm, sw / flat).addScaledVector(t0, -max(-1, min(1, sl / 14))).normalize().toArray(Q, p * 3); if (first) { K[p * 4] = i / S * N; K[p * 4 + 1] = y * dir; K[p * 4 + 2] = belly * ss(-0.58, -0.8, sw); K[p * 4 + 3] = 1; } } }
    first = false; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; return g; };
  paint(g, (k, i) => { const sw = sin(i % C / S * TAU); k.copy(SIDE).lerp(BACK, ss(0.1, 0.95, sw)).lerp(BEL, belly * ss(-0.6, -0.78, sw)); }); return g;
}
// Körper aus Querschnitten [z, Breite, Höhe, y], weich verbunden und an den Enden abgerundet
function loft(L, col, N = 22, pw = 0.86) {
  const n = 32, C = n + 1, R = [], cr = (p, q, r, s, t) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t), end = (e, d) => [[0.45, 0.88], [0.8, 0.6], [0.97, 0.26], [1, 0.02]].map(([k, m]) => [e[0] + d * k * min(e[1], e[2]) * 0.42, e[1] * m, e[2] * m, e[3]]);
  R.push(...end(L[0], -1).reverse()); for (let j = 0; j < L.length - 1; j++) for (let q = 0; q < 6; q++) R.push([0, 1, 2, 3].map((k) => cr(L[max(0, j - 1)][k], L[j][k], L[j + 1][k], L[min(L.length - 1, j + 2)][k], q / 6))); R.push(L.at(-1), ...end(L.at(-1), 1));
  const p = [], sk = [], ix = []; for (const [z, w, h, y] of R) for (let i = 0; i <= n; i++) { const q = i / n * TAU, c = cos(q), s = sin(q); p.push(Math.sign(c) * pow(abs(c), pw) * w, y + Math.sign(s) * pow(abs(s), pw) * h, z); sk.push(i / n * N, -z * 3.1, 0, 0.52 + 0.48 * ss(0.3, 0.75, min(w, h) * 1.6) * ss(0.05, 0.7, Math.min(L.at(-1)[0] - z + 0.1, z - L[0][0] + 0.5))); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const u = j * C + i; ix.push(u, u + 1, u + C + 1, u, u + C + 1, u + C); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('sk', new T.Float32BufferAttribute(sk, 4)); g.setIndex(ix); g.computeVertexNormals(); const q = g.attributes.normal; for (let j = 0; j < R.length; j++) { const u = j * C, v = u + n; a.fromBufferAttribute(q, u).add(b.fromBufferAttribute(q, v)).normalize(); q.setXYZ(u, a.x, a.y, a.z); q.setXYZ(v, a.x, a.y, a.z); } return paint(g, typeof col === 'function' ? col : (k) => k.set(col));
}
export const horn = (pts, r, col = HORN, seg = 18) => { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), P = [], ix = [], n = 12; for (let j = 0; j <= seg; j++) { const u = j / seg, q = r * (1 - u * 0.96); c.getPoint(u, a); c.getTangent(u, t0); side.crossVectors(abs(t0.y) > 0.9 ? V(1, 0, 0) : UP, t0).normalize(); nrm.crossVectors(t0, side); for (let i = 0; i < n; i++) { const w = i / n * TAU; b.copy(a).addScaledVector(side, cos(w) * q).addScaledVector(nrm, sin(w) * q); P.push(b.x, b.y, b.z); } }
  for (let j = 0; j < seg; j++) for (let i = 0; i < n; i++) { const u = j * n + i, v = j * n + (i + 1) % n; ix.push(u, u + n, v + n, u, v + n, v); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return paint(g.toNonIndexed(), (k, i, p) => k.set(col).multiplyScalar(0.72 + 0.34 * (i / (n * 6) | 0) / seg)); };

export function buildDragon(G, H, low) {
  S = low ? 20 : 34; const D = new T.Group(), M = scaly(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.1, side: T.DoubleSide })); G.add(D); D.userData.c = V(0, 3, -20.5); H.occ.push(D);
  const mesh = (g, m = M, p = D) => { const o = new T.Mesh(g, m); o.frustumCulled = false; p.add(o); return o; };
  // Schwanz, Rumpf und Schultern
  const spine = new T.CatmullRomCurve3([V(12.6, -0.75, -13.2), V(15.6, -0.6, -13.4), V(18.6, -0.1, -15.6), V(17.6, 0.7, -19.6), V(12.4, 1.6, -21.8), V(6.4, 2.7, -22.4), V(0.4, 3.1, -22), V(-4.6, 3.3, -21.2), V(-8.2, 4, -20)]);
  const rb = (u) => (u < 0.62 ? 0.12 + pow(u / 0.62, 1.25) * 2.75 : 2.87 - pow((u - 0.62) / 0.38, 2) * 1.05); mesh(tube(low ? 60 : 110, rb, 1, 40).userData.set(spine));
  const spikes = []; const spike = (p, d, s) => { const g = new T.ConeGeometry(0.34 * s, 1.35 * s, 12, 4).translate(0, 0.45 * s, 0).scale(0.55, 1, 1.3); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d)); g.translate(p.x, p.y, p.z); spikes.push(plain(g, 0xd9a860)); };
  for (let i = 3; i < 30; i++) { const u = i / 30; spine.getPoint(u, a); spine.getTangent(u, t0); side.crossVectors(UP, t0).normalize(); nrm.crossVectors(t0, side).normalize(); spike(a.clone().addScaledVector(nrm, rb(u) * 0.95), nrm.clone().addScaledVector(t0, -0.45).normalize(), 0.45 + rb(u) * 0.28); }
  mesh(fuse(spikes));
  mesh(fuse([horn([[13.2, -0.75, -13.1], [12, -0.6, -12.6], [10.7, -0.2, -12.9]], 0.62, 0xc98d45)])); // Schwanzspitze
  // Beine: Oberschenkel am Rumpf, Pranken auf dem Gold
  const limb = (pts, r) => { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))); mesh(tube(low ? 18 : 30, (u) => r[0] + (r[1] - r[0]) * u + sin(u * PI) * r[2], 1, 22, 1, 0).userData.set(c)); const e = pts.at(-1), f = pts.at(-2), y = Math.atan2(e[0] - f[0], e[2] - f[2]), cl = []; const paw = loft([[-0.8, 0.5, 0.42, 0.1], [0, 0.85, 0.55, 0.05], [0.8, 0.9, 0.4, -0.05], [1.15, 0.7, 0.24, -0.12]], 0x92201a);
    cl.push(paw); for (const x of [-0.62, -0.02, 0.6]) cl.push(horn([[x, 0.1, 0.9], [x * 1.15, 0.22, 1.5], [x * 1.2, -0.38, 1.95]], 0.21)); const m = mesh(fuse(cl)); m.position.set(...e); m.rotation.y = y; };
  limb([[-8, 3.4, -19.4], [-10.6, 2.6, -17.4], [-9.6, 1, -15.6], [-8, 0.35, -14.4]], [1.25, 0.55, 0.15]); limb([[-6.6, 3, -19.6], [-4.4, 2.3, -17.4], [-3.8, 0.9, -15.4], [-3.1, 0.3, -14.1]], [1.2, 0.55, 0.15]); limb([[6.2, 2.6, -20.6], [8.8, 3.2, -18.4], [8.6, 1.4, -16.4], [7.4, 0.4, -15.2]], [1.7, 0.6, 0.3]);
  // Flügel: Arm, Finger und Flughaut dazwischen
  const WM = membrane(new T.MeshStandardMaterial({ color: 0xb04a1c, roughness: 0.6, side: T.DoubleSide, emissive: 0x5a1404, emissiveIntensity: 0.3 })), wings = [];
  const wing = (root, s) => { const w = new T.Group(); w.position.set(...root); D.add(w); const el = [s * 4.2, 5.2, -0.6], wr = [s * 7.6, 8.6, 0.2], tips = [[s * 15, 10.6, 1.2], [s * 15.4, 5.6, 1.4], [s * 12.6, 1.6, 1], [s * 7.6, -0.4, 0.4]];
    const bones = [horn([[0, 0, 0], [s * 2.4, 3.4, -0.5], el], 0.62, SCALE[1]), horn([el, [s * 6, 7.4, -0.2], wr], 0.42, SCALE[1]), horn([wr, [s * 7.9, 9.6, 0.5], [s * 7.4, 10.6, 1]], 0.26)]; for (const t of tips) bones.push(horn([wr, [(wr[0] + t[0]) / 2, (wr[1] + t[1]) / 2 + 0.9, (wr[2] + t[2]) / 2], t], 0.27, SCALE[2])); mesh(fuse(bones), M, w);
    const P = [], I = [], edge = [...tips, [s * 1, -0.8, 0]], N = low ? 10 : 18; const at = (f, u, v) => { const A = edge[f], C = edge[f + 1], m = 1 - v * 4 * u * (1 - u) * 0.24, o = [0, 1, 2].map((k) => wr[k] + (A[k] + (C[k] - A[k]) * u - wr[k]) * v * m); o[2] += sin(u * PI) * v * 0.7; const bow = sin(v * PI) * 0.8; o[1] += bow * (1 - 4 * u * (1 - u) * 0.5); return o; };
    const K = []; for (let f = 0; f < 4; f++) { const o = P.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { P.push(...at(f, i / N, j / N)); K.push(i / N, j / N, f, 0); if (i < N && j < N) { const p = o + i * (N + 1) + j; I.push(p, p + N + 1, p + N + 2, p, p + N + 2, p + 1); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('sk', new T.Float32BufferAttribute(K, 4)); g.setIndex(I); g.computeVertexNormals(); mesh(g, WM, w); w.userData.s = s; w.scale.setScalar(0.82); wings.push(w); };
  wing([-6, 4.6, -22.6], -1); wing([-2, 5, -23], 1);

  // Hals, wird jedes Bild gebogen
  const np = [V(-7.4, 3.7, -20.3), V(-9.6, 5.8, -18.6), V(-8.2, 7.9, -16.4), V(-4.8, 6.4, -14.2), V(-2.2, 3.2, -13)], base = np.map((p) => p.clone()), nc = new T.CatmullRomCurve3(np), nr = (u) => 1.8 - u * 0.95 + sin(u * PI) * -0.12, neck = tube(low ? 30 : 52, nr, 0.95, 30); mesh(neck);
  const NS = 11, ns = new T.InstancedMesh(new T.ConeGeometry(0.2, 0.95, 12, 3).translate(0, 0.3, 0).scale(0.6, 1, 1.4), new T.MeshStandardMaterial({ color: 0xd9a860, roughness: 0.6 }), NS); ns.frustumCulled = false; D.add(ns);

  // Kopf, blickt nach +z
  const head = new T.Group(); D.add(head); head.scale.setScalar(1.18);
  const skin = (k, i, p) => { const y = p.getY(i); k.copy(SIDE).lerp(BACK, ss(0.35, 1.05, y)).multiplyScalar(0.95); };
  const parts = [loft([[-1.2, 0.72, 0.72, 0], [-0.6, 1, 0.92, 0.12], [0.2, 1.02, 0.86, 0.2], [0.9, 0.78, 0.62, 0.12], [1.7, 0.62, 0.42, 0.02], [2.5, 0.6, 0.4, 0.02], [2.95, 0.44, 0.28, -0.04]], skin)];
  for (const s of [-1, 1]) { parts.push(horn([[s * 0.55, 0.75, -0.6], [s * 1.05, 1.7, -1.3], [s * 1.35, 2.1, -2.5], [s * 1.1, 2.7, -3.5]], 0.34), horn([[s * 0.95, 0.1, -0.7], [s * 1.6, 0.3, -1.4], [s * 1.9, 0.6, -2.2]], 0.24), horn([[s * 0.85, -0.45, -0.5], [s * 1.3, -0.6, -1.1], [s * 1.5, -0.55, -1.7]], 0.18));
    parts.push(horn([[s * 0.4, 0.52, 1.25], [s * 0.66, 0.9, 0.75], [s * 0.9, 1.04, 0.2], [s * 1.06, 1.16, -0.35], [s * 1.2, 1.42, -0.9]], 0.27, 0x7d1512)); parts.push(plain(new T.SphereGeometry(0.2, 18, 12).scale(0.95, 0.62, 1.7).rotateX(0.3).translate(s * 0.3, 0.27, 2.55), 0x9c2018), plain(new T.SphereGeometry(0.085, 12, 8).scale(0.75, 0.5, 1.5).rotateX(0.75).rotateY(s * 0.5).translate(s * 0.36, 0.3, 2.79), 0x140404));
    for (let i = 0; i < 6; i++) parts.push(plain(new T.ConeGeometry(0.075, i === 5 ? 0.46 : 0.28, 10).rotateX(PI).translate(s * (0.62 - i * 0.03), -0.36, 1 + i * 0.33), 0xfff0d0)); }
  for (let i = 0; i < 4; i++) parts.push(plain(new T.ConeGeometry(0.13, 0.42, 12).rotateX(-0.6).translate(0, 0.62 - i * 0.06 + (i < 2 ? 0.2 : 0), 0.9 + i * 0.42), 0xd9a860)); mesh(fuse(parts), M, head);
  const jaw = new T.Group(); jaw.position.set(0, -0.35, -0.3); head.add(jaw); const jp = [loft([[-0.4, 0.75, 0.32, -0.1], [0.4, 0.82, 0.3, -0.14], [1.4, 0.6, 0.22, -0.12], [2.4, 0.52, 0.2, -0.08], [3, 0.32, 0.14, 0]], (k, i, p) => k.copy(SIDE).lerp(BEL, ss(-0.12, -0.26, p.getY(i))))]; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) jp.push(plain(new T.ConeGeometry(0.07, 0.26, 10).translate(s * (0.52 - i * 0.03), 0.14, 1.3 + i * 0.36), 0xfff0d0)); jp.push(horn([[0, -0.2, 2.6], [0, -0.5, 2.9], [0, -0.95, 2.9]], 0.16)); mesh(fuse(jp), M, jaw);
  const maw = mesh(new T.SphereGeometry(0.5, 16, 12).scale(1, 0.4, 2.4).translate(0, -0.35, 1), new T.MeshBasicMaterial({ color: 0xff5a10 }), head);
  const eyeM = new T.MeshBasicMaterial({ color: new T.Color(0xffb21e).multiplyScalar(3.4) }), slit = new T.MeshBasicMaterial({ color: 0x120300 }), eyes = []; for (const s of [-1, 1]) { const e = new T.Group(); e.position.set(s * 0.83, 0.62, 0.62); e.rotation.y = s * 0.62; e.rotation.z = -s * 0.2; mesh(new T.SphereGeometry(0.27, 20, 14).scale(1, 0.85, 0.62), eyeM, e); mesh(new T.SphereGeometry(0.2, 14, 12).scale(0.26, 1, 0.5).translate(0, 0, 0.09), slit, e); head.add(e); eyes.push(e); }

  // Feuerstrahl
  const fu = { time: { value: 0 }, k: { value: 0 }, tNoise: { value: noiseTex } }, fire = new T.Mesh(new T.CylinderGeometry(2.6, 0.32, 15, 22, 26, true).rotateX(PI / 2).translate(0, -0.35, 10), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: fu,
    vertexShader: `varying vec2 u; varying float e; uniform float time; ${NOISE} void main(){ u=uv; vec3 p=position; float l=uv.y; p.xy*=1.+(gvN(vec3(p.xy*2.,l*6.-time*9.))-.5)*1.1*l; vec4 m=modelViewMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*vec3(position.xy,0.)); e=abs(dot(n,normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 u; varying float e; uniform float time,k; ${NOISE} void main(){ float l=u.y, n=gvF(vec3(cos(u.x*6.283)*2.2,sin(u.x*6.283)*2.2,l*7.-time*7.)); float f=smoothstep(l*.75+.12,l*.75+.5,n+.42-l*.12)*smoothstep(0.,.5,e)*smoothstep(1.,.65,l)*step(l,k*1.4)*smoothstep(0.,.25,k); gl_FragColor=vec4(mix(vec3(2.6,.5,.04),vec3(4.5,2.6,.7),smoothstep(.7,.0,l)*n)*f,1.); }` })); fire.frustumCulled = false; fire.renderOrder = 5; fire.visible = false; head.add(fire);

  const aim = V(0, 0.5, 0), want = V(0, 0.5, 0), dm = new T.Object3D(), q = new T.Quaternion(); let awake = 0, roar = 0, last = 1, blink = 3, yaw = 0;
  const step = (dt, t, H) => {
    dt = min(dt, 0.05); if (H.pulse > 0.95 && last <= 0.95 && roar <= 0) { roar = 3.4; snd.roar?.(); } last = H.pulse; roar = max(0, roar - dt); const k = roar > 0 ? sin(min(1, (3.4 - roar) / 0.5) * PI / 2) * min(1, roar / 0.6) : 0, fk = roar > 0 ? max(0, min(1, (2.75 - roar) / 0.4)) * min(1, max(0, roar - 0.7) / 0.4) : 0;
    awake += ((H.fight ? 1 : 0.42) - awake) * min(1, dt * 1.5); const w = max(awake, k), br = sin(t * 0.9);
    np.forEach((p, i) => { const f = i / 4; p.copy(base[i]); p.x += sin(t * 0.35 + i * 0.8) * 0.35 * f; p.y += br * 0.12 * f + max(0, w - 0.42) * 4.2 * f * f + k * 1.4 * f; p.z += cos(t * 0.27 + i) * 0.2 * f + k * -1.2 * f; }); nc.updateArcLengths?.(); neck.userData.set(nc);
    for (let i = 0; i < NS; i++) { const u = 0.06 + i / NS * 0.86; nc.getPoint(u, a); nc.getTangent(u, t0); side.crossVectors(UP, t0).normalize(); nrm.crossVectors(t0, side).normalize(); dm.position.copy(a).addScaledVector(nrm, nr(u) * 0.86); dm.quaternion.setFromUnitVectors(UP, b.copy(nrm).addScaledVector(t0, -0.5).normalize()); dm.scale.setScalar(1.5 - u * 0.5); dm.updateMatrix(); ns.setMatrixAt(i, dm.matrix); } ns.instanceMatrix.needsUpdate = true;
    want.set(sin(t * 0.13) * 4, H.fight ? 1 : -0.5, H.fight ? 0 : sin(t * 0.09) * 3 + 2 * H.turn); if (H.focus && H.fight) want.copy(H.focus).setY(1); if (k > 0) want.set(4 * H.turn, 17, -5 * H.turn); aim.lerp(want, min(1, dt * (k ? 5 : 1.2))); head.position.copy(np[4]).add(b.set(0, 0, 0.6)); head.lookAt(aim); head.rotateZ(sin(t * 0.3) * 0.05);
    jaw.rotation.x = 0.05 + max(0, br) * 0.03 + k * 0.62; maw.material.color.setRGB(2.4 * fk + 0.25, 0.7 * fk + 0.03, 0.1 * fk + 0.01); blink -= dt; if (blink < -0.16) blink = rnd(2.5, 6); const o = blink < 0 ? 0.08 : 0.42 + 0.58 * w; for (const e of eyes) e.scale.y += (o - e.scale.y) * min(1, dt * 18);
    wings.forEach((g, i) => { const s = g.userData.s; g.rotation.z = s * (sin(t * 0.45 + i) * 0.025 + 0.12 * (1 - w) * -1 + k * 0.2); g.rotation.y = -s * (0.32 - 0.12 * w); });
    fu.time.value = t; fu.k.value = fk; fire.visible = fk > 0.01; H.boost = fk;
  };
  return { step, get r() { return roar; }, roar: () => { roar = 3.4; snd.roar?.(); }, head };
}
