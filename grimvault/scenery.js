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
  const m = many(G, g, mat, L, tint); m.receiveShadow = true; return m;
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

// ---------- Fernsicht vor der Eishöhle ----------
// Himmel als GLSL-Funktion: Sterne, Mond, Polarlicht. Der Fjord nutzt sie noch einmal für die Spiegelung
export const MOON = [-0.36, 0.3, -0.88];
const SKY = `${NOISE}
  float curt(float a,float y,float s,float b,float amp){ float bx=a*1.5+s*7.; float base=b+(gvF(vec3(bx,time*.03+s,s))-.5)*amp+sin(a*4.1+s*5.+time*.05)*.07+sin(a*9.+s*3.-time*.07)*.022;
    float fold=(gvF(vec3(a*5.+s*3.,time*.06,s+4.))-.5)*1.6; float ray=gvN(vec3((a+fold*.09)*34.,time*.22,s*3.)); ray=mix(ray,gvN(vec3((a+fold*.05)*95.,time*.3,s)),.4);
    float e=y-base; float len=mix(2.6,8.5,ray); return smoothstep(-.02,.05,e)*exp(-max(e,0.)*len)*(.3+1.1*ray*ray)*smoothstep(.32,.62,gvF(vec3(a*1.3+s*2.,time*.025,s+8.))); }
  vec3 sky(vec3 r, float stars){ float a=atan(r.x,-r.z), y=r.y; vec3 c=mix(vec3(.020,.065,.13),vec3(.003,.008,.028),smoothstep(-.02,.55,y)); c+=vec3(.02,.10,.11)*exp(-abs(y)*9.);
    vec3 q=r*190., i=floor(q), f=fract(q)-.5; float s=fract(sin(dot(i,vec3(12.98,78.23,37.7)))*43758.5); c+=mix(vec3(.7,.85,1.),vec3(1.,.85,.7),fract(s*77.))*step(.988,s)*smoothstep(.42,.0,length(f))*(1.1+.7*sin(time*2.3+s*4000.))*smoothstep(.0,.2,y)*stars*2.2;
    float mw=gvF(vec3(r.x*3.+r.y*4.,r.y*3.-r.x*2.,2.)); c+=vec3(.05,.06,.12)*smoothstep(.35,.0,abs(r.x*.7+r.y-.62+(mw-.5)*.3))*mw*stars;
    vec3 m=normalize(vec3(${MOON})); float d=dot(r,m); float md=smoothstep(.99893,.99908,d); c=mix(c,vec3(.95,1.,1.06)*(.62+.38*gvF(vec3(r.xy*62.,1.))),md); c+=vec3(.30,.42,.62)*pow(max(d,0.),420.)*.55*(1.-md)+vec3(.10,.17,.28)*pow(max(d,0.),26.)*.55;
    float c1=curt(a,y,1.,.17,.20), c2=curt(a,y,2.3,.30,.24), c3=curt(a,y,4.1,.10,.12); vec3 lo=vec3(.10,1.,.50), hi=vec3(.62,.16,.95);
    c+=(1.-md)*(mix(lo,hi,smoothstep(.22,.58,y))*c1*1.9+mix(vec3(.08,.85,.8),hi,smoothstep(.32,.62,y))*c2*1.35+lo*c3*.7);
    float sh=mod(time,17.); if(sh<.9){ vec3 k=normalize(vec3(-.5+sh*.9,.62-sh*.28,-.8)); float w=length(cross(r,k)); c+=vec3(1.4)*exp(-w*340.)*smoothstep(.9,.5,sh)*step(0.,dot(r,k))*stars; }
    return c; }`;
const Lm = new T.Vector3(-0.62, 0.62, 0.34).normalize(), Lg = new T.Vector3(0.35, 0.55, -0.75).normalize();
// Fertig beleuchtete Farben je Fläche: Mondlicht, Polarlicht von oben, Dunst mit der Entfernung
function bake(g, base, haze = 1) {
  g = flat(g); const p = g.attributes.position, C = new Float32Array(p.count * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), k = new T.Color(), fog = new T.Color(0.028, 0.092, 0.15);
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.subVectors(b, a).cross(c.sub(a)).normalize(); const d = max(0, n.dot(Lm)), e = max(0, n.dot(Lg)); base(k, a, n, i); const r = k.r, G = k.g, B = k.b; k.setRGB(r * (0.045 + d * 0.62 + e * 0.03), G * (0.075 + d * 0.74 + e * 0.17), B * (0.14 + d * 0.95 + e * 0.12)); k.lerp(fog, haze * sm(35, 175, -a.z) * 0.78); for (let j = 0; j < 3; j++) k.toArray(C, (i + j) * 3); }
  g.setAttribute('color', new T.BufferAttribute(C, 3)); g.deleteAttribute('normal'); return g;
}
const basic = () => new T.MeshBasicMaterial({ vertexColors: true });
const snow = (k, n, rock = 0x55677c, lim = 0.62) => k.set(n.y > lim ? 0xe9f3ff : rock);
const WATER = -8;

