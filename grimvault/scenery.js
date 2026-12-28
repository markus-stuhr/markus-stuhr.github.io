// Bausteine für die Kulissen: Rauschen, Instanzen, Basalt, Kolosse, Lavafälle, Kristalle, Fernsicht mit Fjord und Bergen.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stoneify, NOISE, noiseTex } from './shaders.js';
import { rnd } from './clock.js';

const { sin, cos, PI, abs, hypot, max, min, atan2, floor, sqrt, pow } = Math;
export const TAU = PI * 2, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
// Weiches Rauschen, -1 bis 1
export const noise = (x, y, z) => { const X = floor(x), Y = floor(y), Z = floor(z), f = (v) => v * v * (3 - 2 * v), a = f(x - X), b = f(y - Y), c = f(z - Z), l = (p, q, t) => p + (q - p) * t, h = (i, j, k) => hash(X + i, Y + j, Z + k); return l(l(l(h(0, 0, 0), h(1, 0, 0), a), l(h(0, 1, 0), h(1, 1, 0), a), b), l(l(h(0, 0, 1), h(1, 0, 1), a), l(h(0, 1, 1), h(1, 1, 1), a), b), c) * 2 - 1; };
export const fbm = (x, y, z) => noise(x, y, z) * 0.6 + noise(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.12;
// Zusätzliches Leuchten in ein fertiges Material einsetzen; im Code: vGv = Weltposition, normal, vViewPosition
export function emit(mat, code, uni = {}) {
  const f = mat.onBeforeCompile, k = mat.customProgramCacheKey?.() || ''; mat.onBeforeCompile = (s, r) => { f.call(mat, s, r); Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace('void main() {', Object.keys(uni).map((n) => `uniform float ${n};`).join('') + 'void main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + code); };
  mat.customProgramCacheKey = () => k + code; return mat;
}
const dummy = new T.Object3D();
// Viele gleiche Teile: list = [x, y, z, rx, ry, rz, sx, sy, sz]
export function many(G, geo, mat, list, tint) { const m = new T.InstancedMesh(geo, mat, list.length), k = new T.Color(); list.forEach((q, i) => { dummy.position.set(q[0], q[1], q[2]); dummy.rotation.set(q[3], q[4], q[5], 'YXZ'); dummy.scale.set(q[6], q[7] ?? q[6], q[8] ?? q[6]); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (tint) m.setColorAt(i, tint(k, i)); }); m.frustumCulled = false; G.add(m); return m; }
export const cone = (seg = 6) => { const g = new T.ConeGeometry(1, 1, seg, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = atan2(p.getX(i), p.getZ(i)); if (y < 0.49 && y > -0.49) p.setXYZ(i, p.getX(i) * (0.8 + 0.25 * hash(floor(a * 3), 1, y * 9)), y, p.getZ(i) * (0.8 + 0.25 * hash(floor(a * 3), 1, y * 9))); } return g.translate(0, 0.5, 0); };
const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.deleteAttribute('color'); q.computeVertexNormals(); return q; };

// Sich verjüngender Quader: Breite, Höhe, Tiefe, Fußpunkt, Verjüngung oben, Drehung
const tb = (w, h, d, x, y, z, tx = 1, tz = 1, rx = 0, ry = 0, rz = 0) => { const g = new T.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tx); p.setZ(i, p.getZ(i) * tz); } g.translate(0, h / 2, 0); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))); return flat(g.translate(x, y, z)); };
const lump = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 1) => flat(new T.IcosahedronGeometry(r, d).scale(sx, sy, sz).translate(x, y, z));
const tube = (pts, r, n = 7) => flat(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 12, r, n));

