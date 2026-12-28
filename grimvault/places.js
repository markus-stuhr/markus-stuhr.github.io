// Die Orte: Gruft, Drachenhort, Eishöhle. Jeder Ort liefert Farben fürs Licht und baut seine Kulisse in eine Gruppe.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stoneify, NOISE, noiseTex } from './shaders.js';
import { props, Fig } from './figures.js';
import { buildDragon, horn } from './dragon.js';
import { TAU, clamp, sm, hash, noise, fbm, emit, many, cone, colossus, placeColossus, basalt, lavafall, crystals, clump, chain, link, cage, bats } from './scenery.js';
import { vista } from './fjord.js';
import { abyss } from './kluft.js';
import { rnd } from './clock.js';

export const FLOOR = -1.2, WARM = 0xff8a35, GREEN = 0x3dff86;
const { sin, cos, PI, abs, hypot, max, min, atan2, floor } = Math;

// Baukasten für Dungeon-Teile
function kit(G, tint, cut) {
  const atlas = {}, mat = (m) => atlas[m.name] || (atlas[m.name] = (cut ? (q) => emit(q, cut) : (q) => q)(stoneify(new T.MeshStandardMaterial({ map: m.map, color: tint, roughness: 0.92 }), { scale: 0.8, dark: 0.42, sat: 0.72, bump: 0.035, wet: 0.3 })));
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  // Statische Teile sammeln und je Material zu einem Mesh verschmelzen
  const batch = () => { const by = new Map(); return {
    add(n, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
      const src = props[n]; src.updateWorldMatrix(false, true); const inv = src.matrixWorld.clone().invert();
      M.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s));
      src.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(M, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))); const m = mat(o.material); if (!by.has(m)) by.set(m, []); by.get(m).push(g); });
    },
    done(shadow = true) { const g = new T.Group(); for (const [m, l] of by) { const o = new T.Mesh(mergeGeometries(l), m); o.receiveShadow = true; o.castShadow = shadow; g.add(o); } G.add(g); return g; } }; };
  return { batch };
}
const rock = (c, o = {}) => stoneify(new T.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true, vertexColors: !!o.vc }), { scale: 0.5, dark: 0.45, sat: 1, bump: 0.05, wet: 0.25, ...o });

// Höhlenhülle: Nur die Innenseite wird gezeichnet, von außen und oben schaut die Kamera hindurch
function shell(G, mat, { R = 25, top = 17, amp = 2.6, open }) {
  const A = 72, V = 18, p = [], ix = [], at = (i, j) => {
    const a = i / A * TAU, v = j / V, up = v < 0.55 ? 0 : (v - 0.55) / 0.45, y0 = v < 0.55 ? FLOOR - 1.6 + v / 0.55 * 11 : FLOOR + 9.4 + sin(up * PI / 2) * (top - 9), r0 = R * cos(up * PI / 2 * 0.985);
    const n = fbm(sin(a) * 2.6, v * 4.2, cos(a) * 2.6) * amp + abs(noise(sin(a) * 6 + 40, v * 2.2, cos(a) * 6)) * amp * 0.9, r = max(r0 * 0.6, r0 - n * (1 - up)); return [sin(a) * r, y0 - up * (1 - up) * abs(n) * 1.6, -cos(a) * r];
  };
  for (let j = 0; j <= V; j++) for (let i = 0; i < A; i++) p.push(...at(i + (j % 2) * 0.5 + (hash(i, j, 1) - 0.5) * 0.75, j && j < V - 2 ? j + (hash(i, j, 2) - 0.5) * 0.8 : j));
  for (let j = 0; j < V; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A, c = a + A, d = b + A; if (open && open(p[a * 3], p[a * 3 + 1], p[a * 3 + 2])) continue; j % 2 ? ix.push(a, b, d, a, d, c) : ix.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); mat.side = T.FrontSide; const m = new T.Mesh(g, mat); m.receiveShadow = false; G.add(m); return m;
}
// Boden mit Höhenfunktion h(x,z) und Farbe c(h,x,z)
function ground(G, mat, h, col, R = 28, n = 96) {
  const g = new T.PlaneGeometry(R * 2, R * 2, n, n).rotateX(-PI / 2), p = g.attributes.position, C = new Float32Array(p.count * 3), k = new T.Color();
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const r = hypot(x, z); if (r > 12.5) { x += (hash(i, 1, 2) - 0.5) * 0.3; z += (hash(i, 3, 4) - 0.5) * 0.3; } const y = h(x, z, r); p.setXYZ(i, x, FLOOR + y, z); col(k, y, x, z); k.toArray(C, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(C, 3)); const m = new T.Mesh(g, mat); m.receiveShadow = true; G.add(m); return m;
}
const candles = (H, b, n, south, north) => { const y = FLOOR; for (let i = 0; i < n; i++) { const a = rnd(TAU), r = rnd(12.2, 13.4), x = sin(a) * r, z = cos(a) * r, big = Math.random() < 0.5; b.add(big ? 'd_candle_triple' : 'd_candle_melted', x, y, z, rnd(6), 0.75); H.flames.push([x, y + (big ? 0.72 : 0.6), z, 0.2, z < 0 ? north : south]); } };