export function vista(G, H, time, props, low) {
  const S = new T.Mesh(new T.SphereGeometry(90, 48, 28), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { time, tNoise: { value: noiseTex } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform float time; ${SKY} void main(){ gl_FragColor=vec4(sky(normalize(d),1.),1.); }` })); S.renderOrder = -5; S.frustumCulled = false; G.add(S);
  // Fjord: dunkles Wasser mit Eisschollen am Rand, spiegelt den Himmel
  const w = new T.Mesh(new T.PlaneGeometry(260, 150).rotateX(-PI / 2).translate(0, WATER, -103), new T.ShaderMaterial({ uniforms: { time, gTurn: H.turnU, tNoise: { value: noiseTex } }, vertexShader: 'varying vec3 l,v; uniform float gTurn; void main(){ l=position; vec4 q=modelMatrix*vec4(position,1.); v=(q.xyz-cameraPosition)*vec3(gTurn,1.,gTurn); gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 l,v; uniform float time; ${SKY} void main(){ vec3 r=normalize(v); vec2 p=l.xz; float n=gvF(vec3(p*vec2(.35,.9)+vec2(0.,time*.12),time*.08))-.5, n2=gvF(vec3(p*vec2(1.1,2.6),time*.15))-.5; vec3 k=normalize(vec3(r.x+n*.10+n2*.05,abs(r.y)+.02+abs(n)*.10+n2*.05,r.z)); float fr=pow(1.-abs(r.y),4.); vec3 c=mix(vec3(.004,.020,.034),sky(k,.0)*.85,.28+.62*fr);
      float ice=smoothstep(.53,.57,gvF(vec3(p*.16,3.))+.16*smoothstep(-44.,-30.,l.z)); float cr=smoothstep(.028,.0,abs(gvF(vec3(p*.42,7.))-.5)); c=mix(c,vec3(.13,.27,.38)*(.65+.6*gvF(vec3(p*.7,1.)))*(1.-cr*.75),ice*.9); c=mix(c,vec3(.028,.092,.15),smoothstep(60.,175.,-l.z)*.7); gl_FragColor=vec4(c,1.); }` })); w.frustumCulled = false; G.add(w);

  // Bergketten: gefaltetes Gelände, in der Mitte der Fjord
  const ridge = (x, z) => { let s = 0, a = 1, f = 0.026, q = 1; for (let i = 0; i < 5; i++) { const n = 1 - abs(noise(x * f + i * 13, i * 7, z * f)); const m = n * n * q; s += m * a; q = clamp(m * 1.6); a *= 0.48; f *= 2.1; } return s; };
  const mh = (x, z) => { const d = -z, mid = 9 + 12 * sin(d * 0.021 + 0.4), off = abs(x + 7 * sin(d * 0.03)) - mid, bank = sm(0, 34, off), end = sm(118, 150, d); const peak = 35 * max(0, 1 - hypot((x - 30) / 27, (z + 136) / 30)) ** 1.35 + 26 * max(0, 1 - hypot((x + 44) / 24, (z + 120) / 26)) ** 1.2; return WATER - 2 + 4.6 * Math.exp(-((x - 13.4) ** 2 + (z + 46.5) ** 2) / 70) + (sm(-3, 3, off) * 2.6 + bank * (6 + ridge(x, z) * 17) * sm(24, 62, d) + end * (6 + ridge(x, z) * 9) + peak * (0.62 + 0.38 * ridge(x * 1.6, z * 1.6))) * 1; };
  const nx = low ? 90 : 150, nz = low ? 48 : 80, g = new T.PlaneGeometry(1, 1, nx, nz).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.5 - p.getZ(i), d = 27 + pow(v, 1.35) * 131, x = p.getX(i) * (70 + d * 1.35) + (hash(i, 2, 1) - 0.5) * d * 0.012, z = -d + (hash(i, 5, 1) - 0.5) * d * 0.012; p.setXYZ(i, x, mh(x, z), z); }
  const M = new T.Mesh(bake(g, (k, a, n) => { snow(k, n, a.y > 9 ? 0x5c6d86 : 0x46566a, 0.56 + 0.14 * noise(a.x * 0.2, 1, a.z * 0.2)); if (a.y < WATER + 0.9) k.set(0x9fc4dc); }), basic()); M.frustumCulled = false; G.add(M);

  // Tannen: gezackte Etagen mit Schnee obenauf
  const tiers = []; for (let t = 0; t < 5; t++) { const r = 1.25 - t * 0.23, y = 0.55 + t * 0.62, seg = 14, P = [], q = (i) => { const a = i / seg * TAU + t, rr = r * (i % 2 ? 0.62 : 1); return [sin(a) * rr, y - (i % 2 ? 0 : 0.2), cos(a) * rr]; }; for (let i = 0; i < seg; i++) { const A = q(i), B = q((i + 1) % seg), top = [0, y + 1.05, 0], m = (v) => v.map((c, j) => c * 0.5 + top[j] * 0.5); P.push(...A, ...B, ...m(B), ...A, ...m(B), ...m(A), ...m(A), ...m(B), ...top); } const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); tiers.push(gg); } tiers.push(flat(new T.CylinderGeometry(0.12, 0.18, 0.8, 6).translate(0, 0.3, 0)));
  for (const t of tiers) for (const k of Object.keys(t.attributes)) if (k !== 'position') t.deleteAttribute(k); const pine = bake(mergeGeometries(tiers), (k, a, n, i) => k.set(i % 27 >= 9 && hash(i, 3, 3) > 0.22 || i % 27 >= 18 ? 0xe4f0ff : 0x2f5a55), 0), T1 = []; for (let i = 0; i < 1600 && T1.length < (low ? 110 : 260); i++) { const z = -rnd(29, 84), x = rnd(-1, 1) * (16 - z * 0.62), y = mh(x, z), e = hypot(mh(x + 1, z) - y, mh(x, z + 1) - y); if (y < WATER + 0.9 || e > 1.15 || y > 10 || (abs(x) < 7 && z > -40) || hypot(x - 13, z + 45) < 7.5) continue; const s = rnd(0.8, 1.6); T1.push([x, y - 0.15, z, 0, rnd(6), 0, s, s * rnd(1, 1.35), s]); }
  many(G, pine, basic(), T1, (k, i) => k.setScalar(1 - 0.35 * sm(-40, -84, T1[i][2])));

  // Eisfestung auf dem Felsen im Fjord
  const o = [], win = [], fx = -15, fz = -78, base = -4.5, tower = (x, z, r, h, roof, y = base) => { o.push(flat(new T.CylinderGeometry(r * 0.88, r, h, 8).translate(x, y + h / 2, z)), flat(new T.CylinderGeometry(r * 1.18, r * 0.9, 0.7, 8).translate(x, y + h, z)), flat(new T.ConeGeometry(r * 1.22, roof, 8).translate(x, y + h + 0.35 + roof / 2, z))); for (let i = 0; i < h / 1.5 - 1; i++) { const a = (hash(i, x, z) - 0.5) * 1.6; win.push([x + sin(a) * r * 0.97, y + 1.2 + i * 1.5, z + cos(a) * r * 0.97, 0, a, 0, 0.16, 0.34, 0.1]); } };
  tower(fx, fz, 1.9, 13, 6.5); tower(fx - 3.4, fz + 1, 1.25, 8, 4.4); tower(fx + 3.2, fz + 0.6, 1.35, 9.5, 5); tower(fx + 5.6, fz + 2.4, 0.95, 5.5, 3.2); tower(fx - 5.6, fz + 2.6, 0.95, 5, 3.2); tower(fx + 1.1, fz + 3, 0.7, 7.5, 3.6);
  for (const [x, z, ww, h] of [[fx - 2.6, fz + 2.6, 6, 3.4], [fx + 2.8, fz + 2.8, 6, 3.6], [fx, fz - 1, 8, 6]]) { o.push(tb(ww, h, 1.6, x, base, z)); for (let i = 0; i < 6; i++) o.push(tb(0.5, 0.5, 1.7, x - ww / 2 + 0.4 + i * (ww - 0.8) / 5, base + h, z)); }
  o.forEach((q) => q.deleteAttribute('normal')); G.add(new T.Mesh(bake(mergeGeometries(o), (k, a, n) => k.set(n.y > 0.25 ? 0xeaf5ff : 0x8fb8d8), 0.7), basic()));
  const crag = new T.CylinderGeometry(7.8, 11, base - WATER + 1.5, 17, 6), cp = crag.attributes.position; for (let i = 0; i < cp.count; i++) { const y = cp.getY(i), top = y > (base - WATER) / 2; const k = top ? 1 : 1 + 0.3 * noise(cp.getX(i) * 0.45, y * 0.55, cp.getZ(i) * 0.45); cp.setXYZ(i, cp.getX(i) * k, y, cp.getZ(i) * k * 0.72); } crag.translate(fx, (base + WATER - 1.5) / 2, fz + 0.8); G.add(new T.Mesh(bake(crag, (k, a, n) => k.set(a.y > base + 0.2 && n.y > 0.8 ? 0xe9f3ff : 0x66798f).multiplyScalar(0.85 + 0.3 * hash(a.x, a.y, a.z)), 0.6), basic()));

  // Dorf am rechten Ufer
  const vil = [], hut = (x, z, ry, s) => { const y = max(WATER + 0.4, mh(x, z)) - 0.1, m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s)), roof = new T.CylinderGeometry(1.75, 1.75, 3.3, 3, 1).rotateX(PI / 2).rotateZ(PI).scale(1, 0.86, 1).translate(0, 2.1, 0), pts = [[0, 0.75, 1.42, 0], [0.62, 0.9, 1.42, 0], [1.22, 0.8, 0.3, PI / 2], [-1.22, 0.8, -0.3, PI / 2], [-0.62, 0.9, 1.42, 0]]; for (const q of [tb(2.4, 1.5, 2.8, 0, 0, 0), flat(roof), tb(0.4, 1.2, 0.4, 0.6, 2.4, -0.6)]) vil.push(q.applyMatrix4(m)); for (const [a, b, c, r] of pts) { const v = new T.Vector3(a, b, c).applyMatrix4(m); win.push([v.x, v.y, v.z, 0, ry + r, 0, 0.17 * s, 0.24 * s, 0.05]); } return y; };
  for (const [x, z, r, s] of [[10.5, -36, -0.5, 1], [14.6, -38.4, -0.3, 1.15], [12, -41.5, 0.2, 0.95], [18, -42.5, -0.7, 1], [8.4, -40.8, 0.1, 0.85], [16.4, -34.4, -0.9, 0.9]]) hut(x, z - 8, r, s);
  vil.forEach((q) => q.deleteAttribute('normal')); G.add(new T.Mesh(bake(mergeGeometries(vil), (k, a, n) => k.set(n.y > 0.2 ? 0xf0f7ff : 0x7a5a44), 0.4), basic()));
  many(G, new T.BoxGeometry(2, 2, 2), new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.55, 0.45) }), win);

  // Wikingerschiff, im Ufereis festgefroren
  if (props.longship) { const l = [], m = new T.Matrix4().compose(new T.Vector3(-1.5, WATER + 0.5, -47), new T.Quaternion().setFromEuler(new T.Euler(0.03, 1.15, 0.07)), new T.Vector3(2.7, 2.7, 2.7)); const src = props.longship, bx = new T.Box3().setFromObject(src), ct = bx.getCenter(new T.Vector3()); src.updateMatrixWorld(true); src.traverse((q) => { if (!q.isMesh) return; const c = q.material.color, gg = q.geometry.clone().applyMatrix4(q.matrixWorld).translate(-ct.x, -bx.min.y - 0.3, -ct.z).applyMatrix4(m); for (const k of Object.keys(gg.attributes)) if (k !== 'position') gg.deleteAttribute(k); l.push(bake(gg, (k, a, n) => (n.y > 0.72 ? k.set(0xe6f2ff) : k.copy(c).multiplyScalar(1.5)), 0)); }); const sh = new T.Mesh(mergeGeometries(l), basic()); sh.material.side = T.DoubleSide; G.add(sh); }
  return { mh };
}