// Steinerner König, die Hände auf dem Schwert. Blickt nach +z, rund 11 hoch. style: 'dwarf' oder 'frost'
export function colossus(style = 'dwarf') {
  const o = [], dw = style === 'dwarf', W = dw ? 1.18 : 0.94, add = (...g) => o.push(...g);
  add(tb(5, 0.7, 4.4, 0, 0, 0), tb(4.5, 0.9, 3.9, 0, 0.7, 0, 0.94, 0.94)); // Sockel
  for (const s of [-1, 1]) {
    add(tb(1.25 * W, 0.7, 1.9, s * 0.85 * W, 1.6, 0.35, 0.9, 0.75), tb(1.15 * W, 2, 1.25, s * 0.82 * W, 2.2, 0, 1.12, 1.05)); // Stiefel, Beine
    add(lump(1.02, s * 2.0 * W, 7.35, 0, 1.05, 0.82, 1.05), tb(1.5, 0.3, 1.9, s * 2.05 * W, 7.75, 0, 0.8, 0.8, 0, 0, -s * 0.35)); // Schultern
    add(tb(0.85, 2.1, 0.9, s * 2.15 * W, 5.3, 0.15, 1.1, 1.1, 0, 0, s * 0.05), tb(0.75, 2.2, 0.8, s * 0.42, 4.9, 1.75, 1.1, 1.1, -0.72, 0, -s * 0.72), lump(0.46, s * 0.26, 5.0, 1.85, 1, 0.8, 1)); // Arme, Hände
  }
  add(tb(3.1 * W, 1.9, 1.9, 0, 3.7, 0, 0.86, 0.9), tb(1.0, 2.7, 0.24, 0, 2.2, 1.05, 0.9, 1, -0.06), tb(2.75 * W, 0.42, 1.95, 0, 5.3, 0), lump(0.36, 0, 5.5, 0.98, 1, 1, 0.5)); // Rock, Schurz, Gürtel
  add(tb(2.7 * W, 2.35, 1.75, 0, 5.6, 0, 1.18, 1.05), tb(1.6 * W, 1.3, 0.3, 0, 6.15, 0.86, 1.15, 1)); // Brust
  add(tb(3.9 * W, 7, 0.35, 0, 1.6, -1.15, 0.8, 1, 0.03)); // Umhang
  add(tb(1.35, 1.5, 1.3, 0, 7.95, 0.12, 0.95, 0.95), tb(0.34, 0.5, 0.35, 0, 8.45, 0.82, 0.7, 0.7), tb(1.4, 0.26, 0.4, 0, 8.95, 0.68)); // Kopf, Nase, Brauen
  if (dw) add(tb(1.45, 2.5, 0.75, 0, 6.05, 0.95, 1, 1, 0.1), tb(0.5, 1.2, 0.45, 0, 5.5, 1.15, 1.6, 1.2), tb(0.38, 1.7, 0.4, -0.72, 6.7, 1.0, 1.3, 1), tb(0.38, 1.7, 0.4, 0.72, 6.7, 1.0, 1.3, 1)); else add(tb(0.9, 1.3, 0.5, 0, 6.95, 0.72, 1.4, 1.1, 0.1));
  add(tb(1.62, 0.34, 1.6, 0, 9.15, 0.1), tb(1.5, 1.05, 1.5, 0, 9.45, 0.1, 0.35, 0.35), tb(0.22, 1.25, 1.75, 0, 9.4, 0.1, 1, 0.3)); // Helm
  if (dw) for (const s of [-1, 1]) add(tube([[s * 0.7, 9.35, 0.1], [s * 1.35, 9.5, 0.15], [s * 1.7, 10.2, 0.3], [s * 1.55, 10.9, 0.4]], 0.17)); else for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.6; add(tb(0.24, 1.5 - abs(i - 3) * 0.2, 0.2, sin(a) * 0.78, 9.4, 0.1 + cos(a) * 0.72, 0.1, 0.2, cos(a) * 0.14, 0, -sin(a) * 0.2)); }
  add(tb(0.5, 3.3, 0.2, 0, 1.55, 1.95, 1.5, 1), tb(2.1, 0.32, 0.42, 0, 4.72, 1.95), tb(0.26, 0.85, 0.26, 0, 5, 1.95), lump(0.3, 0, 5.95, 1.95)); // Schwert
  const eyes = mergeGeometries([-1, 1].map((s) => tb(0.32, 0.12, 0.1, s * 0.36, 8.74, 0.8)));
  return { body: mergeGeometries(o), eyes };
}
export function placeColossus(G, H, body, eyes, list, mat, eyeColor) { for (const [x, y, z, ry, s] of list) { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); g.userData.c = new T.Vector3(x, 4, z); const m = new T.Mesh(body, mat); m.receiveShadow = true; g.add(m, new T.Mesh(eyes, new T.MeshBasicMaterial({ color: eyeColor }))); G.add(g); H.occ.push(g); } }

