import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { figMat } from './shaders.js';
import { royal } from './royals.js';
import { rnd, pick, clock, tween, ease } from './clock.js';

const DR = 'https://cdn.jsdelivr.net/npm/three@0.167.0/examples/jsm/libs/draco/gltf/';
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DR));
const url = (n) => new URL(`models/${n}.glb`, import.meta.url).href;
export const props = {}; const clips = {}, tpl = {}, blue = new Map(); export const hitT = {};
export const COL = { w: { edge: 0x5aa8ff, rim: 0x3a62c8, magic: 0x6ab4ff, soul: 0xffd98a }, b: { edge: 0x49ff96, rim: 0x2c7a50, magic: 0x4dff8f, soul: 0x4dff8f } };

// Farbton einer Atlas-Textur verschieben, damit jede Seite eine klare Farbe hat
function recolor(tex, fn) {
  const im = tex.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), k = new T.Color(), h = {};
  for (let i = 0; i < d.data.length; i += 4) { k.setRGB(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255); k.getHSL(h); const r = fn(h.h * 360, h.s, h.l); if (r) { k.setHSL(r[0] / 360, r[1], r[2]); d.data[i] = k.r * 255; d.data[i + 1] = k.g * 255; d.data[i + 2] = k.b * 255; } }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = 4; return t;
}
const redToBlue = (h, s, l) => ((h < 12 || h > 335) && s > 0.35 ? [220, s * 0.95, l * 0.92] : null);
const greenToBlue = (h, s, l) => (h > 70 && h < 185 && s > 0.12 ? [222, Math.min(1, s * 1.15), l * 0.9] : null);
const allBlue = (h, s, l) => (s > 0.2 && l < 0.6 ? [224, s, l * 0.9] : null);
const grey = (h, s, l) => (h > 8 && h < 45 && l < 0.5 ? [38, 0.08, 0.5 + l * 0.6] : null);

const bones = (o) => { const b = {}; o.traverse((x) => { if (x.isBone) b[x.name] = x; }); return b; };

// Skinned Meshes mehrerer Figuren auf ein Skelett umhängen und je Material verschmelzen
function assemble(base, parts, extra) {
  const root = clone(base.scene), rm = []; let skel = null;
  root.traverse((o) => { if (o.isSkinnedMesh) { skel = skel || o.skeleton; rm.push(o); } else if (o.isMesh) rm.push(o); });
  rm.forEach((o) => o.removeFromParent());
  const bi = Object.fromEntries(skel.bones.map((b, i) => [b.name, i])), byMat = new Map();
  for (const { g, keep, tex } of parts) g.scene.traverse((o) => {
    if (!o.isMesh || (keep && !keep.test(o.name))) return;
    const q = o.geometry.clone(), n = q.attributes.position.count;
    if (o.isSkinnedMesh) { const map = o.skeleton.bones.map((b) => bi[b.name]), a = q.attributes.skinIndex, s = new Uint16Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) s[i * 4 + k] = map[a.getComponent(i, k)]; q.setAttribute('skinIndex', new T.BufferAttribute(s, 4)); const w = q.attributes.skinWeight, f = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) f[i * 4 + k] = w.getComponent(i, k); q.setAttribute('skinWeight', new T.BufferAttribute(f, 4)); } else {
      g.scene.updateMatrixWorld(true); q.applyMatrix4(o.matrixWorld);
      q.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bi[o.parent.name])), 4)); q.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    }
    const eye = /Eyes/.test(o.name), key = eye ? 'eye' : (tex || o.material.map).uuid;
    if (!byMat.has(key)) byMat.set(key, { eye, map: tex || o.material.map, l: [] }); byMat.get(key).l.push(q);
  });
  const add = (g, m, tag) => { const s = new T.SkinnedMesh(g, m); s.userData.tag = tag; s.boundingSphere = new T.Sphere(new T.Vector3(0, 1.1, 0), 2.6); root.add(s); s.bind(skel, new T.Matrix4()); };
  for (const e of byMat.values()) add(mergeGeometries(e.l), e.eye ? new T.MeshBasicMaterial({ color: new T.Color(0x49ff8f).multiplyScalar(4) }) : new T.MeshStandardMaterial({ map: e.map, roughness: 0.62, metalness: 0.08 }), e.eye ? 'eye' : 'tex');
  if (extra) { const r = royal(extra, bi); add(r.body, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12, side: T.DoubleSide }), 'cloth'); add(r.glow, new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(3, 3, 3) }), 'glow'); }
  return root;
}

