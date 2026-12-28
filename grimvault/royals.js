// Selbst modellierte Teile für König und Dame: Mantel, Kleid, Kragen, Bart, Kronen.
// Stoffe sind Drehkörper mit Falten, direkt auf das KayKit-Skelett gewichtet.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = (h) => new T.Color(h);
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

// profile: [[radius, y], …] von oben nach unten, arc: Öffnungswinkel, mid: Blickrichtung der Mitte
function cloth(bi, { profile, seg = 56, rows = 26, arc = Math.PI * 2, mid = 0, folds = 0, depth = 0.06, sz = 0.86, z0 = 0, color, weight, tatter = 0, wave = 0 }) {
  const P = [], Cc = [], SI = [], SW = [], CL = [], ix = [], n = profile.length - 1;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k, e = f * f * (3 - 2 * f) * 0.35 + f * 0.65;
    const r0 = profile[k][0] + (profile[k + 1][0] - profile[k][0]) * e, y0 = profile[k][1] + (profile[k + 1][1] - profile[k][1]) * f;
    for (let i = 0; i <= seg; i++) {
      const s = i / seg, a = mid + (s - 0.5) * arc, g = t * t;
      let r = r0 * (1 + Math.cos(a * folds + Math.sin(a * 3) * 0.6) * depth * g), y = y0;
      if (wave) r += Math.sin(a * 5) * wave * t;
      if (tatter) y += tatter * Math.max(0, t - 0.55) / 0.45 * (hash(Math.round(s * seg / 2) + 3) ** 1.6 + 0.25 * hash(i + 77));
      const x = Math.sin(a) * r, z = Math.cos(a) * r * sz + z0;
      P.push(x, y, z); const c = color(t, s, a, i, j); Cc.push(c.r, c.g, c.b);
      const w = weight(x, y, z, t); let sum = 0; for (const q of w) sum += q[1];
      for (let q = 0; q < 4; q++) { SI.push(w[q] ? bi[w[q][0]] : 0); SW.push(w[q] ? w[q][1] / sum : 0); }
      CL.push(g);
      if (i < seg && j < rows) { const p = j * (seg + 1) + i; ix.push(p, p + seg + 1, p + 1, p + 1, p + seg + 1, p + seg + 2); }
    }
  }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('color', new T.Float32BufferAttribute(Cc, 3));
  G.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); G.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); G.setAttribute('cloth', new T.Float32BufferAttribute(CL, 1));
  G.setIndex(ix); G.computeVertexNormals(); return G;
}
// Starre Teile an einem Knochen
function rigid(bi, bone, g, col) {
  g = g.index ? g : g; const n = g.attributes.position.count, c = C(col), f = (v, k) => new Float32Array(n * k).map((_, i) => v[i % k]);
  const G = new T.BufferGeometry(); G.setAttribute('position', g.attributes.position); G.setAttribute('normal', g.attributes.normal);
  G.setAttribute('color', new T.BufferAttribute(f([c.r, c.g, c.b], 3), 3)); G.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bi[bone])), 4));
  G.setAttribute('skinWeight', new T.BufferAttribute(f([1, 0, 0, 0], 4), 4)); G.setAttribute('cloth', new T.BufferAttribute(new Float32Array(n), 1));
  G.setIndex(g.index || [...Array(n).keys()]); return G;
}
const wSkirt = (k) => (x, y) => { const t = Math.max(0, Math.min(1, (0.62 - y) / 0.6)) * k, s = 0.5 + 0.5 * Math.max(-1, Math.min(1, x / 0.22)); return [['hips', 1 - t], ['upperlegl', t * s], ['upperlegr', t * (1 - s)]]; };
const wTorso = (x, y) => { const t = Math.max(0, Math.min(1, (y - 0.62) / 0.35)); return [['spine', 1 - t], ['chest', t], ['hips', y < 0.62 ? 1 : 0]]; };
const wCape = (x, y, z, t) => [['chest', Math.max(0, 1 - t * 1.5)], ['spine', Math.max(0, 0.6 - Math.abs(t - 0.4))], ['hips', t]];
const only = (b) => () => [[b, 1]];
const ermine = (t, s, a, i, j) => (((i * 7 + j * 5) % 11 === 0 && j % 2) ? C(0x15120f) : C(0xe9e4d8).multiplyScalar(0.86 + hash(i * 3 + j * 17) * 0.14));

