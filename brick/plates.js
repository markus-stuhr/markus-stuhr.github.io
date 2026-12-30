// Bodenplatten: flach, Straße, Insel, die alten Relief-Platten (Geometrie LDraw) und „ohne Platte“.
// Alles wird um den Nullpunkt gebaut, y = 0 ist die Oberfläche unter den Noppen.
import * as THREE from 'three';
import * as E from './engine.js?v=7';

export const SIZES = [[16, 16], [16, 32], [32, 32], [48, 48]];
export const COLORS = [['Wiese', '#1f7a3d'], ['Hellgrün', '#58a52c'], ['Sand', '#d9bb7b'], ['Wasser', '#0b63b0'], ['Hellgrau', '#9a9fa8'], ['Dunkelgrau', '#54585f'], ['Schnee', '#f2f3f2'], ['Schwarz', '#17191c'], ['Rosa', '#e78fb8']];
// color: passende Anfangsfarbe, rock: Farbe der Steilhänge
export const KINDS = {
  flat:  { name: 'Eben', color: '#1f7a3d' }, road: { name: 'Straße', color: '#1f7a3d' }, island: { name: 'Insel', color: '#58a52c' },
  3947:  { name: 'Mond', color: '#9a9fa8' }, 2552: { name: 'Burgberg', color: '#1f7a3d', rock: '#8d9198' }, 6092: { name: 'Burg mit Treppen', color: '#9a9fa8' },
  6024:  { name: 'Schlucht', color: '#d9bb7b', rock: '#a8743f' }, 30271: { name: 'Vier Berge', color: '#58a52c', rock: '#6b6f77' }, 51542: { name: 'Festung', color: '#54585f', rock: '#7d828b' },
  none:  { name: 'Ohne Platte', color: '#1f7a3d' },
};
export const START = { kind: 'flat', w: 32, d: 32, color: '#1f7a3d' };
export const isRelief = k => +k > 0;
const ROAD = 7;                              // halbe Fahrbahnbreite in Noppen, Straße läuft entlang z

let relief = null; const geoms = {};
export const reliefData = async () => (relief ||= await (await fetch('data/plates.json?v=1')).json());
export async function preparePlate(p) {
  if (!isRelief(p.kind)) return;
  await reliefData();
  geoms[p.kind] ||= await (await fetch(`catalog/geo/${p.kind}.json`)).json();
}
// Gespeicherte Angaben vervollständigen, feste Größen einsetzen
export function normalize(g = {}) {
  const p = { ...START, ...g }; if (p.road) p.kind = 'road'; delete p.road;
  if (!KINDS[p.kind]) p.kind = 'flat';
  if (p.kind === 'none') { p.w = 64; p.d = 48; } else if (isRelief(p.kind)) { p.w = +p.kind > 30000 ? 48 : 32; p.d = 32; } else if (!SIZES.some(s => s[0] === p.w && s[1] === p.d)) { p.w = START.w; p.d = START.d; }
  return p;
}