// Sechseckige Basaltsäulen, dicht gepackt: at(x, z) liefert die Höhe oder 0
export function basalt(G, mat, r0, r1, step, at, tint) {
  const g = flat(new T.CylinderGeometry(0.93, 1, 1, 6, 1).translate(0, 0.5, 0)), L = []; const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.9) p.setY(i, 1 + p.getX(i) * 0.02); g.computeVertexNormals();
  for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const x = (i + (j & 1) * 0.5) * step, z = j * step * 0.866, r = hypot(x, z); if (r < r0 || r > r1) continue; const h = at(x, z, r, hash(i, j, 3)); if (h > 0.2) L.push([x, -1.8, z, (hash(i, j, 5) - 0.5) * 0.05, PI / 6, (hash(i, j, 6) - 0.5) * 0.05, step * 0.57, h + 0.6, step * 0.57]); }
  // Die Südseite ist ein eigenes Mesh: Es verschwindet, sobald die Kamera dahinter steht
  const S = L.filter((q) => q[2] > abs(q[0]) * 0.55), N = L.filter((q) => q[2] <= abs(q[0]) * 0.55); many(G, g, mat, N, tint).receiveShadow = true; const m = many(G, g, mat, S, tint); m.receiveShadow = true; return m;
}

// Lava- oder Wasserfall: Band aus einer Kurve, der Shader lässt es fließen
export function lavafall(G, time, x, z, ry, w, top, bottom, out = 1.4) {
  const n = 26, m = 8, P = [], U = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, u = i / m - 0.5, arc = t < 0.12 ? t / 0.12 * 0.75 : 0.75 + (t - 0.12) * 0.3, ww = w * (0.72 + 0.28 * sm(0, 0.3, t) + 0.22 * sm(0.7, 1, t)) * (1 + 0.1 * noise(t * 7, i > m / 2 ? 3 : 9, x)); P.push(u * ww, top + (bottom - top) * pow(max(0, t - 0.07) / 0.93, 1.12), arc * out + (0.25 - u * u) * 0.9); U.push(i / m, t); }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const o = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time, tNoise: { value: noiseTex }, asp: { value: (top - bottom) / w } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float time,asp; ${NOISE} void main(){ vec2 p=vec2(u.x*5.,u.y*asp*1.6-time*.62); float s=gvF(vec3(p.x*1.7,p.y*.5,3.)), n=gvF(vec3(p*vec2(1.,.75)+s*1.4,time*.1)); float edge=smoothstep(.0,.16,u.x)*smoothstep(1.,.84,u.x);
      float c=smoothstep(.44,.56,n)*(1.-.7*smoothstep(.75,1.,u.y)); if(edge*(.6+n)<.28) discard; vec3 hot=mix(vec3(1.25,.16,.012),vec3(2.3,.78,.09),smoothstep(.52,.34,n)*edge); vec3 col=mix(hot,vec3(.16,.022,.008),c*.92); col+=vec3(1.1,.34,.04)*smoothstep(.88,1.,u.y); gl_FragColor=vec4(col,1.); }` })); o.position.set(x, 0, z); o.rotation.y = ry; G.add(o); return o;
}

// Kristallgruppen, von innen leuchtend
export function crystals(G, time, cs, tint, glow = 1) {
  const cg = mergeGeometries([new T.CylinderGeometry(0.72, 1, 0.8, 6, 1).translate(0, 0.4, 0), new T.ConeGeometry(0.72, 0.34, 6, 1).translate(0, 0.97, 0)]);
  const cm = emit(stoneify(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, flatShading: true }), { scale: 0.8, dark: 0.7, sat: 1, bump: 0.012, cracks: 0.5, wet: 0 }), `{ float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.8); totalEmissiveRadiance += diffuseColor.rgb*${glow.toFixed(2)}*(f*.55+.10+.35*smoothstep(3.5,-1.4,vGv.y)*(.75+.25*sin(gvT*1.1+vGv.x*.7))); }`, { gvT: time });
  const m = many(G, cg, cm, cs, tint); m.receiveShadow = true; return { mesh: m, mat: cm };
}
export const clump = (cs, x, y, z, n, s) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), d = i ? rnd(0.5, 1.5) * s : 0, l = (i ? rnd(1.1, 2.6) : 4) * s; cs.push([x + sin(a) * d, y - 0.35 * min(1, s), z + cos(a) * d, cos(a) * (i ? rnd(0.2, 0.65) : 0.08), 0, -sin(a) * (i ? rnd(0.2, 0.65) : 0.08), (i ? rnd(0.2, 0.42) : 0.52) * s, l, (i ? rnd(0.2, 0.42) : 0.52) * s]); } };

// Kettenglieder von oben herab
export function chain(L, x, y0, y1, z) { const n = floor((y0 - y1) / 0.36); for (let i = 0; i <= n; i++) L.push([x, y0 - i * 0.36, z, 0, (i % 2) * PI / 2, 0, 1]); }
export const link = () => new T.TorusGeometry(0.17, 0.05, 5, 9).scale(0.75, 1.35, 1);
// Käfig mit Skelettresten hängt an der Kette
export const cage = () => { const o = [new T.TorusGeometry(0.75, 0.06, 5, 14).rotateX(PI / 2), new T.TorusGeometry(0.75, 0.06, 5, 14).rotateX(PI / 2).translate(0, 1.7, 0), new T.CylinderGeometry(0.78, 0.78, 0.1, 14).translate(0, -0.03, 0), new T.TorusGeometry(0.13, 0.05, 5, 9).translate(0, 2.5, 0)]; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; o.push(new T.CylinderGeometry(0.04, 0.04, 1.7, 5).translate(sin(a) * 0.75, 0.85, cos(a) * 0.75), new T.CylinderGeometry(0.035, 0.035, 1.02, 5).translate(0, 0.5, 0).rotateX(-0.75).translate(0, 1.7, 0.72).rotateY(a)); } return mergeGeometries(o.map(flat)); };

// Fledermäuse: Der Shader fliegt sie im Kreis und schlägt mit den Flügeln
export function bats(G, time, n, color, y = 9) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.22, 0, 0, -0.2, 0.42, 0, 0.12, 0.42, 0, 0.12, 0, 0, -0.2, 0.5, 0, -0.16, 0.42, 0, 0.12, 0.5, 0, -0.16, 0.95, 0, -0.1, 0, 0, 0.22, -0.42, 0, 0.12, 0, 0, -0.2, -0.42, 0, 0.12, -0.5, 0, -0.16, 0, 0, -0.2, -0.42, 0, 0.12, -0.95, 0, -0.1, -0.5, 0, -0.16], 3)); const s = []; for (let i = 0; i < n; i++) s.push(rnd(TAU), rnd(8, 16), rnd(-1.6, 2.4), rnd(0.75, 1.3)); g.setAttribute('s', new T.InstancedBufferAttribute(new Float32Array(s), 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time, col: { value: new T.Color(color) }, yy: { value: y } }, vertexShader: `attribute vec4 s; uniform float time,yy; void main(){ float a=s.x+time*.42*s.w, r=s.y+sin(time*.5+s.x*3.)*2.; vec3 p=position; p.y+=abs(p.x)*sin(time*13.*s.w+s.x*9.)*.95; p*=s.w*.8; float c=cos(-a),d=sin(-a); p=vec3(c*p.x+d*p.z,p.y,-d*p.x+c*p.z); p+=vec3(cos(a)*r,yy+s.z+sin(time*.9+s.x*5.)*.8,sin(a)*r); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`, fragmentShader: 'uniform vec3 col; void main(){ gl_FragColor=vec4(col,1.); }' })); m.frustumCulled = false; G.add(m); return m;
}