function crown(bi, y, r, { gold, gem, cap, spikes = 8, tall = 0.24, arches = true, jag = 0, z = -0.02 }) {
  const o = [], add = (g, c, p, rot) => { if (rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rot)); g.translate(...p); o.push(rigid(bi, 'head', g, c)); };
  const band = new T.LatheGeometry([[r, -0.02], [r + 0.045, 0], [r + 0.035, 0.05], [r + 0.025, 0.1], [r + 0.045, 0.14], [r, 0.15], [r - 0.02, 0.14], [r - 0.02, 0]].map((p) => new T.Vector2(...p)), 40);
  add(band, gold, [0, y, z]);
  for (let i = 0; i < spikes; i++) {
    const a = i / spikes * Math.PI * 2, h = tall * (jag ? 0.75 + hash(i + 2) * jag : i % 2 ? 0.75 : 1), x = Math.sin(a) * (r + 0.02), zz = Math.cos(a) * (r + 0.02) + z;
    add(new T.ConeGeometry(jag ? 0.055 : 0.075, h, jag ? 5 : 4), gold, [x * (jag ? 1.06 : 1), y + 0.12 + h / 2, zz * (jag ? 1.06 : 1)], new T.Euler(Math.cos(a) * (jag ? 0.22 : 0.05), a, -Math.sin(a) * (jag ? 0.22 : 0.05), 'XZY'));
    if (!jag) add(new T.SphereGeometry(0.036, 10, 8), i % 2 ? 0xf4efe2 : gold, [x, y + 0.14 + h, zz]);
    add(new T.OctahedronGeometry(0.04), gem, [Math.sin(a) * (r + 0.045), y + 0.07, Math.cos(a) * (r + 0.045) + z]);
  }
  if (cap) add(new T.SphereGeometry(r - 0.02, 24, 12, 0, 7, 0, Math.PI / 2).scale(1, 0.62, 1), cap, [0, y + 0.1, z]);
  if (arches) {
    for (const q of [0, Math.PI / 2]) add(new T.TorusGeometry(r, 0.026, 8, 30, Math.PI).scale(1, 0.75, 1), gold, [0, y + 0.13, z], new T.Euler(0, q, 0));
    add(new T.SphereGeometry(0.06, 12, 10), gold, [0, y + 0.13 + r * 0.78, z]); add(new T.BoxGeometry(0.03, 0.15, 0.03), gold, [0, y + 0.27 + r * 0.78, z]); add(new T.BoxGeometry(0.11, 0.03, 0.03), gold, [0, y + 0.285 + r * 0.78, z]);
  }
  return o;
}