const box = (w, h, d, x, y, z, r = 0.06) => { const g = new RoundedBoxGeometry(w, h, d, 2, r), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.sin(p.getX(i) * 9 + x * 31) * Math.cos(p.getY(i) * 8 + y * 17) * Math.sin(p.getZ(i) * 10 + z * 23); p.setXYZ(i, p.getX(i) * (1 + k * 0.05), p.getY(i) * (1 + k * 0.05), p.getZ(i) * (1 + k * 0.05)); } g.translate(x, y, z); return g; };
// Turm-Golem: ein wandelnder Burgturm aus Mauersteinen
function golem(base, side) {
  const root = clone(base.scene), rm = []; root.traverse((o) => { if (o.isMesh) rm.push(o); }); rm.forEach((o) => o.removeFromParent());
  root.updateMatrixWorld(true); const b = bones(root);
  const col = side === 'w' ? 0x8b93a3 : 0x57504f, glowC = new T.Color(side === 'w' ? 0x55a8ff : 0x3dff88).multiplyScalar(4);
  const M = new T.MeshStandardMaterial({ color: col, roughness: 0.9 }), G = new T.MeshBasicMaterial({ color: glowC });
  const put = (bone, gs, m = M) => { const o = new T.Mesh(mergeGeometries(gs), m); o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(new T.Vector3()); o.geometry.translate(-c.x, -c.y, -c.z); o.position.copy(c); o.userData.tag = m === M ? 'stone' : 'glow'; root.add(o); o.updateMatrixWorld(true); b[bone].attach(o); };
  const ring = (r, y, n, w, h, d, off = 0) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * Math.PI * 2, g = box(w, h, d, 0, 0, 0, 0.035); g.rotateY(a); g.translate(Math.sin(a) * r, y, Math.cos(a) * r); return g; });
  put('chest', [...ring(0.4, 0.86, 9, 0.3, 0.2, 0.26), ...ring(0.43, 1.07, 9, 0.32, 0.2, 0.26, 0.5), ...ring(0.4, 1.27, 9, 0.29, 0.18, 0.26), box(0.6, 0.6, 0.55, 0, 1.05, 0)]);
  put('hips', [...ring(0.3, 0.6, 7, 0.28, 0.2, 0.22), box(0.42, 0.24, 0.4, 0, 0.56, 0)]);
  put('head', [...ring(0.27, 1.5, 7, 0.26, 0.2, 0.2), ...ring(0.29, 1.69, 7, 0.27, 0.18, 0.2, 0.5), ...ring(0.36, 1.86, 8, 0.3, 0.14, 0.24), ...ring(0.38, 2.02, 6, 0.24, 0.2, 0.18), box(0.4, 0.5, 0.4, 0, 1.66, 0)]);
  put('head', [box(0.13, 0.055, 0.05, 0.12, 1.66, 0.4, 0.02).rotateY(0), box(0.13, 0.055, 0.05, -0.12, 1.66, 0.4, 0.02)], G);
  put('chest', [box(0.045, 0.3, 0.05, 0, 1.08, 0.57, 0.01), box(0.045, 0.17, 0.05, 0.08, 1.15, 0.57, 0.01).rotateZ(0.0), box(0.045, 0.17, 0.05, -0.08, 1.01, 0.57, 0.01), box(0.16, 0.04, 0.05, 0, 1.24, 0.56, 0.01)], G);
  for (const [s, q] of [['l', 1], ['r', -1]]) {
    put('upperarm' + s, [box(0.42, 0.4, 0.44, q * 0.4, 1.17, 0), box(0.26, 0.24, 0.26, q * 0.58, 1.11, 0)]);
    put('lowerarm' + s, [box(0.34, 0.34, 0.36, q * 0.74, 1.1, 0), box(0.12, 0.38, 0.4, q * 0.86, 1.1, 0)]); put('hand' + s, [box(0.36, 0.42, 0.44, q * 1.06, 1.08, 0, 0.09)]);
    put('upperleg' + s, [box(0.3, 0.32, 0.32, q * 0.2, 0.42, 0)]); put('foot' + s, [box(0.36, 0.22, 0.5, q * 0.21, 0.13, 0.05), box(0.26, 0.14, 0.28, q * 0.2, 0.26, 0)]);
  }
  return root;
}
function horse(g, side) {
  const root = clone(g.scene), l = [], eyes = []; let skel, parent;
  root.traverse((o) => { if (o.isSkinnedMesh) l.push(o); }); skel = l[0].skeleton; parent = l[0].parent;
  const dark = { Main: 0x241d22, Main_Dark: 0x0f0c10, Main_Light: 0x3a2c30, Hooves: 0x0d0a0a, Hair: 0x5a0f18, Muzzle: 0x161114 };
  const gs = l.map((o) => { const n = o.material.name, q = o.geometry.clone(), k = new T.Color(); if (side === 'b' && dark[n]) k.set(dark[n]); else k.copy(o.material.color); q.setAttribute('color', new T.BufferAttribute(new Float32Array(q.attributes.position.count * 3).map((_, i) => [k.r, k.g, k.b][i % 3]), 3)); if (/^Eye/.test(n) && side === 'b') { eyes.push(q); return null; } return q; }).filter(Boolean);
  l.forEach((o) => o.removeFromParent());
  const add = (geo, m, tag) => { const s = new T.SkinnedMesh(geo, m); s.userData.tag = tag; s.frustumCulled = false; parent.add(s); s.bind(skel, l[0].bindMatrix); };
  add(mergeGeometries(gs), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'tex');
  if (eyes.length) add(mergeGeometries(eyes), new T.MeshBasicMaterial({ color: new T.Color(0x49ff8f).multiplyScalar(4) }), 'eye');
  // Schabracke in der Farbe der Seite
  root.updateMatrixWorld(true); const b = bones(root), c = new T.Group();
  const cl = (r, len, c1, z, th) => { const m = new T.Mesh(new T.CylinderGeometry(r, r * 1.12, len, 24, 1, true, Math.PI / 2 - th, th * 2).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), new T.MeshStandardMaterial({ color: c1, roughness: 0.75, side: T.DoubleSide })); m.geometry.scale(0.92, 1.15, 1); m.position.set(0, 2.42, z); m.userData.tag = 'plain'; return m; };
  c.add(cl(0.86, 1.5, side === 'w' ? 0x1b3f9e : 0x5a0f18, 0.05, 1.7), cl(0.875, 0.1, 0xb08027, 0.82, 1.7), cl(0.875, 0.1, 0xb08027, -0.72, 1.7), cl(0.9, 0.55, 0x3b2416, 0.1, 1.0));
  root.add(c); c.updateMatrixWorld(true); [...c.children].forEach((m) => b.Torso2.attach(m)); c.removeFromParent();
  return root;
}