const cell = (p, x, z) => { const r = isRelief(p.kind) && relief?.[p.kind], i = Math.floor(x + p.w / 2), k = Math.floor(z + p.d / 2); return r && i >= 0 && k >= 0 && i < r.w && k < r.d ? r.h[k * r.w + i] : 1000; };
// Höhe des Bodens unter einem Rechteck
export function groundAt(p, gx, gz, w, d) {
  if (!isRelief(p.kind)) return 0;
  let m = 0;
  for (let x = Math.floor(gx - w / 2 + 0.01) + 0.5; x < gx + w / 2; x++) for (let z = Math.floor(gz - d / 2 + 0.01) + 0.5; z < gz + d / 2; z++) m = Math.max(m, cell(p, x, z) % 1000);
  return m / 20;
}
// Noppenhöhe am Punkt (für Räder)
export const studsAt = (p, x, z) => p.kind === 'none' || p.kind === 'road' && Math.abs(x) < ROAD ? 0 : cell(p, x, z) >= 1000 ? 0.2 : 0;
// Sehstrahl gegen das Relief; vor einer Wand zählt das Feld davor
export function hitRelief(p, ray) {
  const o = ray.origin, v = ray.direction, last = new THREE.Vector3(), q = new THREE.Vector3(), top = 8;
  let t = v.y < 0 && o.y > top ? (top - o.y) / v.y : 0;
  for (let first = true; t < 300; t += 0.08, first = false) {
    q.copy(o).addScaledVector(v, t);
    if (q.y < 0) return null;
    if (Math.abs(q.x) <= p.w / 2 && Math.abs(q.z) <= p.d / 2) {
      const h = (cell(p, q.x, q.z) % 1000) / 20;
      if (q.y <= h) return { point: !first && h - q.y > 0.3 ? last : q, t };
    }
    last.copy(q);
  }
  return null;
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
// Küstenlinie der Insel: > 0 Land, in Noppen
const coast = (p, x, z) => { const a = Math.atan2(z, x), R = Math.min(p.w, p.d) / 2 * (0.66 + 0.11 * Math.sin(3 * a + 1) + 0.06 * Math.sin(5 * a + 2.3)); return R - Math.hypot(x * Math.min(1, p.d / p.w), z * Math.min(1, p.w / p.d)); };
const SEA = '#0b63b0', SHALLOW = '#2f93cf', BEACH = '#dcc083';
const islandColor = (p, x, z) => { const c = coast(p, x, z); return c > 2 ? p.color : c > 0 ? BEACH : c > -1.6 ? SHALLOW : SEA; };

function topTexture(p) {
  if (p.kind === 'road') {
    const px = 32, [c, x] = canvas(ROAD * 2 * px, p.d * px);
    x.fillStyle = '#4b4e54'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#e9e9e4'; for (const u of [0.35, ROAD * 2 - 0.6]) x.fillRect(u * px, 0, 0.25 * px, c.height);
    for (let z = 1; z < p.d; z += 4) x.fillRect((ROAD - 0.15) * px, z * px, 0.3 * px, 2 * px);
    return [c, ROAD * 2, p.d];
  }
  const px = 32, [c, x] = canvas(p.w * px, p.d * px); x.fillStyle = SEA; x.fillRect(0, 0, c.width, c.height);
  for (const [off, col] of [[-1.6, SHALLOW], [0, BEACH], [2, p.color]]) {
    x.fillStyle = col; x.beginPath();
    for (let i = 0; i < 360; i++) { const a = i / 180 * Math.PI, kx = Math.min(1, p.d / p.w), kz = Math.min(1, p.w / p.d); let r = 0; while (coast(p, Math.cos(a) * r, Math.sin(a) * r) > off && r < 60) r += 0.05; x.lineTo((Math.cos(a) * r + p.w / 2) * px, (Math.sin(a) * r + p.d / 2) * px); }
    x.fill();
  }
  return [c, p.w, p.d];
}

export function buildPlate(p) {
  const g = new THREE.Group(), { w, d } = p;
  if (p.kind === 'none') return g;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (isRelief(p.kind)) {
    const r = relief[p.kind], { geo } = E.catalogGeometry(geoms[p.kind], { base: 0, studSegs: 16 });
    geo.translate(-r.ox, 0, -r.oz);
    const rock = KINDS[p.kind].rock, mat = E.plasticMaterial(rock ? '#fff' : p.color, { roughness: 0.28, vertexColors: !!rock });
    if (rock) {                              // Steilhänge steinfarben, Noppenflanken bleiben Plattenfarbe
      const P = geo.attributes.position, N = geo.attributes.normal, C = new Float32Array(P.count * 3), a = new THREE.Color(p.color), b = new THREE.Color(rock);
      for (let i = 0; i < P.count; i += 3) {
        const y = Math.max(P.getY(i), P.getY(i + 1), P.getY(i + 2)), lo = Math.min(P.getY(i), P.getY(i + 1), P.getY(i + 2)), n = (N.getY(i) + N.getY(i + 1) + N.getY(i + 2)) / 3;
        const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, h = cell(p, x, z), stud = h >= 1000 && lo > (h - 1000) / 20 - 0.03;
        const c = !stud && y > 0.02 && n < 0.95 ? b : a;
        for (let k = 0; k < 3; k++) c.toArray(C, (i + k) * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    }
    add(geo, mat); return g;
  }
  const X = w / 2, Z = d / 2, r = 0.4, sh = new THREE.Shape();
  sh.moveTo(-X + r, -Z); sh.lineTo(X - r, -Z); sh.absarc(X - r, -Z + r, r, -Math.PI / 2, 0);
  sh.lineTo(X, Z - r); sh.absarc(X - r, Z - r, r, 0, Math.PI / 2);
  sh.lineTo(-X + r, Z); sh.absarc(-X + r, Z - r, r, Math.PI / 2, Math.PI);
  sh.lineTo(-X, -Z + r); sh.absarc(-X + r, -Z + r, r, Math.PI, Math.PI * 1.5);
  const slab = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false, curveSegments: 8 });
  slab.rotateX(-Math.PI / 2); slab.translate(0, -0.25, 0);
  const island = p.kind === 'island', mat = E.plasticMaterial(island ? SEA : p.color, { roughness: 0.28 });
  add(E.fromBuffer(slab), mat);
  const pos = [];
  for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) if (studsAt(p, i - X + 0.5, k - Z + 0.5)) pos.push([i - X + 0.5, k - Z + 0.5]);
  const studs = new THREE.InstancedMesh(E.prepareGeometry(new Float32Array(0), { studs: [[0, 0, 0]], studSegs: 24 }), island ? E.plasticMaterial('#fff', { roughness: 0.28 }) : mat, pos.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  pos.forEach(([x, z], i) => { studs.setMatrixAt(i, m.makeTranslation(x, 0, z)); if (island) studs.setColorAt(i, col.set(islandColor(p, x, z))); });
  studs.castShadow = studs.receiveShadow = true; studs.computeBoundingSphere(); g.add(studs);
  if (p.kind !== 'flat') {
    const [c, tw, td] = topTexture(p), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(tw - (tw === w ? 0.1 : 0), td - 0.02), new THREE.MeshStandardMaterial({ map: t, roughness: p.kind === 'road' ? 0.5 : 0.28, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.004; top.receiveShadow = true; g.add(top);
  }
  return g;
}

// Kleines Bild für die Auswahl: Draufsicht mit Schattierung aus den Höhen
export function platePicture(kind, color) {
  const p = normalize({ kind, color, w: 32, d: 32 }), rel = isRelief(kind) && relief[kind], S = 3, W = rel ? rel.w : 32, D = 32, [c, x] = canvas(W * S, D * S);
  if (kind === 'none') { for (let i = 0; i < 4; i++) { x.fillStyle = ['#b98656', '#a87748', '#c08d5c', '#ad7c4c'][i]; x.fillRect(0, i * 8 * S, W * S, 8 * S - 1); } return c.toDataURL(); }
  const a = new THREE.Color(p.color), b = new THREE.Color(KINDS[kind].rock || p.color), q = new THREE.Color(), H = (i, k) => rel ? rel.h[Math.min(D - 1, Math.max(0, k)) * W + Math.min(W - 1, Math.max(0, i))] % 1000 : 0;
  if (kind === 'road' || kind === 'island') { x.fillStyle = p.color; x.fillRect(0, 0, W * S, D * S); const [t, tw] = topTexture(p); x.drawImage(t, (W - tw) / 2 * S, 0, tw * S, D * S); }
  for (let i = 0; i < W; i++) for (let k = 0; k < D; k++) {
    const stud = rel ? rel.h[k * W + i] >= 1000 : studsAt(p, i - W / 2 + 0.5, k - D / 2 + 0.5) > 0, sl = (H(i + 1, k) - H(i - 1, k) + H(i, k + 1) - H(i, k - 1)) / 2;
    if (kind !== 'road' && kind !== 'island') { q.copy(stud ? a : b).multiplyScalar(Math.max(0.35, Math.min(1.9, 0.85 + H(i, k) / 420 + sl / 70))); x.fillStyle = '#' + q.getHexString(); x.fillRect(i * S, k * S, S, S); }
    if (stud) { x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(i * S, k * S, S - 1, 1); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(i * S, k * S + S - 1, S, 1); }
  }
  return c.toDataURL();
}