// Kronen der Lebenden: Der untere Rand folgt der Frisur (hair liefert deren Höhe), der obere bleibt eben. So liegt der Reif auf, statt im Haar zu stecken
const outline = (p, w, h) => { const s = new T.Shape(); s.moveTo(-p[0][0] * w, 0); for (const [x, y, cx, cy] of p.slice(1)) cx === undefined ? s.lineTo(-x * w, y * h) : s.quadraticCurveTo(-cx * w, cy * h, -x * w, y * h); const q = p.slice(0, -1), n = p.length; for (let i = n - 1; i > 0; i--) { const [, , cx, cy] = p[i], [x, y] = p[i - 1]; cx === undefined ? s.lineTo(x * w, y * h) : s.quadraticCurveTo(cx * w, cy * h, x * w, y * h); } s.closePath(); return new T.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -0.011); };
const LILY = [[0.34, 0], [0.2, 0.3, 0.2, 0.12], [0.98, 0.42, 0.62, 0.2], [0.72, 0.66, 1.18, 0.66], [0.3, 0.52, 0.52, 0.52], [0, 1, 0.42, 0.78]], CROSS = [[0.34, 0], [0.16, 0.42], [0.72, 0.3], [0.72, 0.82], [0.2, 0.68], [0.34, 1.05], [0, 1.05]], LEAF = [[0.62, 0], [0.62, 0.34, 0.4, 0.14], [0, 1, 0.5, 0.62]];
function regalia(bi, hair, { r, z, gem, points, arches }) {
  const o = [], N = 72, gold = 0xffb52e, m4 = new T.Matrix4(), put = (g, c) => o.push(rigid(bi, 'head', g.index ? g : g, c)), H = [];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; H.push(Math.max(...[-0.02, 0.02, 0.05].map((d) => hair(Math.sin(a) * (r + d), Math.cos(a) * (r + d) + z)))); }
  // Scheitel überbrücken: erst Höchst-, dann Tiefstwert der Nachbarn, danach glätten
  const near = (A, f, w) => A.map((_, i) => f(...Array.from({ length: 2 * w + 1 }, (_, k) => A[(i + k - w + N) % N]))), full = near(near(H, Math.max, 7), Math.min, 7);
  const soft = full.map((_, i) => { let s = 0; for (let k = -4; k <= 4; k++) s += full[(i + k + N) % N]; return s / 9 - 0.03; }), low = [...soft].sort((a, b) => a - b)[N >> 1], top = Math.max(...soft) + 0.15;
  // Querschnitt des Reifs: [Abstand nach außen, Höhe 0 bis 1]
  const S = [[-0.02, 0], [0.018, -0.03], [0.05, 0.02], [0.056, 0.12], [0.03, 0.22], [0.024, 0.5], [0.03, 0.78], [0.056, 0.88], [0.05, 0.98], [0.018, 1.03], [-0.02, 1], [-0.024, 0.5]], P = [], I = [], n = S.length;
  for (let i = 0; i < N; i++) for (const [d, t] of S) { const a = i / N * Math.PI * 2, y0 = Math.max(soft[i], low - 0.06); P.push(Math.sin(a) * (r + d), y0 + (top - y0) * t, Math.cos(a) * (r + d) + z); }
  for (let i = 0; i < N; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n, c = (i + 1) % N * n + k, d = (i + 1) % N * n + (k + 1) % n; I.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); put(g, gold);
  const at = (geo, a, d, y, lean = 0) => geo.applyMatrix4(m4.makeRotationFromEuler(new T.Euler(lean, a, 0, 'YXZ'))).translate(Math.sin(a) * (r + d), y, Math.cos(a) * (r + d) + z);
  const K = points.length; points.forEach(([kind, w, h, jewel], i) => {
    const a = i / K * Math.PI * 2, mid = (soft[Math.round(i / K * N) % N] + top) / 2, half = a + Math.PI / K;
    put(at(outline({ lily: LILY, cross: CROSS, leaf: LEAF }[kind], w, h), a, 0.018, top - 0.01, 0.12), gold);
    if (jewel) put(at(new T.SphereGeometry(0.026, 12, 9).scale(1, 1, 0.7), a, 0.034 + h * (kind === 'cross' ? 0.066 : 0.045), top + h * (kind === 'cross' ? 0.55 : 0.36), 0.12), jewel);
    if (kind === 'leaf') put(at(new T.SphereGeometry(0.03, 12, 9), a, 0.02 + h * 0.12, top + h + 0.012), 0xfff4e2);
    put(at(new T.CylinderGeometry(0.046, 0.05, 0.02, 14).rotateX(Math.PI / 2), a, 0.03, mid), gold); put(at(new T.OctahedronGeometry(0.036, 1).scale(1, 1, 0.75), a, 0.044, mid), gem);
    put(at(new T.SphereGeometry(0.022, 10, 8), half, 0.032, (soft[Math.round((i + 0.5) / K * N) % N] + top) / 2), 0xfff4e2);
  });
  if (arches) {
    const pk = top + 0.27; for (const q of [Math.PI / 4, Math.PI * 0.75]) { const c = new T.CatmullRomCurve3([-1, -0.98, -0.72, -0.34, 0, 0.34, 0.72, 0.98, 1].map((s) => new T.Vector3(Math.sin(q) * s * (r + 0.01), top - 0.02 + [0, 0.1, 0.235, 0.275, 0.25, 0.275, 0.235, 0.1, 0][Math.round((s < 0 ? 4 - [0, 0.34, 0.72, 0.98, 1].indexOf(-s) : 4 + [0, 0.34, 0.72, 0.98, 1].indexOf(s)))], Math.cos(q) * s * (r + 0.01) + z))); put(new T.TubeGeometry(c, 40, 0.024, 8), gold);
      for (let i = 1; i < 12; i++) { if (i === 6) continue; const p = c.getPoint(i / 12), e = new T.Vector3(p.x, (p.y - top) * 0.8, p.z - z).normalize(); put(new T.SphereGeometry(0.019, 8, 6).translate(p.x + e.x * 0.022, p.y + e.y * 0.022, p.z + e.z * 0.022), 0xfff4e2); } }
    put(new T.SphereGeometry(0.062, 18, 14).translate(0, pk + 0.02, z), gold); put(new T.TorusGeometry(0.062, 0.011, 8, 22).rotateX(Math.PI / 2).translate(0, pk + 0.02, z), 0xfff4e2); put(outline(CROSS, 0.075, 0.15).translate(0, pk + 0.07, z), gold); put(new T.OctahedronGeometry(0.022, 1).translate(0, pk + 0.15, z + 0.018), gem);
  }
  return mergeGeometries(o.map((q) => { const f = q.index ? q.toNonIndexed() : q; f.deleteAttribute('uv'); return f; }));
}