// ---------- Fernsicht im Drachenhort: versunkene Zwergenstadt über einem Lavasee ----------
export function abyss(G, H, time, low) {
  const LV = -9, warm = new T.Color(0.34, 0.085, 0.022);
  const S = new T.Mesh(new T.SphereGeometry(90, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { time, tNoise: { value: noiseTex } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float time; ${NOISE} void main(){ vec3 r=normalize(d); float y=r.y, sm=gvF(vec3(r.x*3.,y*4.-time*.03,2.)), s2=gvF(vec3(r.x*7.+sm*2.,y*7.-time*.05,5.)); vec3 c=mix(vec3(.62,.17,.035),vec3(.10,.022,.022),smoothstep(-.06,.26,y+(sm-.5)*.22)); c=mix(c,vec3(.018,.007,.014),smoothstep(.2,.62,y+(s2-.5)*.25)); c+=vec3(.5,.14,.02)*exp(-abs(y+.02)*13.)*(.6+s2*.7); gl_FragColor=vec4(c,1.); }` })); S.renderOrder = -5; S.frustumCulled = false; G.add(S);
  const W = new T.Mesh(new T.PlaneGeometry(260, 140).rotateX(-PI / 2).translate(0, LV, -97), new T.ShaderMaterial({ uniforms: { time, tNoise: { value: noiseTex } }, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 w; uniform float time; ${NOISE} void main(){ vec2 p=w.xz*.33; vec2 f=vec2(gvF(vec3(p*.35,time*.03)),gvF(vec3(p*.35+9.,time*.03))); float n=gvF(vec3(p*.6+f*3.+time*vec2(.02,.03),time*.05)), v=abs(gvF(vec3(p*1.1+f*2.,time*.04+4.))-.5); float c=smoothstep(.5,.64,n); vec3 col=mix(mix(vec3(1.1,.16,.012),vec3(2.1,.7,.08),smoothstep(.48,.32,n)),vec3(.10,.022,.014),c)+vec3(1.3,.26,.02)*c*smoothstep(.045,.0,v); col=mix(col,vec3(.52,.14,.03),smoothstep(55.,160.,-w.z)*.75); gl_FragColor=vec4(col,1.); }` })); W.frustumCulled = false; G.add(W);
  // Licht kommt von unten aus der Lava, oben ein Rest kühles Licht; in der Ferne Glutdunst
  const lit = (g, col, haze = 1) => { g = flat(g); const p = g.attributes.position, C = new Float32Array(p.count * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), k = new T.Color(); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.subVectors(b, a).cross(c.clone().sub(a)).normalize(); for (let j = 0; j < 3; j++) { const y = p.getY(i + j), up = sm(26, LV, y), w = up * up * (0.62 - n.y * 0.35) * 1.5 + max(0, n.x * 0.5 - n.y * 0.2 + n.z * 0.25) * 0.28, q = max(0, n.y * 0.8 + n.z * 0.35) * 0.17; k.setRGB(col[0] * (w * 1.5 + q * 0.75 + 0.03), col[1] * (w * 0.42 + q * 0.62 + 0.014), col[2] * (w * 0.12 + q * 0.85 + 0.02)); k.lerp(warm, haze * sm(34, 150, -p.getZ(i + j)) * 0.72 * (0.12 + 0.88 * sm(34, 2, y))); k.toArray(C, (i + j) * 3); } } g.setAttribute('color', new T.BufferAttribute(C, 3)); g.deleteAttribute('normal'); return g; };
  const add = (list, col, haze) => { list.forEach((q) => q.deleteAttribute('normal')); const m = new T.Mesh(lit(mergeGeometries(list), col, haze), basic()); m.frustumCulled = false; G.add(m); return m; };
  // Gewaltige Felspfeiler vom Lavasee bis unter die Decke
  const rockL = []; for (const [x, z, a, b] of [[-31, -52, 5, 4], [33, -56, 6, 4.5], [-13, -92, 6, 4], [52, -84, 9, 7], [-58, -86, 10, 7], [20, -122, 8, 5], [-36, -128, 9, 6], [70, -130, 12, 9], [-84, -132, 14, 9]]) { const g = new T.CylinderGeometry(1, 1, 60, 13, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 60 + 0.5, X = p.getX(i), Z = p.getZ(i), w = (a * pow(1 - y, 2.2) * 1.5 + b * pow(y, 2.4) * 1.5 + b * 0.5) * (1 + 0.27 * noise(X * 2 + x, y * 7, Z * 2) + 0.18 * noise(X * 5, y * 19, Z * 5 + z)); p.setXYZ(i, x + X * w, LV - 2 + y * 60, z + Z * w); } rockL.push(flat(g)); } add(rockL, [0.62, 0.5, 0.46]);
  // Zwergenstadt auf Terrassen, mit Türmen, Toren und glühenden Fenstern
  const o = [], win = [], put = (...g) => o.push(...g), tower = (x, y, z, w, h, roof = 1) => { put(tb(w, h, w, x, y, z, 0.84, 0.84), tb(w * 1.12, h * 0.07, w * 1.12, x, y + h * 0.93, z), roof ? tb(w * 0.98, w * 1.1, w * 0.98, x, y + h, z, 0.05, 0.05) : tb(w * 0.6, w * 0.5, w * 0.6, x, y + h, z)); const n = max(1, floor(w / 1.1)), m = floor(h / 1.7); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (hash(i + x, j + z, 3) < 0.62) win.push([x + (j - (n - 1) / 2) * w * 0.72 / n, y + 1 + i * 1.6, z + w * 0.5 * (1 - 0.16 * (1 + i * 1.6) / h) + 0.02, 0, 0, 0, 0.15, 0.36, 0.06]); };
  const city = (cx, cz, s, seed) => { for (let t = 0; t < 4; t++) { const w = (26 - t * 5.4) * s, y = LV - 1 + t * 3.4 * s, z = cz - t * 3 * s; put(tb(w, 3.6 * s + (t ? 0 : 1), 9 * s, cx, y, z, 0.97, 0.94)); const n = 7 - t; for (let i = 0; i < n; i++) { const q = hash(i, t, seed), x = cx + ((i + 0.5) / n - 0.5) * w * 0.9; tower(x, y + 3.5 * s, z + 1.4 * s - q * 2, (1.5 + q * 1.3) * s, (3 + hash(i, t, seed + 4) * 6 + t * 1.6) * s, q > 0.35); } for (let i = 0; i < 12; i++) if (hash(i, t + 9, seed) < 0.6) win.push([cx + (i / 11 - 0.5) * w * 0.84, y + 1.7 * s, z + 4.4 * s, 0, 0, 0, 0.2 * s, 0.5 * s, 0.1]); } tower(cx, LV + 12 * s, cz - 12 * s, 4.6 * s, 17 * s); };
  city(2, -72, 1.15, 1); city(-44, -100, 1.3, 7); city(46, -108, 1.4, 12);
  // Bogenbrücke quer durch die Halle
  { const y = 3.2, z = -50; put(tb(64, 0.9, 2.6, 0, y, z)); for (const k of [-1, 1]) for (let i = 0; i < 33; i++) put(tb(0.35, 0.8, 0.35, -31 + i * 1.94, y + 0.9, z + k * 1.2)); for (let i = 0; i < 5; i++) { const x = -24.5 + i * 12.25; put(tb(2, 13, 2.3, x, LV - 1, z, 0.8, 0.95)); for (let j = 0; j < 7; j++) for (const k of [-1, 1]) { const a = (j + 0.5) / 7 * PI / 2; put(tb(1.5, 0.8, 2.2, x + k * (6.1 - sin(PI / 2 - a) * 5.2) * 1, y - 5.2 + sin(a) * 5, z, 1, 1, 0, 0, k * (PI / 2 - a))); } win.push([x, y + 2.3, z + 1.2, 0, 0, 0, 0.22, 0.3, 0.22]); put(tb(0.2, 1.1, 0.2, x, y + 0.9, z + 1.2)); } }
  add(o, [0.74, 0.6, 0.54]); many(G, new T.BoxGeometry(2, 2, 2), new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.15, 0.28) }), win);
  // Zerklüftetes Ufer direkt vor dem Durchbruch und ferne Lavafälle
  { const g = new T.PlaneGeometry(90, 26, low ? 50 : 90, low ? 14 : 26).rotateX(-PI / 2).translate(0, 0, -36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = -z - 23; p.setY(i, -1.4 - min(9.5, pow(max(0, d) / 6, 1.2) * 5) + (abs(noise(x * 0.24, 1, z * 0.24)) * 3.4 - 1) * sm(1, 6, d) + sm(16, 40, abs(x)) * 2); } add([flat(g)], [1.1, 0.85, 0.75]); }
  for (const [x, z, w, t] of [[-25, -58, 3.4, 26], [24, -66, 4.2, 28], [-22, -104, 6, 40], [33, -118, 7, 42]]) lavafall(G, time, x, z, 0, w, t, LV, 1.2);
}