// ---------- Gruft ----------
function vault(G, H, low) {
  // Die Nordwand bekommt hinter dem Torbogen eine Öffnung in derselben Bogenform, dahinter liegt ein gemauerter Gang
  const GW = 2.85, GY = 4, GH = 2.7, { batch } = kit(G, 0xb9b7c4, `if(vGv.z<-25.95&&abs(vGv.x)<${GW}*sqrt(max(0.,1.-pow(max(0.,vGv.y-${(FLOOR + GY).toFixed(2)})/${GH},2.)))) discard;`);
  // Boden
  const f = batch(); for (let x = -20; x <= 20; x += 4) for (let z = -24; z <= 24; z += 4) { if (Math.abs(x) < 9 && Math.abs(z) < 9) continue; f.add(Math.random() < 0.14 ? 'd_floor_tile_large_rocks' : Math.random() < 0.06 ? 'd_floor_tile_big_grate' : 'd_floor_tile_large', x, FLOOR - 0.05, z, Math.floor(rnd(4)) * Math.PI / 2); } f.done(false);
  // Wände je Himmelsrichtung, damit sie ausgeblendet werden können, wenn die Kamera dahinter steht
  const W = (n) => n[Math.floor(rnd(n.length))], L1 = ['d_wall', 'd_wall', 'd_wall', 'd_wall_cracked', 'd_wall_arched'], L2 = ['d_wall', 'd_wall_archedwindow_gated', 'd_wall'];
  const wall = (key, n, pos, ry) => { const b = batch(); for (let i = 0; i < n; i++) { const [x, z] = pos(i); for (let k = 0; k < 3; k++) { if (key === 'N' && Math.abs(x) < 6 && k < 2) { b.add('d_wall', x, FLOOR + k * 4, z, ry); continue; } b.add(k ? W(L2) : (i % 3 === 1 ? 'd_wall_pillar' : W(L1)), x, FLOOR + k * 4, z, ry); } } return b; };
  const S = wall('S', 11, (i) => [-20 + i * 4, 26.5], Math.PI), Nn = wall('N', 11, (i) => [-20 + i * 4, -26.5], 0), Ea = wall('E', 13, (i) => [22.5, -24 + i * 4], -Math.PI / 2), We = wall('W', 13, (i) => [-22.5, -24 + i * 4], Math.PI / 2);
  for (const x of [-12, -4, 4, 12]) S.add(Math.abs(x) < 5 ? 'd_banner_triple_blue' : 'd_banner_patternA_blue', x, 1, 26.2, Math.PI, 1.3);
  for (const x of [-14, -7, 7, 14]) Nn.add(Math.abs(x) < 9 ? 'd_banner_triple_green' : 'd_banner_patternC_green', x, 1, -26.2, 0, 1.3);
  const torch = (b, x, y, z, ry, col) => { b.add('d_torch_mounted', x, y, z, ry, 1.5); const o = new T.Vector3(0, 0.95, 0.62).applyAxisAngle(new T.Vector3(0, 1, 0), ry); H.flames.push([x + o.x, y + o.y, z + o.z, 0.85, col]); };
  for (const z of [-22, -10, 2, 14, 22]) { torch(Ea, 22, 2, z, -Math.PI / 2, z < -4 ? GREEN : WARM); torch(We, -22, 2, z, Math.PI / 2, z < -4 ? GREEN : WARM); }
  for (const x of [-8, 8]) { torch(S, x, 2, 26, Math.PI, WARM); }
  H.sides = { S: S.done(false), N: Nn.done(false), E: Ea.done(false), W: We.done(false) };
  // Gruftportal hinter den Untoten
  { const O = [[-GW, 0]]; for (let i = 0; i <= 24; i++) { const a = PI - i / 24 * PI; O.push([cos(a) * GW, GY + sin(a) * GH]); } O.push([GW, 0]); const P = [], U = [26, 27.3, 28.6, 30]; for (let i = 0; i < O.length - 1; i++) for (let k = 0; k < 3; k++) { const [a, b] = [O[i], O[i + 1]], p = (q, z) => [q[0], FLOOR + q[1], -z]; P.push(...p(a, U[k]), ...p(b, U[k]), ...p(b, U[k + 1]), ...p(a, U[k]), ...p(b, U[k + 1]), ...p(a, U[k + 1])); }
    P.push(-GW, FLOOR, -26, GW, FLOOR, -30, -GW, FLOOR, -30, -GW, FLOOR, -26, GW, FLOOR, -26, GW, FLOOR, -30); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); H.sides.N.add(new T.Mesh(g, stoneify(new T.MeshStandardMaterial({ color: 0x55565f, roughness: 0.9, side: T.DoubleSide }), { scale: 0.8, dark: 0.4, sat: 1, bump: 0.06, wet: 0.3 }))); }
  const g = batch(); g.add('h_arch_gate', 0, FLOOR, -25.6, 0, 1.75); g.add('h_crypt', -13, FLOOR, -21, 0.35, 0.8); g.done(false);
  const por = new T.Mesh(new T.PlaneGeometry(6.4, 7), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, tNoise: { value: noiseTex } },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float time; ${NOISE} void main(){ vec2 q=(u-vec2(.5,.42))*vec2(1.,1.1); float r=length(q)*2., a=atan(q.y,q.x); float n=gvF(vec3(cos(a+r*3.-time*.5)*r*3.,sin(a+r*3.-time*.5)*r*3.,time*.25)); float e=smoothstep(1.25,.3,r); gl_FragColor=vec4(vec3(.12,1.,.45)*pow(n,2.2)*3.4*e,1.); }` }));
  por.position.set(0, FLOOR + 3.4, -28.4); G.add(por); const time = por.material.uniforms.time;

  // Säulen einzeln, damit sie der Kamera ausweichen können
  for (const x of [-14.6, 14.6]) for (const z of [-17, -8.5, 0, 8.5, 17]) { const b = batch(); b.add('d_pillar_decorated', x, FLOOR, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, 1.15); b.add('d_pillar', x, FLOOR + 4.6, z, 0, 1.15); const o = b.done(); o.userData.c = new T.Vector3(x, 1, z); H.occ.push(o); }
  // Ausstattung
  const d = batch(), y = FLOOR;
  for (const [n, x, z, r, s = 1] of [['d_chest_gold', -10.5, 21, 2.7, 1.2], ['d_coin_stack_large', -8.6, 22, 0], ['d_coin_stack_small', -9.2, 19.6, 1], ['d_barrel_large', 17.8, 21.5, 0], ['d_barrel_small_stack', 19.8, 19.6, 0.4], ['d_crates_stacked', 18.8, 14.5, 0.2], ['d_keg_decorated', 19.5, 10.8, -1.4], ['d_table_medium_broken', -18.6, 13, 0.7],
    ['h_coffin', 9, -20.5, 0.4], ['h_coffin_decorated', 13.4, -21.6, -0.3], ['h_gravestone', -6.8, -19.6, 0.2, 1.2], ['h_gravemarker_B', -9.4, -17, -0.2, 1.2], ['h_grave_A_destroyed', 7, -16.6, 0.5], ['h_tree_dead_medium', 18.6, -20, 1, 0.9], ['h_tree_dead_small', -18.8, -14.5, 2], ['h_ribcage', -11, -12.8, 0.8], ['h_skull', 11.6, -14.8, 2.5], ['h_shrine_candles', -5, -23.6, 0, 1.3], ['h_shrine_candles', 5, -23.6, 0, 1.3], ['h_post_skull', -18.4, -5, 1.6],
    ['d_rubble_half', 17.6, 2.5, 1.9, 0.8], ['d_rubble_large', -18.6, 2.8, 1.5, 0.75], ['h_bone_A', 8, -13.4, 1], ['h_bone_B', -7.4, -13.2, 2.4], ['h_bone_C', 12.4, -10.8, 0.4]]) d.add(n, x, y + (n === 'h_ribcage' ? 0.4 : 0), z, r, s);
  d.add('d_sword_shield_gold', 0, 5.2, 25.9, Math.PI, 2);
  // Kerzen rund ums Podest
  const cand = (x, z, yy, big) => { const n = big ? 'd_candle_triple' : 'd_candle_melted'; d.add(n, x, yy, z, rnd(6), 0.75); H.flames.push([x, yy + (big ? 0.72 : 0.6), z, 0.2, z < 0 ? GREEN : WARM]); };
  for (let i = 0; i < (low ? 14 : 30); i++) { const a = rnd(Math.PI * 2), r = rnd(12.2, 13.4), x = Math.sin(a) * r, z = Math.cos(a) * r; cand(x, z, y, Math.random() < 0.5); }
  for (const [x, z] of [[-9.9, 4], [9.9, 5.5], [-9.9, -5], [9.9, -3.4]]) cand(x, z, -0.66, true);
  d.done();
  return { step: (dt, t) => { time.value = t; } };
}

// ---------- Drachenhort ----------
function hoard(G, H, low) {
  const { batch } = kit(G, 0xc9a68c), T0 = { value: 0 };
  // Lavastrom rund um den Kampfplatz, dazu zwei Seen
  const chan = (x, z) => { const a = atan2(x, z), r = hypot(x, z); return min(abs(r - (17.6 + 1.1 * sin(a * 3 + 1) + 0.7 * sin(a * 7))) / 1.15, hypot((x - 20) / 1.2, z - 4) / 2.9, hypot((x + 20) / 1.2, z - 4) / 2.9); };
  const h = (x, z, r) => { const o = sm(12.6, 14.5, r); return o * (noise(x * 0.35, 0, z * 0.35) * 0.32 + noise(x * 1.1, 3, z * 1.1) * 0.14 + 0.1 - 1.35 * sm(1.5, 0.75, chan(x, z))) + sm(22.5, 26, r) * 1.6 * (z < -13 && abs(x) < 17 ? 0 : 1); };
  const hot = 'totalEmissiveRadiance += vec3(1.,.24,.04)*(smoothstep(-1.15,-1.75,vGv.y)*1.5';
  ground(G, emit(rock(0x6b5850, { vc: true, cracks: 1.2, scale: 0.7 }), hot + ');'), h, (k, y) => k.setHSL(0.05, 0.16, 0.42 + clamp(y) * 0.2));
  shell(G, emit(rock(0x5d463f, { scale: 0.45, bump: 0.09, cracks: 0 }), hot + '+smoothstep(6.,-1.5,vGv.y)*.12*(.6+gvF(vGv*.8))); if(vGv.z*gTurn<0.&&vGv.y>-1.){ float eg=min(16.5+(gvF(vec3(1.,vGv.y*.35,2.))-.5)*5.+(gvF(vec3(3.,vGv.y*1.6,2.))-.5)*1.2-max(0.,vGv.y-7.)*.6-abs(vGv.x),14.-vGv.x*vGv.x*.024+(gvF(vec3(vGv.x*.4,5.,5.))-.5)*5.+(gvF(vec3(vGv.x*1.7,5.,8.))-.5)*1.1-vGv.y); if(eg>0.) discard; totalEmissiveRadiance+=vec3(.42,.12,.025)*(smoothstep(-.6,0.,eg)*.7+smoothstep(-2.4,0.,eg)*.2)*(.4+gvF(vGv*1.7)); }', { gTurn: H.turnU }), { amp: 3 });
  abyss(G, H, T0, low);
  const lava = new T.Mesh(new T.PlaneGeometry(54, 54).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { time: T0, tNoise: { value: noiseTex } }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform float time; ${NOISE} void main(){ vec2 p=w.xz; vec2 f=vec2(gvF(vec3(p*.35,time*.05)),gvF(vec3(p*.35+9.,time*.05))); float n=gvF(vec3(p*.75+f*3.+time*vec2(.06,.04),time*.08)); float v=abs(gvF(vec3(p*1.3+f*2.,time*.06+4.))-.5);
      float c=smoothstep(.47,.62,n); vec3 hot=mix(vec3(1.6,.23,.018),vec3(2.7,.95,.12),smoothstep(.5,.3,n)); vec3 col=mix(hot,vec3(.07,.018,.012),c)+vec3(2.2,.5,.05)*c*smoothstep(.035,.0,v); gl_FragColor=vec4(col,1.); }` })); lava.position.y = FLOOR - 0.62; G.add(lava);

  // Gold: Haufen aus einer Grundform, darauf lose Münzen
  const gold = new T.MeshStandardMaterial({ color: 0xffb437, metalness: 0.92, roughness: 0.3, emissive: 0x5a2600, emissiveIntensity: 0.5 }), heap = emit(stoneify(new T.MeshStandardMaterial({ color: 0xe89a2a, metalness: 0.85, roughness: 0.42, flatShading: true, emissive: 0x401a00, emissiveIntensity: 0.6 }), { scale: 2.4, dark: 0.5, sat: 1, bump: 0.12, cracks: 0, wet: 0.3 }), 'totalEmissiveRadiance += vec3(1.,.55,.12)*pow(gvN(vGv*7.),9.)*.8;');
  const piles = [[1, -21.5, 10.5, 5.6, 2.5], [-11.5, -19, 5, 4, 1.7], [13, -18.5, 4.6, 3.8, 1.5], [18.4, 13.6, 3.4, 3.2, 1.5], [-18.2, 14.2, 3.6, 3.2, 1.6], [-12, 21.4, 3.2, 2.4, 1.1], [10, 21.8, 3.4, 2.4, 1.2]], py = (x, z) => { let y = 0; for (const [a, b, rx, rz, q] of piles) { const d = hypot((x - a) / rx, (z - b) / rz); if (d < 1) y = max(y, q * (cos(d * PI) * 0.5 + 0.5) + 0.12 * noise(x * 1.4, 7, z * 1.4) * (1 - d)); } return y; };
  for (const [a, b, rx, rz] of piles) { const g = new T.CircleGeometry(1, 36, 0, TAU), rings = 9, seg = 30, P = [0, 0, 0], I = []; g.dispose(); for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) { const q = i / seg * TAU; P.push(sin(q) * j / rings, 0, cos(q) * j / rings); } for (let i = 0; i < seg; i++) { I.push(0, 1 + i, 1 + (i + 1) % seg); for (let j = 0; j < rings - 1; j++) { const s = 1 + j * seg, e = (i + 1) % seg; I.push(s + i, s + seg + i, s + seg + e, s + i, s + seg + e, s + e); } }
    for (let i = 0; i < P.length; i += 3) { const x = a + P[i] * rx, z = b + P[i + 2] * rz, d = hypot(P[i], P[i + 2]); P[i] = x; P[i + 2] = z; P[i + 1] = FLOOR + (d > 0.98 ? -0.5 : py(x, z)); } const m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(P, 3)); m.setIndex(I); m.computeVertexNormals(); const o = new T.Mesh(m, heap); o.receiveShadow = true; G.add(o); }
  const coins = [], N = low ? 700 : 2200; for (let i = 0; i < N; i++) { const [a, b, rx, rz] = piles[i % 3 ? floor(rnd(3)) : floor(rnd(piles.length))], q = rnd(TAU), d = Math.sqrt(Math.random()) * 1.12, x = a + sin(q) * d * rx, z = b + cos(q) * d * rz, s = rnd(0.13, 0.2); if (hypot(x, z) < 13 || chan(x, z) < 1.2 && d > 0.9) continue; coins.push([x, FLOOR + py(x, z) + 0.05 + max(0, h(x, z, hypot(x, z))) * (d > 0.9), z, rnd(-0.7, 0.7), rnd(6), rnd(-0.7, 0.7), s, s, s]); }
  for (let i = 0; i < 90; i++) { const a = rnd(TAU), r = rnd(11.6, 13.2), s = rnd(0.12, 0.17); coins.push([sin(a) * r, FLOOR + 0.04, cos(a) * r, rnd(-0.12, 0.12), rnd(6), 0, s, s, s]); }
  many(G, new T.CylinderGeometry(1, 1, 0.26, 12), gold, coins, (k) => k.setHSL(rnd(0.09, 0.125), 1, rnd(0.55, 0.75))).receiveShadow = true;
  const gem = new T.MeshStandardMaterial({ roughness: 0.08, metalness: 0.1, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.12 }), gems = []; for (let i = 0; i < 46; i++) { const [a, b, rx, rz] = piles[i % piles.length], q = rnd(TAU), d = rnd(0.2, 0.95), x = a + sin(q) * d * rx, z = b + cos(q) * d * rz, s = rnd(0.16, 0.34); if (hypot(x, z) > 13) gems.push([x, FLOOR + py(x, z) + s * 0.5, z, rnd(3), rnd(6), 0, s, s * 1.3, s]); }
  many(G, new T.OctahedronGeometry(1), gem, gems, (k, i) => k.setHSL([0.99, 0.6, 0.38, 0.8][i % 4], 0.9, 0.5));

  // Reste früherer Abenteurer
  const d = batch(), put = (n, x, z, r, s = 1, dy = 0, rx = 0, rz = 0) => d.add(n, x, FLOOR + py(x, z) + dy, z, r, s, rx, rz);
  for (const q of [['d_chest_gold', -9.4, 20, 2.6, 1.3], ['d_chest_gold', 16.8, 12.4, -2.2, 1.3, -0.1], ['d_chest_gold', -14.6, -16.4, 0.7, 1.4], ['d_chest_gold', 11.4, -15.8, -0.4, 1.3], ['d_coin_stack_large', -7.4, 21, 0, 1.2], ['d_coin_stack_large', 13.4, 14.6, 1, 1.1], ['d_coin_stack_small', 8, 20.2, 1, 1.2], ['d_sword_shield_gold', -17.4, 12.6, 1.2, 1.2, 0.3], ['h_ribcage', 14.2, 17.6, 2.4, 1.2, 0.4], ['h_skull', 12.8, 18.4, -2.6, 1.3], ['h_skull', -13.6, 13.4, 2.2, 1.2], ['h_bone_A', -14.4, 14.6, 1, 1.3], ['h_bone_B', 13.2, 16, 2.4, 1.3], ['h_skull', 5.6, -14.8, 0.3, 1.2], ['h_bone_C', 7, -14.2, 0.6, 1.2],
    ['w_sword_2handed_color', -10.6, -16.6, 0.4, 1.4, 1.6, 0.3, PI - 0.25], ['w_sword_1handed', 9.8, -16.6, 1, 1.5, 1.3, 0, PI + 0.3], ['w_sword_1handed', -17, 15.4, 2, 1.5, 1, 0.2, PI], ['w_shield_square_color', 17.2, 14.8, -0.6, 1.4, 0.8, -0.7], ['w_axe_2handed', 10.6, 20.6, 0, 1.4, 1.2, 0, PI + 0.4], ['d_barrel_large', -20.6, 8.8, 0, 1], ['d_rubble_large', 19.6, -9.4, 1.6, 0.8], ['d_rubble_half', -20, -9, -1, 0.8]]) put(...q);
  // Zerborstene Säulen: Hier stand einmal eine Zwergenhalle
  for (const [x, z, k] of [[-14.6, 8.6, 1], [14.6, 8.6, 0], [-14.6, -9.4, 0], [14.6, -9.4, 1]]) { const b = batch(); b.add('d_pillar_decorated', x, FLOOR, z, x < 0 ? PI / 2 : -PI / 2, 1.15); if (k) b.add('d_pillar', x, FLOOR + 4.6, z, 0.1, 1.15, 0.03, 0.04); const o = b.done(); o.userData.c = new T.Vector3(x, 1, z); H.occ.push(o); }
  candles(H, d, low ? 8 : 16, 0xffa040, 0xff5a1c); d.done();

  // Tropfsteine: unten Stalagmiten, oben hängende nur bei tiefer Kamera
  const st = rock(0x5a4640), up = [], dn = []; for (let i = 0; i < 46; i++) { const a = rnd(TAU), r = rnd(19.4, 24), x = sin(a) * r, z = cos(a) * r; if (chan(x, z) < 1.6 || (z < -12 && abs(x) < 17) || py(x, z) > 0) continue; const s = rnd(0.4, 1.1); up.push([x, FLOOR - 0.2, z, rnd(-0.08, 0.08), rnd(6), rnd(-0.08, 0.08), s, s * rnd(2.6, 5), s]); }
  for (let i = 0; i < 70; i++) { const a = rnd(TAU), r = rnd(12, 22), s = rnd(0.35, 1.2); if (cos(a) < -0.3) continue; dn.push([sin(a) * r, 14.2 - r * 0.14, cos(a) * r, PI, rnd(6), 0, s, s * rnd(2.5, 5.5), s]); }
  many(G, cone(7), emit(st, hot + '+smoothstep(2.5,-1.5,vGv.y)*.16);'), up); H.ceil = many(G, cone(7), rock(0x4d3b37), dn);
  // Basaltsäulen steigen zur Wand hin an, dazwischen stürzt Lava in die Seen
  const falls = [[22.4, 4, -PI / 2, 4.2, 11.5], [-22.4, 4, PI / 2, 4.2, 11.5]];
  H.back = basalt(G, emit(rock(0xa08a80, { scale: 0.7, bump: 0.05, cracks: 0 }), hot + '+smoothstep(6.5,-1.5,vGv.y)*.2*(.5+gvF(vGv*.8)));'), 19.3, 25.6, 1.25, (x, z, r, q) => {
    if (chan(x, z) < 1.5 && r < 22 || py(x, z) > 0 || (z < -13 && abs(x) < 12 && r < 23)) return 0; for (const f of falls) if (hypot(x - f[0], z - f[1]) < f[3] * 0.62) return 0; for (const c of [[19.8, -6.5], [-19.8, -6.5]]) if (hypot(x - c[0], z - c[1]) < 3.6) return 0;
    if (z < -14 && abs(x) < 15.5) return 0; return max(0.3, sm(19, 25, r) * (7 + 5 * noise(x * 0.16, 2, z * 0.16)) + q * 1.5 + noise(x * 0.4, 9, z * 0.4) * 1.2 - 0.4); }, (k, i) => k.setHSL(0.04, 0.12, 0.42 + hash(i, 1, 1) * 0.3));
  for (const [x, z, ry, w, top] of falls) lavafall(G, T0, x, z, ry, w, top, FLOOR - 0.7);
  // Zwei Zwergenkönige aus Stein bewachen die Halle
  { const { body, eyes } = colossus('dwarf'); placeColossus(G, H, body, eyes, [[19.8, FLOOR - 0.2, -6.5, -PI / 2 + 0.25, 1.02], [-19.8, FLOOR - 0.2, -6.5, PI / 2 - 0.25, 1.02]], emit(rock(0x9a8272, { scale: 0.6, bump: 0.05 }), hot + '+smoothstep(6.,-1.5,vGv.y)*.13);'), new T.Color(3.2, 1.1, 0.2)); }
  // Gerippe eines älteren Drachen am Südrand
  { const b = [], bone = 0xcdbfa4; for (let i = 0; i < 7; i++) { const x = -7.5 + i * 2.3, q = 1 - abs(i - 2.6) * 0.13; for (const k of [-1, 1]) b.push(horn([[x, FLOOR - 0.3, 20 + k * 2.6 * q], [x + 0.3, FLOOR + 2.4 * q, 20 + k * 3.3 * q], [x + 0.6, FLOOR + 4.6 * q, 20 + k * 2 * q], [x + 0.7, FLOOR + 5.1 * q, 20 + k * 0.3]], 0.46 * q, new T.Color(bone))); }
    for (const g of b) G.add(new T.Mesh(g.isMesh ? g.geometry : g, rock(bone, { scale: 1.2, cracks: 0.6, bump: 0.03 }))); }
  // Rubine und Amethyste wachsen aus dem Fels
  { const cs = []; for (const [x, z, n, s] of [[-17.2, -11.6, 7, 0.85], [17, -12, 7, 0.9], [22, 11, 7, 1], [-22, 10.6, 7, 1], [-15.6, 18.6, 6, 0.8], [15.8, 19, 6, 0.8], [-14.8, 1.4, 5, 0.42], [14.9, -1.6, 5, 0.42]]) clump(cs, x, FLOOR, z, n, s); crystals(G, T0, cs, (k, i) => k.setHSL(hash(floor(i / 7), 3, 1) < 0.5 ? 0.79 : 0.93, 0.8, 0.5 + hash(i, 1, 2) * 0.15), 0.9); }
  // Ketten und Käfige hängen von der Decke, Fledermäuse kreisen
  { const L = [], iron = new T.MeshStandardMaterial({ color: 0x6a5a50, metalness: 0.8, roughness: 0.45 }), cg = cage(); const hang = new T.Group(); for (const [x, z, y] of [[-15.6, -4.6, 5.2], [15.4, 3.2, 6.2], [-14.6, 12.4, 6.6], [13.6, -11.6, 7]]) { chain(L, x, 15, y + 2.7, z); const c = new T.Mesh(cg, iron); c.position.set(x, y, z); c.rotation.y = x; hang.add(c); } for (const [x, z, y] of [[-11, -13.4, 7.5], [12.4, 12.6, 6], [-17.4, 6.6, 5], [17.6, 9.4, 4.4]]) chain(L, x, 15, y, z); many(hang, link(), iron, L); const dm = H.ceil; H.ceil = new T.Group(); G.remove(dm); H.ceil.add(dm, hang); G.add(H.ceil); }
  bats(H.ceil, T0, low ? 12 : 26, 0x0a0405, 8.5);
  const D = buildDragon(G, H, low); H.dragon = D;
  return { step: (dt, t) => { T0.value = t; D.step(dt, t, H); }, noisy: true };
}