export async function loadFigures(progress) {
  const names = ['props', 'anims', 'Knight', 'Mage', 'Ranger', 'Rogue_Hooded', 'Redhead_Adventurer', 'Skeleton_Mage', 'Skeleton_Minion', 'Skeleton_Warrior', 'Horse', 'Horse_White']; let n = 0;
  const L = Object.fromEntries(await Promise.all(names.map(async (k) => { const get = (n) => loader.loadAsync(url(k)).catch((e) => { if (!n) throw e; return new Promise((r) => setTimeout(r, 700)).then(() => get(n - 1)); }); const g = await get(2); progress(++n / names.length); return [k, g]; })));
  for (const o of L.props.scene.children) props[o.name] = o;
  for (const a of L.anims.animations) clips[a.name] = a;
  const mapOf = (g) => { let t; g.scene.traverse((o) => { if (o.isMesh && o.material.map && !t) t = o.material.map; }); return t; };
  const kn = recolor(mapOf(L.Knight), redToBlue), rh = mapOf(L.Redhead_Adventurer);
  tpl.wp = assemble(L.Knight, [{ g: L.Rogue_Hooded, tex: recolor(mapOf(L.Rogue_Hooded), greenToBlue) }]);
  tpl.wn = assemble(L.Knight, [{ g: L.Knight, tex: kn }]);
  tpl.wb = assemble(L.Knight, [{ g: L.Mage, tex: recolor(mapOf(L.Mage), (h, s, l) => ((h < 10 || h > 330) && s > 0.35 ? [226, s * 0.8, l * 0.8] : null)) }]);
  tpl.wk = assemble(L.Knight, [{ g: L.Knight, keep: /Arm|Leg|Body/, tex: kn }, { g: L.Ranger, keep: /Head/, tex: recolor(mapOf(L.Ranger), grey) }], 'wk');
  tpl.wq = assemble(L.Knight, [{ g: L.Redhead_Adventurer, keep: /Head/ }, { g: L.Redhead_Adventurer, keep: /Arm|Leg/, tex: recolor(rh, allBlue) }], 'wq');
  tpl.bp = assemble(L.Knight, [{ g: L.Skeleton_Minion }]); tpl.bn = assemble(L.Knight, [{ g: L.Skeleton_Warrior }]); tpl.bb = assemble(L.Knight, [{ g: L.Skeleton_Mage }]);
  tpl.bk = assemble(L.Knight, [{ g: L.Skeleton_Warrior, keep: /^(?!.*(Helmet|Cloak)).*$/ }], 'bk'); tpl.bq = assemble(L.Knight, [{ g: L.Skeleton_Minion, keep: /Arm|Leg|Eyes|Head|Jaw/ }], 'bq');
  tpl.wr = golem(L.Knight, 'w'); tpl.br = golem(L.Knight, 'b');
  tpl.hw = horse(L.Horse_White, 'w'); tpl.hb = horse(L.Horse, 'b'); tpl.hclips = Object.fromEntries(L.Horse.animations.map((a) => [a.name, a]));
  const wb = new Map(); for (const k in props) if (k.startsWith('w_')) props[k].traverse((o) => { if (o.isMesh) { if (!wb.has(o.material)) wb.set(o.material, recolor(o.material.map, redToBlue)); blue.set(o.material, wb.get(o.material)); } });
  // Trefferzeitpunkt jedes Schlags = Moment der höchsten Handgeschwindigkeit
  const rig = clone(tpl.wp), mx = new T.AnimationMixer(rig), hb = bones(rig), p = new T.Vector3(), q = new T.Vector3();
  for (const c in clips) if (/Attack|Punch|Kick|Shoot|Throw/.test(c)) {
    mx.stopAllAction(); const a = mx.clipAction(clips[c]); a.reset().play(); let best = 0; const bone = /Kick/.test(c) ? hb.footr : hb.handslotr; mx.setTime(0); rig.updateMatrixWorld(true); bone.getWorldPosition(q);
    for (let t = 1 / 60; t < clips[c].duration; t += 1 / 60) { mx.setTime(t); rig.updateMatrixWorld(true); bone.getWorldPosition(p); const s = p.distanceTo(q); if (s > best) { best = s; hitT[c] = t + 0.03; } q.copy(p); }
  }
}

