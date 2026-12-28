// Grimvault: Brett auf einem Podest im Nebel, Heldenseite (z+) warm, Untotenseite (z-) grün
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stoneify, NOISE, noiseTex } from './shaders.js';
import { rune } from './fx.js';
import { PLACES, FLOOR, WARM, GREEN } from './places.js';
export { FLOOR };
import { rnd, clock } from './clock.js';

export const sq = (s) => new T.Vector3((s.charCodeAt(0) - 97 - 3.5) * 2, 0, (3.5 - (s.charCodeAt(1) - 49)) * 2);
export const toSq = (p) => { const f = Math.floor(p.x / 2 + 4), r = Math.floor(4 - p.z / 2); return f < 0 || f > 7 || r < 0 || r > 7 ? null : String.fromCharCode(97 + f, 49 + r); };

export function buildHall(scene, low) {
  const H = { flames: [], occ: [], sides: {}, fog: [], stone: [], coals: [] };
  H.decor = new T.Group(); scene.add(H.decor); // alles, was zum Ort gehört
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();

  // Podest
  const st = (c, o) => stoneify(new T.MeshStandardMaterial({ color: c, roughness: 0.85 }), { scale: 0.9, dark: 0.45, sat: 1, bump: 0.05, ...o });
  const step = (w, h, top, c) => { const m = new T.Mesh(new RoundedBoxGeometry(w, h, w, 3, 0.09), st(c)); m.position.y = top - h / 2; m.receiveShadow = m.castShadow = true; scene.add(m); H.stone.push(m.material); };
  step(19.2, 1.2, -0.05, 0x4a4b57); step(21.6, 0.62, -0.62, 0x3a3b45);
  // Rahmen mit Runen und Koordinaten
  const S2 = 1024, cv = () => { const c = document.createElement('canvas'); c.width = c.height = S2 * (low ? 1 : 2); const x = c.getContext('2d'); x.scale(c.width / 1024, c.width / 1024); return [c, x]; };
  const u = 1024 / 19, m = (v) => (v + 9.5) * u;
  const plane = (c, o) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.Mesh(new T.PlaneGeometry(19, 19).rotateX(-Math.PI / 2), o(t)); p.receiveShadow = true; scene.add(p); return p; };
  const [c1, x1] = cv(); x1.strokeStyle = '#b8892f'; x1.lineWidth = 0.12 * u; x1.strokeRect(m(-8.22), m(-8.22), 16.44 * u, 16.44 * u); x1.lineWidth = 0.05 * u; x1.strokeRect(m(-9.32), m(-9.32), 18.64 * u, 18.64 * u);
  x1.fillStyle = '#d9b05a'; x1.font = `700 ${0.6 * u}px "Grenze Gotisch", Georgia, serif`; x1.textAlign = 'center'; x1.textBaseline = 'middle';
  const put = (t, x, z, r) => { x1.save(); x1.translate(m(x), m(z)); x1.rotate(r); x1.fillText(t, 0, 0.03 * u); x1.restore(); };
  for (let i = 0; i < 8; i++) { const q = -7 + i * 2, a = 'ABCDEFGH'[i], n = String(8 - i); put(a, q, 8.78, 0); put(a, q, -8.78, Math.PI); put(n, -8.78, q, 0); put(n, 8.78, q, Math.PI); }
  H.frame = plane(c1, (t) => new T.MeshStandardMaterial({ map: t, transparent: true, metalness: 0.85, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 })); H.frame.position.y = -0.043;
  const [c2, x2] = cv(); x2.lineWidth = 0.05 * u; x2.shadowBlur = 0.25 * u;
  for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const q = -6 + i * 2 - (i === 7 ? 99 : 0); x2.save(); x2.translate(m(0), m(0)); x2.rotate(k * Math.PI / 2); x2.translate(q * u, 8.78 * u); const w = k === 0 || (k !== 2 && (k === 1 ? q > 0 : q < 0)); x2.strokeStyle = x2.shadowColor = w ? '#4aa0ff' : '#3dff86'; rune(x2, 0.24 * u, i * 5 + k * 13 + 2); x2.restore(); }
  H.runes = plane(c2, (t) => new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); H.runes.position.y = -0.04; H.runes.renderOrder = 2;
  // Felder
  const tg = new RoundedBoxGeometry(1.95, 0.3, 1.95, 3, 0.055); H.tiles = {};
  for (const [k, c, o] of [['l', 0xa39782, { dark: 0.55, wet: 0.2, cracks: 0.6 }], ['d', 0x23242e, { dark: 0.45, wet: 0.25, cracks: 0.5 }]]) {
    const im = new T.InstancedMesh(tg, st(c, { bump: 0.03, scale: 0.8, ...o }), 32); im.material.roughness = k === 'l' ? 0.6 : 0.42; im.receiveShadow = true; H.tiles[k] = im.material; let i = 0; const cc = new T.Color();
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2 === (k === 'l' ? 0 : 1)) { im.setMatrixAt(i, M.compose(new T.Vector3(-7 + a * 2, -0.15 - rnd(0.012), -7 + b * 2), Q.setFromEuler(E.set(rnd(-1, 1) * 0.004, 0, rnd(-1, 1) * 0.004)), new T.Vector3(1, 1, 1))); im.setColorAt(i++, cc.setScalar(rnd(0.82, 1.08))); }
    scene.add(im);
  }

  // Licht
  const moon = H.moon = new T.SpotLight(0xa9c3ff, 1900, 60, 0.44, 0.8, 2); moon.position.set(11, 24, 1.5); moon.target.position.set(0, 0, 0.5); moon.castShadow = true;
  moon.shadow.mapSize.setScalar(low ? 1024 : 2048); moon.shadow.camera.near = 8; moon.shadow.camera.far = 40; moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3; scene.add(moon, moon.target);
  scene.add(H.hemi = new T.HemisphereLight(0x4c6190, 0x1c1210, 0.42));
  const fill = H.fill = new T.DirectionalLight(0xffd9b0, 0.4); fill.position.set(-4, 9, 12); scene.add(fill);
  H.braziers = []; H.occ0 = []; H.fire0 = [];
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
    const coal = new T.Mesh(new T.SphereGeometry(0.55, 12, 6).scale(1, 0.35, 1), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.6) })); coal.position.y = UPB + 0.99; const col = new T.Mesh(pil, st(0x5d5a58)); col.receiveShadow = true; G.add(bowl, coal, col); H.stone.push(col.material); H.coals.push(coal.material);
    for (let i = 0; i < 3; i++) { const l = new T.Mesh(new T.CylinderGeometry(0.045, 0.06, 0.95, 6), iron), a = i * Math.PI * 2 / 3; l.position.set(Math.sin(a) * 0.36, UPB + 0.45, Math.cos(a) * 0.36); l.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); G.add(l); }
    G.position.set(x, FLOOR, z); G.traverse((o) => { if (o.isMesh) o.castShadow = o !== coal; }); G.userData.c = new T.Vector3(x, 0.8, z); scene.add(G); H.occ0.push(G);
    H.fire0.push([x, FLOOR + UPB + 1.62, z, 1.35, c], [x + 0.2, FLOOR + UPB + 1.47, z + 0.1, 0.95, c], [x - 0.2, FLOOR + UPB + 1.47, z - 0.1, 0.9, c]);
    const l = new T.PointLight(c, 150, 26, 1.75); l.position.set(x * 0.94, FLOOR + UPB + 3.8, z * 0.94); l.userData.i = z > 0 ? 170 : 130; scene.add(l); H.braziers.push(l); H.fog.push({ l, k: 0.032, r: 13 }); H.cast(l, low ? 512 : 768, 0.5); l.userData.p = l.position.clone();
  }
  const gate = H.gate = new T.PointLight(GREEN, 170, 24, 1.7); gate.position.set(0, 3, -22.5); gate.userData.i = 170; scene.add(gate); H.fog.push({ l: gate, k: 0.03, r: 14 }); H.braziers.push(gate);

  // Flammen als Shader-Tafeln
  const fg = new T.InstancedBufferGeometry(), pg = new T.PlaneGeometry(1, 1.6).translate(0, 0.35, 0); fg.index = pg.index; fg.attributes.position = pg.attributes.position; fg.attributes.uv = pg.attributes.uv;
  const kindle = () => { const n = H.flames.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), k = new T.Color(); H.flames.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); k.set(q[4]); B.set([k.r, k.g, k.b, rnd(100)], i * 4); }); fg.dispose(); fg.setAttribute('ia', new T.InstancedBufferAttribute(A, 4)); fg.setAttribute('ib', new T.InstancedBufferAttribute(B, 4)); fg.instanceCount = n; };
  const fm = H.flameM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, tNoise: { value: noiseTex } },
    vertexShader: `attribute vec4 ia,ib; varying vec2 u; varying vec4 c; void main(){ u=uv; c=ib; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 p=ia.xyz+(r*position.x*1.5+vec3(0.,position.y,0.))*ia.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 u; varying vec4 c; uniform float time; ${NOISE} void main(){ vec2 q=vec2(u.x-.5,u.y); float t=time*1.9+c.a; float n=gvN(vec3(q.x*5.,q.y*4.-t*1.6,c.a))*.6+gvN(vec3(q.x*11.,q.y*8.-t*2.6,c.a+4.))*.4; q.x+=(n-.5)*.42*u.y; float w=mix(.24,.02,pow(u.y,.8)); float f=smoothstep(w,w*.15,abs(q.x)+max(0.,.12-u.y))*smoothstep(1.,.35,u.y+n*.45); float h=smoothstep(.75,0.,length((u-vec2(.5,.3))*vec2(1.5,1.)));
      vec3 hot=mix(c.rgb,vec3(1.,.95,.75),.55); gl_FragColor=vec4(mix(c.rgb*1.6,hot*4.2,smoothstep(.25,1.,f))*f+c.rgb*h*h*.42,1.); }` });
  const fo = new T.Mesh(fg, fm); fo.frustumCulled = false; fo.renderOrder = 4; scene.add(fo);
  // Staub im Lichtschacht
  const N = low ? 160 : 420, mp = new Float32Array(N * 3); for (let i = 0; i < N; i++) mp.set([rnd(-10, 10), rnd(0, 11), rnd(-10, 10)], i * 3);
  const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3));
  H.motes = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, h: { value: 800 }, vel: { value: 0 }, sz: { value: 0.045 }, col: { value: new T.Color() } },
    vertexShader: 'uniform float time,h,vel,sz; varying float a; void main(){ vec3 p=position; p.y=mod(p.y+time*vel*(.6+fract(p.x*7.)*.8),11.); p+=vec3(sin(time*.21+p.y*2.),sin(time*.17+p.x*3.)*.6-0.,cos(time*.19+p.x))*.8; a=.35+.65*sin(time*.8+position.x*9.+position.z*5.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(sz*(.6+.8*fract(position.z*5.))*h/-m.z,1.,11.); }',
    fragmentShader: 'uniform vec3 col; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(col*max(0.,1.-r)*max(a,0.)*.55,1.); }' });
  const mo = new T.Points(mg, H.motes); mo.frustumCulled = false; mo.renderOrder = 4; scene.add(mo);

  const v = new T.Vector3(), w = new T.Vector3();
  H.pulse = 0; H.dim = 1;
  H.now = 0;
  H.step = (dt, t) => { H.now = t;
    fm.uniforms.time.value = H.motes.uniforms.time.value = t; H.place.step?.(dt, t, H); H.pulse = Math.max(0, H.pulse - dt * 0.7);
    H.braziers.forEach((l, i) => { l.intensity = l.userData.i * H.dim * (l === H.gate ? 1 + (H.boost || 0) * 2.5 : 1) * (0.86 + 0.1 * Math.sin(t * 9.1 + i * 3) + 0.08 * Math.sin(t * 15.7 + i * 5) + 0.06 * Math.sin(t * 23 + i)); });
    H.runes.material.color.setScalar(1.1 + 0.35 * Math.sin(t * 1.3) + H.pulse * 3);
  };
  // Alles ausblenden, was zwischen Kamera und Blickpunkt steht
  H.occlude = (cam, look) => {
    (H.eye ||= new T.Vector3()).set(cam.x * H.turn, cam.y, cam.z * H.turn); if (H.back) H.back.visible = H.eye.z < 18;
    if (H.sides.S) { H.sides.S.visible = cam.z < 25.5; H.sides.N.visible = cam.z > -25.5; H.sides.E.visible = cam.x < 21.5; H.sides.W.visible = cam.x > -21.5; }
    if (H.ceil) H.ceil.visible = cam.y < 8.5;
    v.subVectors(look, cam); const L = v.length(); v.divideScalar(L);
    for (const o of H.occ) { w.subVectors(o.userData.c, cam); const a = w.dot(v), d = Math.sqrt(Math.max(0, w.lengthSq() - a * a)), flat = Math.hypot(w.x, w.z); o.visible = !((a > 0 && a < L && d < 2.6 + a * 0.16) || flat < 3); }
  };
  // Ort wechseln: Kulisse neu bauen, Lichter und Brett umfärben. Zahl und Art der Lichter bleiben gleich, sonst übersetzt three alle Shader neu
  // Neue Orte lassen sich umdrehen, damit Drache und Polarlicht immer gegenüber vom Spieler liegen
  H.turn = 1; H.turnU = { value: 1 };
  H.face = (s) => { if (H.key === 'vault' || s === H.turn) return false; H.turn = H.turnU.value = s; H.decor.rotation.y = s < 0 ? Math.PI : 0; H.decor.updateMatrixWorld(true); const p = H.gate.position; p.x *= -1; p.z *= -1; for (const f of H.flames.slice(H.fire0.length)) { f[0] *= -1; f[2] *= -1; } for (const o of H.occ.slice(H.occ0.length)) { o.userData.c.x *= -1; o.userData.c.z *= -1; } kindle(); return true; };
  H.has = (key) => key in PLACES; H.places = Object.keys(PLACES);
  H.scrap = (G) => { G.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.isMesh || o.isPoints) for (const m of [].concat(o.material)) m.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isSkinnedMesh) o.skeleton.dispose(); }); G.clear(); };
  // Ort als Entwurf bauen, ohne die laufende Kulisse anzufassen (zum Vorbereiten im Menü)
  H.draft = (key, G) => { PLACES[key].build(G, { flames: [], occ: [], sides: {}, turnU: H.turnU }, low); };
  H.setPlace = (key) => {
    const P = PLACES[key] || PLACES.vault; H.scrap(H.decor);
    H.key = key; H.turn = H.turnU.value = 1; H.decor.rotation.y = 0; H.place = {}; H.boost = 0; H.sides = {}; H.ceil = H.back = null; H.occ = [...H.occ0]; H.gate.position.set(...P.gate[1]); H.gate.color.set(P.gate[0]); H.gate.userData.i = P.gate[2]; H.dens = P.dens; H.P = P;
    const fire = H.braziers.filter((l) => l !== H.gate); fire.forEach((l, i) => { const c = l.userData.p.z > 0 ? P.south : P.north; l.color.set(c); l.userData.i = P.fire[l.userData.p.z > 0 ? 0 : 1]; H.coals[i].color.set(c).multiplyScalar(1.6); });
    H.flames = H.fire0.map((f) => [...f.slice(0, 4), f[2] > 0 ? P.south : P.north]);
    H.stone.forEach((m, i) => m.color.set(P.stone[Math.min(i, 2)])); H.tiles.l.color.set(P.tiles[0]); H.tiles.d.color.set(P.tiles[1]); H.tiles.l.roughness = P.tiles[2]; H.tiles.d.roughness = P.tiles[3]; H.frame.material.color.set(P.frame);
    moon.color.set(P.moon[0]); moon.intensity = P.moon[1]; H.hemi.color.set(P.hemi[0]); H.hemi.groundColor.set(P.hemi[1]); H.hemi.intensity = P.hemi[2]; fill.color.set(P.fill[0]); fill.intensity = P.fill[1]; scene.background.set(P.bg);
    const u = H.motes.uniforms; u.vel.value = P.motes[0]; u.sz.value = P.motes[1]; u.col.value.set(P.motes[2]).multiplyScalar(P.motes[3]);
    H.place = P.build(H.decor, H, low) || {}; kindle(); for (const c of H.casters) c.l.shadow.needsUpdate = true;
  };
  return H;
}
