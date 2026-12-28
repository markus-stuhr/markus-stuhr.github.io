// Grimvault: Brett auf einem Podest im Nebel, Heldenseite (z+) warm, Untotenseite (z-) grün
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stoneify, NOISE, noiseTex } from './shaders.js';
import { props } from './figures.js';
import { rune } from './fx.js';
import { rnd, clock } from './clock.js';

export const FLOOR = -1.2, WARM = 0xff8a35, GREEN = 0x3dff86;
export const sq = (s) => new T.Vector3((s.charCodeAt(0) - 97 - 3.5) * 2, 0, (3.5 - (s.charCodeAt(1) - 49)) * 2);
export const toSq = (p) => { const f = Math.floor(p.x / 2 + 4), r = Math.floor(4 - p.z / 2); return f < 0 || f > 7 || r < 0 || r > 7 ? null : String.fromCharCode(97 + f, 49 + r); };

export function buildHall(scene, low) {
  const H = { flames: [], occ: [], sides: {}, fog: [] }, atlas = {};
  const mat = (m) => atlas[m.name] || (atlas[m.name] = stoneify(new T.MeshStandardMaterial({ map: m.map, color: 0xb9b7c4, roughness: 0.92 }), { scale: 0.8, dark: 0.42, sat: 0.72, bump: 0.035, wet: 0.3 }));
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  // Statische Teile sammeln und je Material zu einem Mesh verschmelzen
  const batch = () => { const by = new Map(); return {
    add(n, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
      const src = props[n]; src.updateWorldMatrix(false, true); const inv = src.matrixWorld.clone().invert();
      M.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s));
      src.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(M, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))); const m = mat(o.material); if (!by.has(m)) by.set(m, []); by.get(m).push(g); });
    },
    done(shadow = true) { const g = new T.Group(); for (const [m, l] of by) { const o = new T.Mesh(mergeGeometries(l), m); o.receiveShadow = true; o.castShadow = shadow; g.add(o); } scene.add(g); return g; } }; };

  // Boden
  const f = batch(); for (let x = -20; x <= 20; x += 4) for (let z = -24; z <= 24; z += 4) { if (Math.abs(x) < 9 && Math.abs(z) < 9) continue; f.add(Math.random() < 0.14 ? 'd_floor_tile_large_rocks' : Math.random() < 0.06 ? 'd_floor_tile_big_grate' : 'd_floor_tile_large', x, FLOOR - 0.05, z, Math.floor(rnd(4)) * Math.PI / 2); } f.done(false);
  // Wände je Himmelsrichtung, damit sie ausgeblendet werden können, wenn die Kamera dahinter steht
  const W = (n) => n[Math.floor(rnd(n.length))], L1 = ['d_wall', 'd_wall', 'd_wall', 'd_wall_cracked', 'd_wall_arched'], L2 = ['d_wall', 'd_wall_archedwindow_gated', 'd_wall'];
  const wall = (key, n, pos, ry) => { const b = batch(); for (let i = 0; i < n; i++) { const [x, z] = pos(i); for (let k = 0; k < 3; k++) { if (key === 'N' && Math.abs(x) < 3 && k < 2) continue; b.add(k ? W(L2) : (i % 3 === 1 ? 'd_wall_pillar' : W(L1)), x, FLOOR + k * 4, z, ry); } } return b; };
  const S = wall('S', 11, (i) => [-20 + i * 4, 26.5], Math.PI), Nn = wall('N', 11, (i) => [-20 + i * 4, -26.5], 0), Ea = wall('E', 13, (i) => [22.5, -24 + i * 4], -Math.PI / 2), We = wall('W', 13, (i) => [-22.5, -24 + i * 4], Math.PI / 2);
  for (const x of [-12, -4, 4, 12]) S.add(Math.abs(x) < 5 ? 'd_banner_triple_blue' : 'd_banner_patternA_blue', x, 1, 26.2, Math.PI, 1.3);
  for (const x of [-14, -7, 7, 14]) Nn.add(Math.abs(x) < 9 ? 'd_banner_triple_green' : 'd_banner_patternC_green', x, 1, -26.2, 0, 1.3);
  const torch = (b, x, y, z, ry, col) => { b.add('d_torch_mounted', x, y, z, ry, 1.5); const o = new T.Vector3(0, 0.95, 0.62).applyAxisAngle(new T.Vector3(0, 1, 0), ry); H.flames.push([x + o.x, y + o.y, z + o.z, 0.85, col]); };
  for (const z of [-22, -10, 2, 14, 22]) { torch(Ea, 22, 2, z, -Math.PI / 2, z < -4 ? GREEN : WARM); torch(We, -22, 2, z, Math.PI / 2, z < -4 ? GREEN : WARM); }
  for (const x of [-8, 8]) { torch(S, x, 2, 26, Math.PI, WARM); }
  H.sides = { S: S.done(false), N: Nn.done(false), E: Ea.done(false), W: We.done(false) };
  // Gruftportal hinter den Untoten
  const g = batch(); g.add('h_arch_gate', 0, FLOOR, -25.6, 0, 1.75); g.add('h_crypt', -13, FLOOR, -21, 0.35, 0.8); g.done(false);
  const por = new T.Mesh(new T.PlaneGeometry(6.4, 7), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, tNoise: { value: noiseTex } },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float time; ${NOISE} void main(){ vec2 q=(u-vec2(.5,.42))*vec2(1.,1.1); float r=length(q)*2., a=atan(q.y,q.x); float n=gvF(vec3(cos(a+r*3.-time*.5)*r*3.,sin(a+r*3.-time*.5)*r*3.,time*.25)); float e=smoothstep(1.,.35,r); gl_FragColor=vec4(vec3(.12,1.,.45)*pow(n,2.2)*3.4*e,1.); }` }));
  por.position.set(0, FLOOR + 3.3, -25.7); scene.add(por); H.portal = por.material.uniforms.time;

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

  // Podest
  const st = (c, o) => stoneify(new T.MeshStandardMaterial({ color: c, roughness: 0.85 }), { scale: 0.9, dark: 0.45, sat: 1, bump: 0.05, ...o });
  const step = (w, h, top, c) => { const m = new T.Mesh(new RoundedBoxGeometry(w, h, w, 3, 0.09), st(c)); m.position.y = top - h / 2; m.receiveShadow = m.castShadow = true; scene.add(m); };
  step(19.2, 1.2, -0.05, 0x4a4b57); step(21.6, 0.62, -0.62, 0x3a3b45);
  // Rahmen mit Runen und Koordinaten
  const S2 = 1024, cv = () => { const c = document.createElement('canvas'); c.width = c.height = S2 * (low ? 1 : 2); const x = c.getContext('2d'); x.scale(c.width / 1024, c.width / 1024); return [c, x]; };
  const u = 1024 / 19, m = (v) => (v + 9.5) * u;
  const plane = (c, o) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.Mesh(new T.PlaneGeometry(19, 19).rotateX(-Math.PI / 2), o(t)); p.receiveShadow = true; scene.add(p); return p; };
  const [c1, x1] = cv(); x1.strokeStyle = '#b8892f'; x1.lineWidth = 0.12 * u; x1.strokeRect(m(-8.22), m(-8.22), 16.44 * u, 16.44 * u); x1.lineWidth = 0.05 * u; x1.strokeRect(m(-9.32), m(-9.32), 18.64 * u, 18.64 * u);
  x1.fillStyle = '#d9b05a'; x1.font = `700 ${0.6 * u}px "Grenze Gotisch", Georgia, serif`; x1.textAlign = 'center'; x1.textBaseline = 'middle';
  const put = (t, x, z, r) => { x1.save(); x1.translate(m(x), m(z)); x1.rotate(r); x1.fillText(t, 0, 0.03 * u); x1.restore(); };
  for (let i = 0; i < 8; i++) { const q = -7 + i * 2, a = 'ABCDEFGH'[i], n = String(8 - i); put(a, q, 8.78, 0); put(a, q, -8.78, Math.PI); put(n, -8.78, q, 0); put(n, 8.78, q, Math.PI); }
  plane(c1, (t) => new T.MeshStandardMaterial({ map: t, transparent: true, metalness: 0.85, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 })).position.y = -0.043;
  const [c2, x2] = cv(); x2.lineWidth = 0.05 * u; x2.shadowBlur = 0.25 * u;
  for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const q = -6 + i * 2 - (i === 7 ? 99 : 0); x2.save(); x2.translate(m(0), m(0)); x2.rotate(k * Math.PI / 2); x2.translate(q * u, 8.78 * u); const w = k === 0 || (k !== 2 && (k === 1 ? q > 0 : q < 0)); x2.strokeStyle = x2.shadowColor = w ? '#4aa0ff' : '#3dff86'; rune(x2, 0.24 * u, i * 5 + k * 13 + 2); x2.restore(); }
  H.runes = plane(c2, (t) => new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); H.runes.position.y = -0.04; H.runes.renderOrder = 2;
  // Felder
  const tg = new RoundedBoxGeometry(1.95, 0.3, 1.95, 3, 0.055); H.tiles = {};
  for (const [k, c, o] of [['l', 0xa39782, { dark: 0.55, wet: 0.2, cracks: 0.6 }], ['d', 0x23242e, { dark: 0.45, wet: 0.25, cracks: 0.5 }]]) {
    const im = new T.InstancedMesh(tg, st(c, { bump: 0.03, scale: 0.8, ...o }), 32); im.material.roughness = k === 'l' ? 0.6 : 0.42; im.receiveShadow = true; let i = 0; const cc = new T.Color();
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2 === (k === 'l' ? 0 : 1)) { im.setMatrixAt(i, M.compose(new T.Vector3(-7 + a * 2, -0.15 - rnd(0.012), -7 + b * 2), Q.setFromEuler(E.set(rnd(-1, 1) * 0.004, 0, rnd(-1, 1) * 0.004)), new T.Vector3(1, 1, 1))); im.setColorAt(i++, cc.setScalar(rnd(0.82, 1.08))); }
    scene.add(im);
  }

  // Licht
  const moon = H.moon = new T.SpotLight(0xa9c3ff, 1900, 60, 0.44, 0.8, 2); moon.position.set(11, 24, 1.5); moon.target.position.set(0, 0, 0.5); moon.castShadow = true;
  moon.shadow.mapSize.setScalar(low ? 1024 : 2048); moon.shadow.camera.near = 8; moon.shadow.camera.far = 40; moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3; scene.add(moon, moon.target);
  scene.add(H.hemi = new T.HemisphereLight(0x4c6190, 0x1c1210, 0.42));
  const fill = H.fill = new T.DirectionalLight(0xffd9b0, 0.4); fill.position.set(-4, 9, 12); scene.add(fill);
  H.braziers = [];
  // Schattenwerfer: Karten werden nicht jedes Bild neu gezeichnet, sondern nach Bedarf (H.shadows)
  H.casters = [];
  H.cast = (l, size, near, live) => { l.castShadow = true; const s = l.shadow; s.mapSize.setScalar(size); s.camera.near = near; s.bias = live ? -0.004 : -0.003; s.normalBias = 0.035; s.radius = low ? 1.5 : 2.2; s.autoUpdate = false; s.needsUpdate = true; H.casters.push({ l, live }); };
  let turn = 0; H.extra = [];
  // Zwei Lichtsätze: Brett (vier Schalen mit Schatten) und Kampf (Kampflicht, Zauber, nächste Schale)
  H.mode = (fight, at) => {
    if (H.fight === fight) return; H.fight = fight; const fire = H.casters.filter((c) => !c.live).map((c) => c.l);
    for (const l of H.extra) l.visible = fight; for (const c of H.casters) if (c.live) c.l.visible = fight;
    const near = fight && at ? [...fire].sort((a, b) => a.position.distanceToSquared(at) - b.position.distanceToSquared(at))[0] : fire[0];
    for (const l of fire) { l.castShadow = !fight || l === near; l.shadow.needsUpdate = true; }
  };
  H.shadows = (all) => {
    const fire = H.casters.filter((c) => !c.live && c.l.castShadow), n = all ? fire.length : 1;
    for (const c of H.casters) if (c.live && (all || c.l.intensity > 0.01)) c.l.shadow.needsUpdate = true;
    for (let i = 0; i < n; i++) { const { l } = fire[turn++ % fire.length], p = l.userData.p; if (p) { const t = H.now + p.x; l.position.set(p.x + Math.sin(t * 7.3) * 0.05, p.y + Math.sin(t * 9.7 + 1) * 0.06, p.z + Math.sin(t * 8.1 + 2) * 0.05); } l.shadow.needsUpdate = true; }
  };
  const iron = new T.MeshStandardMaterial({ color: 0x25211f, roughness: 0.55, metalness: 0.8 });
  // Schalen auf hohen Säulen: Das Licht steht deutlich über den Figuren, sonst werden die Schatten endlos lang
  const UPB = 3.6, pil = new T.LatheGeometry([[0.62, 0], [0.62, 0.22], [0.5, 0.3], [0.36, 0.42], [0.3, 0.7], [0.26, UPB - 0.55], [0.3, UPB - 0.42], [0.46, UPB - 0.24], [0.5, UPB - 0.12], [0.5, UPB], [0, UPB]].map((p) => new T.Vector2(...p)), 8);
  for (const [x, z] of [[-11.2, 9.6], [11.2, 9.6], [-11.2, -9.6], [11.2, -9.6]]) {
    const G = new T.Group(), c = z > 0 ? WARM : GREEN;
    const bowl = new T.Mesh(new T.LatheGeometry([[0.05, 0], [0.42, 0.1], [0.66, 0.36], [0.72, 0.52], [0.62, 0.5], [0.4, 0.3], [0, 0.26]].map((p) => new T.Vector2(...p)), 20), iron); bowl.position.y = UPB + 0.62;
    const coal = new T.Mesh(new T.SphereGeometry(0.55, 12, 6).scale(1, 0.35, 1), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.6) })); coal.position.y = UPB + 0.99; const col = new T.Mesh(pil, st(0x5d5a58)); col.receiveShadow = true; G.add(bowl, coal, col);
    for (let i = 0; i < 3; i++) { const l = new T.Mesh(new T.CylinderGeometry(0.045, 0.06, 0.95, 6), iron), a = i * Math.PI * 2 / 3; l.position.set(Math.sin(a) * 0.36, UPB + 0.45, Math.cos(a) * 0.36); l.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); G.add(l); }
    G.position.set(x, FLOOR, z); G.traverse((o) => { if (o.isMesh) o.castShadow = o !== coal; }); G.userData.c = new T.Vector3(x, 0.8, z); scene.add(G); H.occ.push(G);
    H.flames.push([x, FLOOR + UPB + 1.62, z, 1.35, c], [x + 0.2, FLOOR + UPB + 1.47, z + 0.1, 0.95, c], [x - 0.2, FLOOR + UPB + 1.47, z - 0.1, 0.9, c]);
    const l = new T.PointLight(c, 150, 26, 1.75); l.position.set(x * 0.94, FLOOR + UPB + 3.8, z * 0.94); l.userData.i = z > 0 ? 170 : 130; scene.add(l); H.braziers.push(l); H.fog.push({ l, k: 0.032, r: 13 }); H.cast(l, low ? 512 : 768, 0.5); l.userData.p = l.position.clone();
  }
  const gate = new T.PointLight(GREEN, 170, 24, 1.7); gate.position.set(0, 3, -22.5); gate.userData.i = 170; scene.add(gate); H.fog.push({ l: gate, k: 0.03, r: 14 }); H.braziers.push(gate);

  // Flammen als Shader-Tafeln
  const n = H.flames.length, fg = new T.InstancedBufferGeometry(); const pg = new T.PlaneGeometry(1, 1.6).translate(0, 0.35, 0); fg.index = pg.index; fg.attributes.position = pg.attributes.position; fg.attributes.uv = pg.attributes.uv;
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4), k = new T.Color(); H.flames.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); k.set(q[4]); B.set([k.r, k.g, k.b, rnd(100)], i * 4); });
  fg.setAttribute('ia', new T.InstancedBufferAttribute(A, 4)); fg.setAttribute('ib', new T.InstancedBufferAttribute(B, 4));
  const fm = H.flameM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, tNoise: { value: noiseTex } },
    vertexShader: `attribute vec4 ia,ib; varying vec2 u; varying vec4 c; void main(){ u=uv; c=ib; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 p=ia.xyz+(r*position.x*1.5+vec3(0.,position.y,0.))*ia.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 u; varying vec4 c; uniform float time; ${NOISE} void main(){ vec2 q=vec2(u.x-.5,u.y); float t=time*1.9+c.a; float n=gvN(vec3(q.x*5.,q.y*4.-t*1.6,c.a))*.6+gvN(vec3(q.x*11.,q.y*8.-t*2.6,c.a+4.))*.4; q.x+=(n-.5)*.42*u.y; float w=mix(.24,.02,pow(u.y,.8)); float f=smoothstep(w,w*.15,abs(q.x)+max(0.,.12-u.y))*smoothstep(1.,.35,u.y+n*.45); float h=smoothstep(.75,0.,length((u-vec2(.5,.3))*vec2(1.5,1.)));
      vec3 hot=mix(c.rgb,vec3(1.,.95,.75),.55); gl_FragColor=vec4(mix(c.rgb*1.6,hot*4.2,smoothstep(.25,1.,f))*f+c.rgb*h*h*.42,1.); }` });
  const fo = new T.Mesh(fg, fm); fo.frustumCulled = false; fo.renderOrder = 4; scene.add(fo);
  // Staub im Lichtschacht
  const N = low ? 160 : 420, mp = new Float32Array(N * 3); for (let i = 0; i < N; i++) mp.set([rnd(-10, 10), rnd(0, 11), rnd(-10, 10)], i * 3);
  const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3));
  H.motes = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, h: { value: 800 } },
    vertexShader: 'uniform float time,h; varying float a; void main(){ vec3 p=position; p+=vec3(sin(time*.21+p.y*2.),sin(time*.17+p.x*3.)*.6-0.,cos(time*.19+p.x))*.8; a=.35+.65*sin(time*.8+position.x*9.+position.z*5.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(.045*h/-m.z,1.,9.); }',
    fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.6,.72,1.)*max(0.,1.-r)*max(a,0.)*.55,1.); }' });
  const mo = new T.Points(mg, H.motes); mo.frustumCulled = false; mo.renderOrder = 4; scene.add(mo);

  const v = new T.Vector3(), w = new T.Vector3();
  H.pulse = 0; H.dim = 1;
  H.now = 0;
  H.step = (dt, t) => { H.now = t;
    fm.uniforms.time.value = H.motes.uniforms.time.value = H.portal.value = t; H.pulse = Math.max(0, H.pulse - dt * 0.7);
    H.braziers.forEach((l, i) => { l.intensity = l.userData.i * H.dim * (0.86 + 0.1 * Math.sin(t * 9.1 + i * 3) + 0.08 * Math.sin(t * 15.7 + i * 5) + 0.06 * Math.sin(t * 23 + i)); });
    H.runes.material.color.setScalar(1.1 + 0.35 * Math.sin(t * 1.3) + H.pulse * 3);
  };
  // Alles ausblenden, was zwischen Kamera und Blickpunkt steht
  H.occlude = (cam, look) => {
    H.sides.S.visible = cam.z < 25.5; H.sides.N.visible = cam.z > -25.5; H.sides.E.visible = cam.x < 21.5; H.sides.W.visible = cam.x > -21.5;
    v.subVectors(look, cam); const L = v.length(); v.divideScalar(L);
    for (const o of H.occ) { w.subVectors(o.userData.c, cam); const a = w.dot(v), d = Math.sqrt(Math.max(0, w.lengthSq() - a * a)), flat = Math.hypot(w.x, w.z); o.visible = !((a > 0 && a < L && d < 2.6 + a * 0.16) || flat < 3); }
  };
  return H;
}