// ---------- Eishöhle ----------
function ice(G, H, low) {
  const { batch } = kit(G, 0xa9bfd6), T0 = { value: 0 };
  const glow = (c, k) => `{ float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2); totalEmissiveRadiance += vec3(${c})*(f*${k}+${(k * 0.45).toFixed(3)}*smoothstep(.42,.75,gvF(vGv*.4+3.))); }`;
  const wallM = emit(stoneify(new T.MeshStandardMaterial({ color: 0x4f86b4, roughness: 0.62, flatShading: true }), { scale: 0.35, dark: 0.55, sat: 1, bump: 0.05, cracks: 0, wet: 0.25 }), glow('.07,.22,.55', 0.2) + ' if(vGv.z*gTurn<0.&&vGv.y>-.7){ float eg=min(14.2+(gvF(vec3(1.,vGv.y*.35,2.))-.5)*5.+(gvF(vec3(3.,vGv.y*1.6,2.))-.5)*1.2-max(0.,vGv.y-6.)*.55-abs(vGv.x),15.2-vGv.x*vGv.x*.036+(gvF(vec3(vGv.x*.4,5.,5.))-.5)*4.+(gvF(vec3(vGv.x*1.7,5.,8.))-.5)*1.1-vGv.y); if(eg>0.) discard; totalEmissiveRadiance+=vec3(.16,.36,.50)*(smoothstep(-.5,0.,eg)*.75+smoothstep(-2.2,0.,eg)*.22)*(.5+gvF(vGv*1.7)); }', { gTurn: H.turnU });
  // Nach Norden ist die Höhle offen: Dort stehen Polarlicht und Berge
  shell(G, wallM, { amp: 3.2 });
  const north = (x, z) => sm(-13, -18, z) * sm(18, 13.5, abs(x));
  const lake = (x, z) => min(hypot((x - 17.5) / 1.35, (z - 6) / 1.9) / 3, hypot((x + 17.5) / 1.3, (z + 4) / 2.2) / 3.1, hypot(x / 2.6, (z - 19.5)) / 3), h = (x, z, r) => { const o = sm(12.6, 15, r), s = noise(x * 0.18, 1, z * 0.18) * 0.7 + noise(x * 0.6, 4, z * 0.6) * 0.18; return o * (max(0, 0.32 + s * 0.8) * sm(0.85, 1.35, lake(x, z)) - 0.22 * sm(1.1, 0.8, lake(x, z))) + sm(22, 26, r) * 1.3 * (1 - north(x, z)) - north(x, z) * sm(21.5, 24.5, r + noise(x * 0.35, 8, z * 0.35) * 1.6) * 10; };
  const snowM = emit(stoneify(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, vertexColors: true }), { scale: 0.8, dark: 0.8, sat: 1, bump: 0.03, cracks: 0, wet: 0.1 }), 'totalEmissiveRadiance += vec3(.5,.75,1.)*pow(gvN(vGv*13.),14.)*1.4;');
  ground(G, snowM, h, (k, y, x, z) => k.set(0x5f8fb8).lerp(new T.Color(0xcfe0f0), sm(-0.02, 0.22, y)), 30);
  // Zugefrorene Seen: glattes dunkles Eis mit Rissen
  const lk = new T.Mesh(new T.PlaneGeometry(52, 46).rotateX(-PI / 2).translate(0, 0, 3), emit(stoneify(new T.MeshStandardMaterial({ color: 0x1f5c86, roughness: 0.14, metalness: 0.1 }), { scale: 0.55, dark: 0.55, sat: 1, bump: 0.008, cracks: 0, wet: 0.05 }), 'float ck=smoothstep(.02,.0,abs(gvF(vGv*.9+9.)-.5))+.6*smoothstep(.02,.0,abs(gvF(vGv*1.9+2.)-.48)); totalEmissiveRadiance += vec3(.30,.62,.85)*ck*.32;')); lk.position.y = FLOOR - 0.12; lk.receiveShadow = true; G.add(lk);

  // Vor der Höhle: Fjord unter Polarlicht mit Bergen, Festung, Dorf und Langschiff
  vista(G, H, T0, props, low);
  // Zwei Frostkönige rahmen den Ausblick
  { const { body, eyes } = colossus('frost'); placeColossus(G, H, body, eyes, [[17, FLOOR, -14.2, -0.72, 1.05], [-17, FLOOR, -14.2, 0.72, 1.05]], emit(stoneify(new T.MeshStandardMaterial({ color: 0x9cc8e6, roughness: 0.35, flatShading: true }), { scale: 0.6, dark: 0.6, sat: 1, bump: 0.03, cracks: 0.7, wet: 0.2 }), glow('.12,.42,.8', 0.4)), new T.Color(0.6, 2.4, 3.4)); }

  // Sechseckige Eissäulen steigen an den Seitenwänden auf
  H.back = basalt(G, emit(stoneify(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, flatShading: true }), { scale: 0.6, dark: 0.7, sat: 1, bump: 0.02, cracks: 0.6, wet: 0.1 }), glow('.10,.40,.85', 0.42)), 19, 25.6, 1.35, (x, z, r, q) => { if (north(x, z) > 0.02 || lake(x, z) < 1.25) return 0; for (const c of [[17, -14.2], [-17, -14.2], [-20.4, -8.6], [21, 9.4], [15.2, 18.6], [-14.6, 17.4]]) if (hypot(x - c[0], z - c[1]) < 3.4) return 0; return max(0, sm(19, 24.5, r) * (7.5 + 6 * noise(x * 0.17, 5, z * 0.17)) + (q - 0.4) * 2.2); }, (k, i) => k.setHSL(0.54 + hash(i, 2, 1) * 0.06, 0.5, 0.5 + hash(i, 1, 1) * 0.25));

  // Kristalle, von innen leuchtend
  const cr = new T.CylinderGeometry(0.72, 1, 0.8, 6, 1).translate(0, 0.4, 0), tip = new T.ConeGeometry(0.72, 0.34, 6, 1).translate(0, 0.97, 0), cg = mergeGeometries([cr, tip]);
  const cm = emit(stoneify(new T.MeshStandardMaterial({ color: 0x9fdcff, roughness: 0.1, flatShading: true }), { scale: 0.8, dark: 0.7, sat: 1, bump: 0.012, cracks: 0.5, wet: 0 }), `{ float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.8); totalEmissiveRadiance += diffuseColor.rgb*(f*.55+.10+.35*smoothstep(3.5,-1.4,vGv.y)*(.75+.25*sin(gvT*1.1+vGv.x*.7))); }`, { gvT: T0 });
  const cs = [], hue = []; const clump = (x, z, n, s, h) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), d = i ? rnd(0.5, 1.5) * s : 0, l = (i ? rnd(1.1, 2.6) : 4) * s; cs.push([x + sin(a) * d, FLOOR - 0.35 * min(1, s), z + cos(a) * d, cos(a) * (i ? rnd(0.2, 0.65) : 0.08), 0, -sin(a) * (i ? rnd(0.2, 0.65) : 0.08), (i ? rnd(0.2, 0.42) : 0.52) * s, l, (i ? rnd(0.2, 0.42) : 0.52) * s]); hue.push(h); } };
  for (const [x, z, n, s, h] of [[-17, 13.5, 8, 1.15, 0.55], [18.6, 15.2, 9, 1.3, 0.56], [-20, 3.5, 7, 1.2, 0.58], [20.4, -4, 8, 1.35, 0.52], [-20.6, -11.4, 7, 1.1, 0.49], [20.8, -10.4, 7, 1.1, 0.75], [-9, 21.5, 7, 1, 0.56], [10.4, 21.5, 7, 1.1, 0.58], [-12.5, -19.8, 6, 0.9, 0.77], [12, -20.4, 6, 0.9, 0.48]]) clump(x, z, n, s, h);
  for (let i = 0; i < (low ? 14 : 26); i++) { const a = rnd(TAU), r = rnd(12, 13.3); clump(sin(a) * r, cos(a) * r, 3, rnd(0.13, 0.24), rnd(0.48, 0.6)); }
  const cry = many(G, cg, cm, cs, (k, i) => k.setHSL(hue[i], 0.75, rnd(0.55, 0.72))); cry.receiveShadow = true;
  // Eiszapfen an der Decke und am Höhlenmund
  const zc = []; for (let i = 0; i < 90; i++) { const a = rnd(TAU), r = rnd(11, 22), s = rnd(0.16, 0.5); if (cos(a) < -0.75) continue; zc.push([sin(a) * r, 14.4 - r * 0.13, cos(a) * r, PI, rnd(6), 0, s, s * rnd(5, 11), s]); }
  H.ceil = new T.Group(); G.add(H.ceil); many(H.ceil, cone(6), cm, zc);
  const zm = []; for (let i = 0; i < 34; i++) { const x = rnd(-14.5, 14.5), s = rnd(0.16, 0.42); zm.push([x, 15.4 - x * x * 0.038, -Math.sqrt(max(4, 21.4 * 21.4 - x * x)), PI, rnd(6), 0, s, s * rnd(4, 9), s]); } many(H.ceil, cone(6), cm, zm);

  // Eingefrorene Krieger: Figuren in halb durchsichtigen Eisblöcken
  const bm = emit(stoneify(new T.MeshStandardMaterial({ color: 0x7cc4ee, roughness: 0.08, transparent: true, opacity: 0.42, flatShading: true, depthWrite: false }), { scale: 0.9, dark: 0.75, sat: 1, bump: 0.02, cracks: 0.8, wet: 0 }), glow('.25,.6,.85', 0.55));
  for (const [c, t, x, z, r] of [['w', 'p', -14.6, 17.4, 2.5], ['b', 'p', 15.2, 18.6, -2.4], ['w', 'b', 21, 9.4, -1.9], ['w', 'n', -20.4, -8.6, 1.3]]) {
    const F = new Fig(c, t); for (let i = 0; i < 12; i++) F.step(0.1); const gy = FLOOR + max(0, h(x, z, hypot(x, z))); F.root.position.set(x, gy + 0.05, z); F.root.rotation.y = r; F.u.uRim.value.set(0x2a6a9a); (F.glows || []).forEach((g) => { g.visible = false; }); F.root.traverse((o) => { o.userData.shared = true; }); G.add(F.root);
    const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, k = t === 'n' ? [1.3, 1.9, 1.9] : [1.15, 1.75, 1.05]; for (let i = 0; i < p.count; i++) { const q = 0.92 + 0.3 * hash(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 9), Math.round(p.getZ(i) * 9)); p.setXYZ(i, p.getX(i) * k[0] * q, max(-k[1] * 0.8, p.getY(i) * k[1] * q), p.getZ(i) * k[2] * q); }
    const b = new T.Mesh(g, bm); b.position.set(x, gy + k[1] * 0.72, z); b.rotation.y = r; b.renderOrder = 3; G.add(b);
  }
  const d = batch(), y = FLOOR; for (const [n, x, z, r, s = 1, dy = 0] of [['d_barrel_large', 12.6, 17.4, 0.4], ['d_crates_stacked', -11.4, 17.2, 0.5], ['h_ribcage', -15.4, -16.4, 0.8, 1.3, 0.4], ['h_skull', -13.6, -15.2, 0.6, 1.2], ['h_tree_dead_medium', 19.8, -18, 1, 0.9], ['h_tree_dead_small', -19.8, 18, 2], ['h_bone_A', 13.8, -15.6, 1, 1.2], ['h_post_skull', -8.4, -19.6, 0.2], ['h_post_skull', 8.4, -19.6, -0.2], ['d_candle_triple', -13, 13.6, 2.4], ['d_candle_triple', 13, 13.6, -2.4]]) { d.add(n, x, y + max(0, h(x, z, hypot(x, z))) + dy, z, r, s); if (n === 'd_candle_triple') H.flames.push([x, y + max(0, h(x, z, hypot(x, z))) + 0.96, z, 0.24, 0xffa347]); } d.done();
  return { step: (dt, t) => { T0.value = t; } };
}