export function royal(kind, bi, hair) {
  let crownG = null;
  const o = [], glow = [], put = (x) => o.push(cloth(bi, x));
  const gold = 0xc98f1e, trim = (base, col, w = 0.07) => (t) => (t > 1 - w || t < 0.03 ? C(col) : C(base).multiplyScalar(0.75 + 0.25 * t));
  if (kind === 'wk') {
    const blue = 0x17399c, side = (t, s, a, i, j) => (t > 0.9 || s < 0.05 || s > 0.95 ? ermine(t, s, a, i, j) : C(blue).multiplyScalar(0.8 + 0.2 * Math.cos(a * 11)));
    // Waffenrock mit goldener Kante
    put({ profile: [[0.33, 0.74], [0.37, 0.58], [0.44, 0.26]], rows: 12, folds: 10, depth: 0.07, color: trim(blue, gold, 0.16), weight: wSkirt(0.75) });
    put({ profile: [[0.365, 0.76], [0.385, 0.72], [0.365, 0.67]], rows: 4, color: () => C(gold), weight: only('hips') });
    // Königsmantel mit Hermelinbesatz
    put({ profile: [[0.34, 1.24], [0.5, 1.02], [0.56, 0.6], [0.72, 0.03]], rows: 30, seg: 64, arc: 3.7, mid: Math.PI, folds: 11, depth: 0.09, sz: 0.95, z0: -0.05, color: side, weight: wCape });
    put({ profile: [[0.24, 1.37], [0.47, 1.35], [0.56, 1.25], [0.6, 1.1], [0.54, 1.02]], rows: 14, seg: 44, folds: 9, depth: 0.05, sz: 0.88, z0: -0.05, color: ermine, weight: only('chest') });
    // Voller weißer Bart
    const b = new T.SphereGeometry(1, 28, 22), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.max(0, -y), w = 0.33 * (1 - d * 0.55) * (1 + 0.07 * Math.sin(Math.atan2(x, z) * 13)); p.setXYZ(i, x * w, 1.36 + y * (y < 0 ? 0.42 : 0.14), 0.36 + z * 0.15 + d * 0.05); }
    b.computeVertexNormals(); o.push(rigid(bi, 'head', b, 0xcfc9bd));
    crownG = regalia(bi, hair, { r: 0.355, z: 0, gem: 0xe01028, arches: true, points: Array.from({ length: 8 }, (_, i) => (i % 2 ? ['lily', 0.085, 0.17] : ['cross', 0.085, 0.17, 0x2a62ff])) });
  }
  if (kind === 'wq') {
    const blue = 0x2450c8, white = 0xdfe4f2, dress = (t, s, a) => { const f = Math.abs(((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return t > 0.93 ? C(gold) : f < 0.4 + t * 0.12 ? (f > 0.35 + t * 0.12 ? C(gold) : C(white)) : C(blue).multiplyScalar(0.75 + 0.3 * t); };
    put({ profile: [[0.27, 0.76], [0.33, 0.62], [0.47, 0.36], [0.6, 0.14], [0.72, 0.02]], rows: 32, seg: 88, folds: 15, depth: 0.075, sz: 0.94, color: dress, weight: wSkirt(0.5) });
    put({ profile: [[0.2, 1.24], [0.33, 1.13], [0.34, 0.98], [0.275, 0.78], [0.285, 0.73]], rows: 14, color: (t, s, a) => (t > 0.9 ? C(gold) : Math.abs(a) < 0.3 * (1 - t) + 0.05 ? C(white) : C(blue)), weight: wTorso });
    // Flacher Schulterkragen (bleibt unter dem Haar, ein Stehkragen schneidet hinein) und Schleppe
    put({ profile: [[0.2, 1.26], [0.29, 1.21], [0.35, 1.12]], rows: 8, seg: 44, sz: 0.8, color: (t) => (t > 0.78 || t < 0.1 ? C(gold) : C(white)), weight: only('chest') });
    put({ profile: [[0.33, 1.2], [0.46, 0.9], [0.66, 0.4], [0.95, 0.02], [1.15, 0.015]], rows: 28, seg: 52, arc: 2.5, mid: Math.PI, folds: 9, depth: 0.07, sz: 1.05, color: (t, s) => (t > 0.94 || s < 0.05 || s > 0.95 ? C(gold) : C(0x122a78)), weight: wCape });
    for (const [q, b] of [[1, 'upperarml'], [-1, 'upperarmr']]) o.push(rigid(bi, b, new T.SphereGeometry(0.17, 20, 14).scale(1, 0.95, 0.95).translate(q * 0.32, 1.1, 0), blue), rigid(bi, b, new T.TorusGeometry(0.115, 0.025, 8, 20).rotateY(Math.PI / 2).translate(q * 0.46, 1.1, 0), gold));
    crownG = regalia(bi, hair, { r: 0.315, z: 0, gem: 0x2aa0ff, points: Array.from({ length: 10 }, (_, i) => { const f = [0.3, 0.2, 0.24, 0.17, 0.2, 0.17][Math.min(i, 10 - i)]; return i % 2 ? ['leaf', 0.06, f] : ['lily', 0.1, f, i ? 0 : 0xff3a6a]; }) });
    glow.push(rigid(bi, 'chest', new T.OctahedronGeometry(0.06).translate(0, 1.13, 0.31), 0x59b8ff));
  }
  if (kind === 'bk') {
    const cr = 0x5e0f16, iron = 0x3a3436;
    put({ profile: [[0.33, 0.72], [0.36, 0.56], [0.43, 0.2]], rows: 14, seg: 60, folds: 12, depth: 0.1, tatter: 0.2, color: (t) => C(cr).multiplyScalar(1 - t * 0.55), weight: wSkirt(0.75) });
    put({ profile: [[0.37, 0.77], [0.4, 0.71], [0.37, 0.65]], rows: 4, color: () => C(0x7c5a24), weight: only('hips') });
    put({ profile: [[0.34, 1.24], [0.52, 1.02], [0.6, 0.6], [0.8, 0.02]], rows: 34, seg: 76, arc: 3.8, mid: Math.PI, folds: 13, depth: 0.12, sz: 0.95, z0: -0.05, tatter: 0.42, color: (t, s, a) => C(cr).lerp(C(0x120608), t * 0.8).multiplyScalar(0.85 + 0.25 * Math.cos(a * 13)), weight: wCape });
    // Schwarzer Fellkragen und Dornenschultern
    put({ profile: [[0.24, 1.33], [0.42, 1.31], [0.55, 1.16], [0.56, 1.02], [0.46, 0.97]], rows: 14, seg: 60, folds: 21, depth: 0.16, sz: 0.88, color: (t, s, a, i, j) => C(0x1d1717).multiplyScalar(0.6 + hash(i * 5 + j * 11)), weight: only('chest') });
    for (const q of [1, -1]) for (let i = 0; i < 3; i++) o.push(rigid(bi, 'chest', new T.ConeGeometry(0.06, 0.36 - i * 0.05, 6).rotateZ(-q * (0.55 + i * 0.42)).translate(q * (0.42 + i * 0.09), 1.4 - i * 0.12, -0.04 + i * 0.03), 0xb9ab8c));
    o.push(...crown(bi, 1.93, 0.4, { gold: 0x8a6320, gem: 0xb3121f, spikes: 9, tall: 0.46, arches: false, jag: 0.6 }));
    glow.push(rigid(bi, 'chest', new T.OctahedronGeometry(0.075).translate(0, 1.05, 0.52), 0x3dff8b));
  }
  if (kind === 'bq') {
    const bl = 0x1a0f1c, cr = 0x7a0f22;
    put({ profile: [[0.24, 0.78], [0.28, 0.62], [0.4, 0.34], [0.56, 0.12], [0.74, -0.02]], rows: 34, seg: 96, folds: 17, depth: 0.12, sz: 0.94, tatter: 0.26, color: (t, s, a) => { const f = Math.abs(((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return (f < 0.3 + t * 0.2 ? C(cr) : C(bl)).multiplyScalar(1.1 - t * 0.5); }, weight: wSkirt(0.45) });
    put({ profile: [[0.2, 1.25], [0.31, 1.12], [0.31, 0.96], [0.24, 0.8], [0.26, 0.73]], rows: 14, color: (t, s, a) => (t > 0.88 ? C(0x7c5a24) : Math.abs(a) < 0.25 ? C(cr) : C(bl)), weight: wTorso });
    // Gezackter Fledermauskragen
    const g = cloth(bi, { profile: [[0.84, 1.86], [0.66, 1.46], [0.57, 1.2], [0.36, 1.02]], rows: 12, seg: 48, arc: 3.4, mid: Math.PI, sz: 1, color: (t, s, a) => (Math.cos((s - 0.5) * Math.PI * 12) > 0.86 ? C(0x7c5a24) : C(cr).multiplyScalar(0.4 + t * 0.6)), weight: only('chest') });
    const p = g.attributes.position; for (let i = 0; i <= 48; i++) for (let j = 0; j < 6; j++) { const k = j * 49 + i; p.setY(k, p.getY(k) - (1 - j / 6) * 0.3 * (1 - Math.abs(Math.cos((i / 48 - 0.5) * Math.PI * 6)))); } g.computeVertexNormals(); o.push(g);
    put({ profile: [[0.33, 1.2], [0.48, 0.9], [0.7, 0.4], [1.0, 0.02], [1.22, 0.015]], rows: 30, seg: 64, arc: 2.6, mid: Math.PI, folds: 11, depth: 0.12, sz: 1.05, tatter: 0.12, color: (t) => C(bl).lerp(C(cr), 0.25 * (1 - t)), weight: wCape });
    // Bleiches, strähniges Haar
    put({ profile: [[0.3, 2.12], [0.49, 1.92], [0.51, 1.6], [0.45, 1.35], [0.38, 1.08]], rows: 22, seg: 72, arc: 3.9, mid: Math.PI, folds: 23, depth: 0.12, sz: 0.98, tatter: 0.35, color: (t, s, a) => C(0xb9c4bd).multiplyScalar(0.55 + 0.4 * Math.abs(Math.cos(a * 11.5))), weight: (x, y) => [['head', Math.max(0.15, Math.min(1, (y - 0.9) / 0.5))], ['chest', Math.max(0, 1 - (y - 0.9) / 0.5)]] });
    for (const [q, b] of [[1, 'lowerarml'], [-1, 'lowerarmr']]) o.push(rigid(bi, b, new T.CylinderGeometry(0.1, 0.24, 0.32, 18, 4, true).rotateZ(q * Math.PI / 2).translate(q * 0.6, 1.08, 0), bl));
    o.push(...crown(bi, 2.02, 0.33, { gold: 0x2b2630, gem: 0x3dff8b, spikes: 11, tall: 0.62, arches: false, jag: 0.8 }));
    glow.push(rigid(bi, 'chest', new T.OctahedronGeometry(0.065).translate(0, 1.13, 0.31), 0x3dff8b));
  }
  return { crown: crownG, body: mergeGeometries(o.map((g) => { g.deleteAttribute('uv'); return g; })), glow: mergeGeometries(glow.length ? glow : [rigid(bi, 'chest', new T.OctahedronGeometry(0.001), 0)]) };
}