const GEAR = {
  wp: ['w_spear_A', 'w_shield_badge_color'], bp: ['w_Skeleton_Blade', 'w_Skeleton_Shield_Small_A'], wn: ['w_spear_A', 'w_shield_square_color'], bn: ['w_halberd', 'w_Skeleton_Shield_Large_B'],
  wb: ['w_staff_B', 'w_spellbook_open'], bb: ['w_Skeleton_Staff'], wk: ['w_sword_2handed_color'], bk: ['w_sword_E'], wq: ['w_wand'], bq: ['w_staff'], wr: [], br: [],
};
const SCALE = { p: 0.82, n: 0.72, b: 0.92, r: 1.08, q: 1.02, k: 1.08 };
const IDLE = { wp: ['Idle_A', 'Idle_B'], wb: ['Idle_B'], wk: ['Idle_B'], wq: ['Idle_B'], wr: ['Melee_Unarmed_Idle'], br: ['Melee_Unarmed_Idle'], bp: ['Skeletons_Idle'], bb: ['Skeletons_Idle'], bk: ['Idle_B'], bq: ['Idle_B'], wn: ['Idle_A'], bn: ['Idle_A'] };
const JW = [0.5, 0.45, 0.55], _q = new T.Quaternion(), _e = new T.Euler();
const upper = {}, HS = 0.42, _v = new T.Vector3();