// gate/fire/moon/fill: Farbe und Stärke; tiles: hell, dunkel, Rauheit hell und dunkel; motes: Steigen, Größe, Farbe, Helligkeit; amb/fogC: Nebel
export const PLACES = {
  vault: { build: vault, south: WARM, north: GREEN, fire: [170, 130], gate: [GREEN, [0, 3, -22.5], 170], stone: [0x4a4b57, 0x3a3b45, 0x5d5a58], tiles: [0xa39782, 0x23242e, 0.6, 0.42], frame: 0xffffff, moon: [0xa9c3ff, 1900], hemi: [0x4c6190, 0x1c1210, 0.42], fill: [0xffd9b0, 0.4], bg: 0x020306, motes: [0, 0.045, 0x99b8ff, 1], amb: 0x070c14, fogC: 0x8fb0ff, dens: 1, wind: [0.035, 380], drone: 0.05, env: 0.55 },
  hoard: { build: hoard, tilt: 0.52, south: 0xffa13a, north: 0xff8a3c, fire: [170, 105], gate: [0xffc08a, [4, 7.5, -11.5], 120], stone: [0x54443f, 0x40332f, 0x5b4a42], tiles: [0xb08f6c, 0x261d1f, 0.58, 0.36], frame: 0xffe0a0, moon: [0xd6dcff, 1900], hemi: [0x5a5a78, 0x5a2410, 0.5], fill: [0xffc48a, 0.42], bg: 0x050202, motes: [0.55, 0.05, 0xff7a22, 2.2], amb: 0x0d0709, fogC: 0xc8b0b8, dens: 0.62, wind: [0.03, 170], drone: 0.11, env: 0.6 },
  ice: { build: ice, tilt: 0.52, south: 0xffa24a, north: 0x52b4ff, fire: [185, 95], gate: [0x46e8b0, [0, 7, -21], 75], stone: [0x6f93b3, 0x527592, 0x7fa2bf], tiles: [0xc4dcec, 0x1c3f60, 0.4, 0.26], frame: 0xcfe4ff, moon: [0xcfe0ff, 2100], hemi: [0x4a72ac, 0x1c3050, 0.55], fill: [0xcfe2ff, 0.35], bg: 0x02060e, motes: [-0.5, 0.06, 0xd8ecff, 1.5], amb: 0x070f1e, fogC: 0xa8c8ff, dens: 0.55, wind: [0.1, 520], drone: 0.03, env: 0.65 },
};