export class Fig {
  constructor(color, type) {
    this.color = color; this.type = type; this.key = color + type; const C = COL[color];
    this.root = new T.Group(); this.u = { uDis: { value: 0 }, uFlash: { value: 0 }, uDead: { value: 0 }, uEdge: { value: new T.Color(C.edge) }, uRim: { value: new T.Color(C.rim).multiplyScalar(0.55) }, uFlashC: { value: new T.Color(1, 1, 1) }, uTime: { value: 0 } };
    this.body = clone(tpl[this.key]); this.b = bones(this.body); this.s = SCALE[type]; this.body.scale.setScalar(this.s);
    this.mixer = new T.AnimationMixer(this.body); this.act = null; this.h = 2.15 * this.s; this.y = 0;
    GEAR[this.key].forEach((n, i) => {
      const w = props[n].clone(true); w.position.set(0, 0, 0); this.b[i ? 'handslotl' : 'handslotr'].add(w);
      w.traverse((o) => { if (o.isMesh) { const bl = blue.get(o.material); o.userData.tag = 'tex'; if (color === 'w' && bl) { o.material = o.material.clone(); o.material.map = bl; } o.material.roughness = 0.42; o.material.metalness = 0.35; } });
      if (!i) { const bb = new T.Box3().setFromBufferAttribute(props[n].geometry.attributes.position); this.weapon = { o: w, tip: new T.Vector3(0, bb.max.y, 0), base: new T.Vector3(0, bb.max.y * 0.72, 0) }; } else this.shield = w;
    });
    if (type === 'n') {
      this.horse = clone(tpl['h' + color]); this.horse.scale.setScalar(HS); this.hm = new T.AnimationMixer(this.horse); this.root.add(this.horse);
      this.horse.updateMatrixWorld(true); this.body.position.set(0, 0.98, 0.02); this.root.add(this.body); this.root.updateMatrixWorld(true);
      bones(this.horse).Torso2.attach(this.body); this.h = 2.5; this.hplay('Idle', { start: rnd(3), speed: 0.5 }); this.riding = true;
    } else this.root.add(this.body);
    this.root.traverse((o) => {
      if (!o.isMesh) return; const t = o.userData.tag; o.castShadow = t !== 'glow' && t !== 'eye'; o.receiveShadow = o.castShadow;
      if (o.castShadow) { o.material = figMat(o.material, this.u, { local: o.parent === this.horse || t === 'plain' ? 0.4 : 1, stone: t === 'stone', cloth: t === 'cloth' }); }
      else { this.glows = this.glows || []; this.glows.push(o); }
    });
    // Federnder Oberkörper: Treffer drücken Rumpf und Kopf weg, dann schwingt er zurück
    this.jx = this.jz = this.vx = this.vz = this.lean = 0; this.soft = ['spine', 'chest', 'head'].map((n) => this.b[n]).filter(Boolean); this.raw = this.soft.map((b) => b.quaternion.clone());
    this.idle(true);
  }
  // Stoß in Weltrichtung d mit Stärke k
  jolt(d, k = 1) { const y = this.root.rotation.y, c = Math.cos(y), s = Math.sin(y), lx = d.x * c - d.z * s, lz = d.x * s + d.z * c, w = this.type === 'r' ? 0.5 : 1; this.vx += lz * k * 6 * w; this.vz -= lx * k * 6 * w; }
  // Kampfhaltung
  guard(fade = 0.22) { if (this.dead) return; if (this.riding) { this.play('Idle_A', { loop: true, fade, speed: 0.6 }); this.hplay('Idle', { speed: 0.6 }); } else this.play({ p: 'Melee_Unarmed_Idle', k: 'Melee_2H_Idle', r: 'Melee_Unarmed_Idle', b: 'Idle_A', q: 'Idle_B', n: 'Idle_A' }[this.type], { loop: true, fade, speed: 0.7 }); }
  clip(n) {
    if (!this.riding) return clips[n];
    return upper[n] || (upper[n] = new T.AnimationClip(n, clips[n].duration, [...clips[n].tracks.filter((t) => /^(spine|chest|head|upperarm|lowerarm|wrist|hand)/.test(t.name)), ...clips.Sit_Chair_Idle.tracks.filter((t) => /^(root|hips|upperleg|lowerleg|foot|toes)/.test(t.name))]));
  }
  play(n, { loop = false, fade = 0.15, speed = 1, start = 0 } = {}) {
    const a = this.mixer.clipAction(this.clip(n)); a.reset(); a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed; a.time = start; a.setEffectiveWeight(1);
    if (this.act && this.act !== a) a.crossFadeFrom(this.act, fade, false); a.play(); this.act = a; this.cur = n; return a.getClip().duration / speed;
  }
  hplay(n, { loop = true, fade = 0.2, speed = 1, start = 0 } = {}) { const a = this.hm.clipAction(tpl.hclips[n]); a.reset(); a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed; a.time = start; a.setEffectiveWeight(1); if (this.hact && this.hact !== a) a.crossFadeFrom(this.hact, fade, false); a.play(); this.hact = a; }
  idle(rand) { if (this.dead) return; const n = pick(IDLE[this.key]); this.play(n, { loop: true, fade: 0.3, speed: rnd(0.4, 0.52) * (this.type === 'r' ? 0.7 : 1), start: rand ? rnd(1) : 0 }); if (this.riding) this.hplay('Idle', { start: rnd(3), speed: 0.5 }); }
  step(dt) {
    this.u.uTime.value = clock.now; this.soft.forEach((b, i) => b.quaternion.copy(this.raw[i])); this.mixer.update(this.frozen ? 0 : dt); this.soft.forEach((b, i) => this.raw[i].copy(b.quaternion));
    if (this.jx || this.jz || this.vx || this.vz || this.lean) { const h = Math.min(dt, 0.04); this.vx += (-95 * this.jx - 10 * this.vx) * h; this.vz += (-95 * this.jz - 10 * this.vz) * h; this.jx = Math.max(-0.8, Math.min(0.8, this.jx + this.vx * h)); this.jz = Math.max(-0.7, Math.min(0.7, this.jz + this.vz * h)); this.soft.forEach((b, i) => b.quaternion.premultiply(_q.setFromEuler(_e.set((this.jx + this.lean) * JW[i], 0, this.jz * JW[i])))); }
    if (this.hm) this.hm.update(dt);
    if (this.riding) for (const [n, s] of [['upperlegl', 1], ['upperlegr', -1]]) this.b[n].rotateOnWorldAxis(_v.set(0, 0, 1), 0), this.b[n].quaternion.premultiply(SPREAD[s]);
  }
  head(o = new T.Vector3()) { return this.b.head.getWorldPosition(o).add(_v.set(0, 0.42 * this.s, 0)); }
  chest(o = new T.Vector3()) { return this.b.chest.getWorldPosition(o); }
  hand(o = new T.Vector3(), l) { return this.b[l ? 'handslotl' : 'handslotr'].getWorldPosition(o); }
  tip(o = new T.Vector3()) { return this.weapon ? this.weapon.o.localToWorld(o.copy(this.weapon.tip)) : this.hand(o); }
  edge() { return this.weapon ? [this.weapon.o.localToWorld(this.weapon.base.clone()), this.weapon.o.localToWorld(this.weapon.tip.clone())] : [this.chest(), this.hand()]; }
  flash(col = 0xffffff, a = 1.4, d = 0.25) { this.u.uFlashC.value.set(col); tween(d, (t) => { this.u.uFlash.value = a * (1 - t); }, ease.lin); }
  dissolve(d = 1.4) { (this.glows || []).forEach((g) => { g.visible = false; }); return tween(d, (t) => { this.u.uDis.value = t * 1.05; if (t > 0.5) this.root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }, ease.lin); }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { if (o.isMesh) o.material.dispose(); }); }
}
const SPREAD = { 1: new T.Quaternion().setFromEuler(new T.Euler(0, 0, 0.55)), '-1': new T.Quaternion().setFromEuler(new T.Euler(0, 0, -0.55)) };
