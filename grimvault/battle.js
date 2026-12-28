// Kampfregie: jede Szene besteht aus Einstellungen (shot) und Aktionen auf simulierter Zeit.
// Koordinaten im Kampfraum: a = entlang der Angriffsachse, b = zur Kameraseite, h = Höhe.
import * as T from 'three';
import { clock, tween, wait, ease, rnd, pick } from './clock.js';
import { hitT, COL, props } from './figures.js';
import { snd } from './sound.js';
import { kit, DUEL } from './duels.js';

const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V3(0, 1, 0);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const val = (x) => (typeof x === 'function' ? x() : x);

const KEY = 34, RIM = 11;
export class Director {
  constructor(camera) { this.cam = camera; this.on = false; this.look = V3(); this.t = 0; this.n = 0; }
  shot(s) { if (this.mute) return; this.s = { d: 2, fov: 38, dof: 0.011, hand: 1, e: ease.io, ...s }; this.t = 0; this.on = true; this.n++; this.step(0); }
  step(dt) {
    const s = this.s; if (!s) return; this.t += dt; const k = s.e(Math.min(1, this.t / s.d)), c = this.cam;
    const p = val(s.p).clone(); if (s.p2) p.lerp(val(s.p2), k); if (s.orbit) { const m = val(s.l); p.sub(m).applyAxisAngle(UP, s.orbit * k).add(m); }
    const l = val(s.l).clone(); if (s.l2) l.lerp(val(s.l2), k);
    const q = clock.real, h = 0.018 * s.hand; p.x += Math.sin(q * 1.3) * h + Math.sin(q * 2.9) * h * 0.5; p.y += Math.sin(q * 1.7 + 2) * h; l.y += Math.sin(q * 1.1 + 4) * h;
    p.y = Math.max(0.16, p.y); c.position.copy(p); c.up.set(Math.sin(s.roll || 0), Math.cos(s.roll || 0), 0); c.lookAt(l); c.up.copy(UP); this.look.copy(l);
    const f = s.fov + ((s.fov2 ?? s.fov) - s.fov) * k, asp = c.aspect < 1 ? 1.35 : 1; if (Math.abs(c.fov - f * asp) > 1e-3) { c.fov = f * asp; c.updateProjectionMatrix(); }
    this.focus = p.distanceTo(s.focus ? val(s.focus) : l); this.dof = s.dof;
  }
}

export class Battle {
  constructor(ctx) { Object.assign(this, ctx); this.key = new T.SpotLight(0xfff0dc, 0, 16, 0.75, 0.8, 1.6); this.rim = new T.PointLight(0x88aaff, 0, 9, 1.6); this.scene.add(this.key, this.key.target, this.rim); this.key.position.y = -40; this.rim.position.y = -40; }

  // ---------- Bewegung ----------
  async turn(F, yaw, d = 0.22) { const y0 = F.root.rotation.y; let q = (yaw - y0) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; if (Math.abs(q) < 0.03) return; await tween(d * Math.min(1.6, 0.6 + Math.abs(q)), (t) => { F.root.rotation.y = y0 + q * t; }); }
  async walk(F, to, { run = false, turn = true, keep = false, speed } = {}) {
    const a = F.root.position.clone(), d = a.distanceTo(to); if (d < 0.05) return; if (turn) await this.turn(F, yawTo(a, to));
    const v = speed || ({ p: 3, b: 2.9, q: 3.4, k: 2.7, r: 2.6, n: 6 }[F.type] * (run || d > 6 ? 1.75 : 1)); const T0 = d / v;
    if (F.type === 'n') F.hplay(v > 4 ? 'Gallop' : 'Walk', { speed: v / 6.5 }); else if (F.key === 'bq') F.play('Idle_B', { loop: true }); else F.play(run || d > 6 ? (F.type === 'r' ? 'Walking_B' : 'Running_A') : F.color === 'b' && F.type !== 'r' ? 'Skeletons_Walking' : F.type === 'r' ? 'Walking_C' : 'Walking_A', { loop: true, speed: F.type === 'r' ? 1.15 : F.color === 'b' && F.type !== 'k' ? 1.5 : 1.15 });
    let n = 0; const gap = F.type === 'n' ? 0.75 : F.type === 'r' ? 1.15 : 0.85;
    await tween(T0, (t) => {
      F.root.position.lerpVectors(a, to, t); const s = t * d; if (F.key === 'bq') { F.root.position.y = Math.sin(Math.PI * Math.min(1, t * 1.02)) * 0.22; if (Math.random() < 0.3) this.fx.burst(F.root.position.clone().setY(0.1), { n: 1, smoke: 1, col: 0x1f5a3a, size: 0.8, spd: 0.4, life: 1.2, a: 0.3, r: 0.3 }); }
      if (s > (n + 0.5) * gap) { n++; if (F.type === 'r') { snd.play('stone', 0.7, 0.6); snd.play('thud', 0.7, 0.7); this.fx.shake(this.dir.on ? 0.16 : 0.05); this.fx.dust(F.root.position, 5, 0.8); } else if (F.key !== 'bq') { snd.play('step', F.type === 'n' ? 0.6 : 0.32, F.type === 'n' ? 0.75 : F.color === 'b' ? 1.25 : 1); if (F.type === 'n') this.fx.dust(F.root.position, 3, 0.7); } }
    }, ease.lin);
    F.root.position.copy(to); if (!keep) F.idle();
  }
  async leap(F, to, { h = 1.7, d = 0.95 } = {}) {
    const a = F.root.position.clone(); await this.turn(F, yawTo(a, to)); if (F.type === 'n') F.hplay('Gallop_Jump', { loop: false, speed: 1.46 / d }); else F.play('Jump_Full_Short', { speed: 1.17 / d }); snd.whoosh();
    await tween(d, (t) => { F.root.position.lerpVectors(a, to, t); F.root.position.y = Math.sin(Math.PI * t) * h; }, ease.lin); F.root.position.copy(to); snd.play('step', 0.8, 0.7); this.fx.dust(to, 10, 0.9); F.idle();
  }
  async move(F, to) { if (F.type === 'n') await this.leap(F, to, { d: 0.55 + F.root.position.distanceTo(to) * 0.1 }); else await this.walk(F, to); await this.turn(F, F.color === 'w' ? Math.PI : 0); }

  // ---------- Bausteine ----------
  slow(s, d) { const e = ++this.sl || (this.sl = 1); clock.scale = s; const t0 = clock.real; const f = () => { if (this.sl === e && clock.real - t0 >= d) { clock.scale = 1; stop(); } }; const stop = this.fx.stream(f); }
  punch(a) { tween(0.35, (t) => { this.post.f.punch.value = a * (1 - t); }); }
  async strike(F, clip, onHit, { speed = 1, heavy, trail = true } = {}) {
    const d = F.play(clip, { speed, fade: 0.1 }), h = (hitT[clip] || 0.5) / speed; if (F.riding && clip === 'Melee_1H_Attack_Stab') F.play(clip, { speed, fade: 0.1 });
    if (trail && F.weapon) this.fx.trail(() => F.edge(), COL[F.color].magic);
    await wait(Math.max(0.01, h - 0.14)); snd.swoosh(heavy); await wait(0.14); onHit && onHit(); await wait(0.1); this.fx.trail(null); return d - h - 0.1;
  }
  impact(V, dir, { heavy = 0, col } = {}) {
    const p = V.chest().add(V3(0, 0.1, 0)).addScaledVector(dir, -0.3 * V.s); V.flash(col || 0xffe2c0, 0.55, 0.18);
    if (V.type === 'r') { this.fx.burst(p, { n: 40, dir: dir.clone().multiplyScalar(-1), spd: 5, col: 0xa9a49a, glow: 0.8, size: 0.13, grav: 11, life: 1, floor: 1 }); this.fx.dust(p, 8, 0.9); snd.play('stone', 0.9, 0.8); } else if (V.color === 'b') { this.fx.burst(p, { n: 46, dir, spd: 5, col: 0xe8dcc0, glow: 1.1, size: 0.09, grav: 11, life: 1, floor: 1 }); snd.play('bone', 0.9, 0.8); snd.play('punch', 0.8); } else { this.fx.sparks(p, dir, 0xffc777, 30); this.fx.burst(p, { n: 24, dir, spd: 3, col: 0x6fb0ff, size: 0.14, life: 0.7 }); snd.play('punch', 0.9); }
    snd.boom(0.3 + heavy * 0.4); this.fx.shake(0.22 + heavy * 0.35); this.punch(0.5 + heavy * 0.7);
  }
  clash(A, V) { const p = A.tip().lerp(V.chest(), 0.55); this.fx.sparks(p, this.f.clone().multiplyScalar(-0.4).add(V3(0, 0.6, 0)), 0xffd28a, 46); this.fx.flashLight(p, 0xffd9a0, 9, 0.2); snd.play('metal', 0.85); this.fx.shake(0.18); this.punch(0.35); }
  bonesFly(V, n = 7, pow = 4) { for (let i = 0; i < n; i++) { const o = props[pick(['h_bone_A', 'h_bone_B', 'h_bone_C'])].clone(true); o.scale.setScalar(rnd(0.35, 0.6)); o.position.copy(V.chest()).add(V3(rnd(-0.3, 0.3), rnd(-0.3, 0.4), rnd(-0.3, 0.3))); this.scene.add(o); this.fx.fling(o, V3(rnd(-1, 1), rnd(0.8, 1.7), rnd(-1, 1)).multiplyScalar(pow).addScaledVector(this.f, pow * 0.6), { r: 0.08, life: rnd(2, 3) }); } }

  // ---------- Tode ----------
  async die(V, { kind = 'hit', back = 0.8 } = {}) {
    const C = COL[V.color], f = this.f, p0 = V.root.position.clone(); V.dead = true; V.lean = 0;
    if (V.type === 'r') { // Golem zerfällt in seine Steine
      const parts = []; V.root.traverse((o) => { if (o.isMesh) parts.push(o); }); snd.play('stone', 1, 0.55); snd.boom(0.8); this.fx.shake(0.6); this.fx.dust(p0.clone().setY(0.8), 26, 1.7); this.fx.burst(V.chest(), { n: 90, spd: 6, col: V.color === 'w' ? 0x66b4ff : 0x3dff88, size: 0.13, life: 1.1, grav: 4 });
      for (const o of parts) { this.scene.attach(o); const c = o.position.clone().sub(p0).setY(0).normalize(); this.fx.fling(o, c.multiplyScalar(rnd(1, 3.2)).add(V3(0, rnd(1.5, 5), 0)).addScaledVector(f, rnd(1, 3.5)), { r: 0.16, life: rnd(2.4, 3.6), spin: 5 }); this.fx.debris.at(-1).hit = () => snd.play('stone', 0.4, rnd(0.7, 1)); }
      await wait(1.5); return;
    }
    if (kind === 'ash') { V.play('Hit_B', { speed: 0.6 }); snd.dissolve(); this.fx.souls(V.chest(), C.soul, 70); await V.dissolve(1.3); return; }
    if (kind === 'squash') { await tween(0.12, (t) => { V.root.scale.set(1 + t * 0.55, 1 - t * 0.9, 1 + t * 0.55); }, ease.lin); if (V.color === 'b') this.bonesFly(V, 8, 3); await wait(0.9); snd.dissolve(); this.fx.souls(p0.clone().setY(0.3), C.soul); await V.dissolve(1); return; }
    if (V.riding) { // Reiter wird vom Pferd geworfen
      this.scene.attach(V.body); V.riding = false; V.act = null; V.play('Death_A', { speed: 0.9 }); const a = V.body.position.clone(), b = p0.clone().addScaledVector(f, 1.7).addScaledVector(this.r, 0.5), q0 = V.body.quaternion.clone(), q1 = new T.Quaternion().setFromAxisAngle(UP, V.root.rotation.y); V.hplay('Death', { loop: false, speed: 0.9 });
      this.thrown = V.body; snd.play('thud', 0.9, 0.7); tween(0.62, (t) => { V.body.position.lerpVectors(a, b, t); V.body.position.y = a.y * (1 - t * t) + Math.sin(Math.PI * t) * 0.7; V.body.quaternion.slerpQuaternions(q0, q1, t); }, ease.lin).then(() => { snd.play('thud', 1, 0.8); this.fx.dust(b, 12, 1); if (V.color === 'b') this.bonesFly(V, 6, 3); });
      await wait(1.35); snd.dissolve(); this.fx.souls(p0.clone().setY(0.6), C.soul, 60); await V.dissolve(1.2); V.body.removeFromParent(); return;
    }
    const sk = V.color === 'b'; V.play(sk && kind !== 'fling' ? 'Skeletons_Death' : pick(['Death_A', 'Death_B']), { speed: sk ? 1.25 : 1.1 });
    if (sk) this.bonesFly(V, 8, kind === 'fling' ? 5 : 3.2);
    if (kind === 'fling') { const a = p0.clone(), b = p0.clone().addScaledVector(f, 2.6).addScaledVector(this.r, 0.7); tween(0.6, (t) => { V.root.position.lerpVectors(a, b, t); V.root.position.y = Math.sin(Math.PI * t) * 1.25; }, ease.lin).then(() => { snd.play('thud', 1, 0.8); this.fx.dust(b, 14, 1); }); } else tween(0.45, (t) => { V.root.position.copy(p0).addScaledVector(f, back * t); }, ease.out).then(() => snd.play('thud', 0.6));
    await wait(1.45); snd.dissolve(); this.fx.souls(V.root.position.clone().setY(0.4), C.soul, 55); await V.dissolve(1.25);
  }

  // ---------- Verteidigung vor dem Todesstoß ----------
  async defend(A, V, clip) {
    const { f } = this, back = V.root.position.clone();
    const slide = (k) => tween(0.3, (t) => { V.root.position.copy(back).addScaledVector(f, k * Math.sin(t * Math.PI / 2)); }, ease.out);
    if (V.type === 'b' || V.type === 'q') {
      const c = COL[V.color].magic, B = this.fx.bubble(V.root.position.clone().setY(1.05), c, 1.25); V.play('Ranged_Magic_Raise', { speed: 1.4 }); snd.charge(0.5, V.color === 'b'); await wait(0.45);
      const r = this.strike(A, clip, () => { B.hit(); this.fx.burst(A.tip(), { n: 40, col: c, spd: 4, life: 0.6 }); snd.play('glass', 0.6, 1.2); snd.zap(); this.fx.shake(0.2); this.punch(0.4); }); await wait((hitT[clip] || 0.5) + 0.35);
      this.shotClose(V, 0.8); await wait(0.45); const r2 = this.strike(A, clip, () => { B.end(true); snd.play('glass', 1, 0.8); this.fx.shake(0.4); this.punch(0.8); V.play('Hit_B'); slide(0.3); }, { speed: 1.25 }); await r2; await r;
    } else if (V.type === 'r') {
      await this.strike(A, clip, () => { const p = A.tip(); this.fx.sparks(p, f.clone().multiplyScalar(-1), 0xffd28a, 50); snd.play('metal', 0.7, 1.4); snd.play('stone', 0.5, 1.3); this.fx.shake(0.12); });
      this.shotClose(V, 1, true); V.play('Melee_Unarmed_Attack_Punch_A', { speed: 0.8 }); await wait(0.3); this.shotSide(1); const h = A.root.position.clone(); if (!A.riding) A.play('Dodge_Backward'); await tween(0.35, (t) => { A.root.position.copy(h).addScaledVector(f, -0.8 * Math.sin(Math.PI * Math.min(1, t))); }); snd.swoosh(1); this.fx.shake(0.15); A.root.position.copy(h);
    } else if (V.type === 'n') {
      V.hplay('Attack_Kick', { loop: false, speed: 1 }); snd.play('step', 0.6); await this.strike(A, clip, () => { this.clash(A, V); slide(0.25); }); V.hplay('Idle');
    } else {
      V.play('Melee_Blocking', { loop: true }); await wait(0.2); await this.strike(A, clip, () => { this.clash(A, V); V.play('Melee_Block_Hit'); slide(0.35); });
      // Gegenangriff
      if (V.type === 'k' || Math.random() < 0.5) { this.shotOver(V, A); const c2 = V.type === 'k' ? 'Melee_2H_Attack_Slice' : 'Melee_1H_Attack_Slice_Diagonal'; const h = A.root.position.clone(); await this.strike(V, c2, () => { if (A.type === 'k' || A.type === 'p') { A.play('Melee_Block_Hit'); this.fx.sparks(V.tip(), V3(0, 0.6, 0), 0xffd28a, 40); snd.play('metal', 0.9); this.fx.shake(0.18); this.punch(0.35); } else if (A.type === 'r') { this.fx.sparks(V.tip(), V3(0, 0.6, 0), 0xffd28a, 40); snd.play('stone', 0.6, 1.3); } }); A.root.position.copy(h); }
    }
    V.root.position.copy(back);
  }

  // ---------- Einstellungen ----------
  P(a, b, h) { return this.M.clone().addScaledVector(this.f, a).addScaledVector(this.r, b).setY(h); }
  shotClose(F, d = 1.4, low) { const s = F === this.A ? 1 : -1, H = () => F.head(); const p = () => H().addScaledVector(this.f, s * 1.35).addScaledVector(this.r, 1.75).add(V3(0, low ? -0.9 : -0.05, 0)); this.dir.shot({ p, p2: () => p().addScaledVector(this.f, -s * 0.35), l: H, d, fov: F.type === 'r' || F.riding ? 44 : 39, dof: 0.016, roll: rnd(-0.05, 0.05), e: ease.lin }); }
  shotSide(d = 2, dist = 5.2) { this.dir.shot({ p: this.P(-0.5, dist, 1.25), p2: this.P(0.5, dist - 0.6, 1.1), l: this.P(0, 0, 1.0), d, fov: 36, dof: 0.008 }); }
  shotOver(F, G, d = 1.6) { const s = F === this.A ? -1 : 1; const p = () => F.root.position.clone().addScaledVector(this.f, s * (F.riding ? 2.9 : F.type === 'r' ? 2.5 : 1.9)).addScaledVector(this.r, F.riding || F.type === 'r' ? 1.6 : 1.05).setY(F.root.position.y + F.h * 0.95 + 0.1); this.dir.shot({ p, p2: () => p().addScaledVector(this.r, -0.3), l: () => G.chest().add(V3(0, 0.25, 0)), d, fov: 40, dof: 0.01, focus: () => G.chest() }); }
  shotLow(F, d = 1.8, side = 1) { const s = F.riding ? 1.45 : 1, y = F.root.rotation.y, w = V3(Math.sin(y), 0, Math.cos(y)); const c = F.root.position.clone(); this.dir.shot({ p: c.clone().addScaledVector(w, s * 2.4).addScaledVector(this.r, 1.3 * side).setY(0.25), p2: c.clone().addScaledVector(w, s * 2.0).addScaledVector(this.r, 1.7 * side).setY(0.4), l: () => F.head().add(V3(0, -0.2, 0)), d, fov: 48, dof: 0.01, roll: 0.06 * side }); }
  bullet(F, d = 1.7) { const c = F.chest().setY(1); this.dir.shot({ p: this.P(1.6, 3.4, 0.9), l: () => c, orbit: 1.5, d, fov: 36, dof: 0.01, e: ease.lin }); }

  stage(A, V, reach, ring) {
    const pa = A.root.position, pv = V.root.position; this.A = A; this.V = V;
    const f = this.f = V3().subVectors(pv, pa).setY(0).normalize(); this.S = pv.clone().addScaledVector(f, -Math.min(reach, pa.distanceTo(pv))); this.M = this.S.clone().lerp(pv, 0.5); const r = V3(f.z, 0, -f.x);
    // Kameraseite: dorthin, wo weniger Figuren im Weg stehen
    let sc = 0; for (const F of this.figs.values()) { if (F === A || F === V) continue; const q = F.root.position.clone().sub(this.M), d = q.length(), b = q.dot(r); if (d < 6.5 && Math.abs(b) > 0.4) sc += Math.sign(b) * (1.4 - d / 6.5); } sc -= r.z * 0.25;
    this.r = sc > 0 ? r.negate() : r; this.M.y = 0;
    this.rim.color.set(COL[A.color].magic); this.light(); tween(0.4, (t) => { this.key.intensity = KEY * t; this.rim.intensity = RIM * t; });
    // Umstehende machen Platz
    this.moved = []; if (!ring) for (const F of this.figs.values()) { if (F === A || F === V) continue; const q = F.root.position.clone().sub(this.S).setY(0), d = q.length(); if (d < 1.25) { if (d < 0.1) q.copy(this.r).negate(); const h = F.root.position.clone(), to = h.clone().addScaledVector(q.normalize(), 1.35 - d); this.moved.push([F, h]); tween(0.4, (t) => F.root.position.lerpVectors(h, to, t)); } }
  }
  light() { this.key.position.copy(this.P(-0.6, 4.6, 4.6)); this.key.target.position.copy(this.M).setY(1); this.rim.position.copy(this.P(0.4, -3, 3)); }
  // Verdeckende Zuschauer ausblenden, bleibt je Einstellung bestehen
  occlude() {
    const c = this.dir.cam.position, l = this.dir.look, d = l.clone().sub(c), L = d.length(); d.divideScalar(L); const nw = this.hn !== this.dir.n; this.hn = this.dir.n; const q = V3();
    for (const F of this.figs.values()) { if (F === this.A || F === this.V) { F.root.visible = !F.gone; continue; } if (this.trk && this.figs.has('A') && [this.A, this.V].some((G) => G && Math.hypot(G.root.position.x - F.root.position.x, G.root.position.z - F.root.position.z) < 1.15)) { F.root.visible = false; this.hn = this.dir.n; continue; } if (nw) F.root.visible = true; if (!F.root.visible) continue; q.copy(F.root.position).setY(F.h * 0.5).sub(c); const a = q.dot(d), w = Math.sqrt(Math.max(0, q.lengthSq() - a * a)); if ((a > -0.5 && a < L - 0.6 && w < 0.95 + a * 0.12) || q.length() < 1.9) F.root.visible = false; }
  }

  // ---------- Angriffe ----------
  async fight(A, V, dest, { crit = false, short = false } = {}) {
    const ranged = A.type === 'b' || A.type === 'q', cine = !this.flat;
    this.stage(A, V, ranged ? 5 : A.type === 'r' ? 1.95 : A.type === 'n' ? 99 : 1.7, cine && !short); if (cine) { snd.drums(true); this.hud.cine(true); tween(0.3, (t) => { this.post.f.cine.value = t; }); }
    this.dir.mute = !cine;
    this.turn(V, yawTo(V.root.position, A.root.position)); this.hall.pulse = 1;
    if (cine && !short && DUEL[A.type + V.type]) await this.duel(A, V, crit); else await this['atk_' + A.type](A, V, crit, short || !cine); this.dir.mute = false;
    if (cine && !short) { this.shotLow(A, 1.5); A.play(A.color === 'b' && !A.riding && A.type !== 'r' ? 'Skeletons_Taunt' : 'Cheering', { speed: 1.1 }); await wait(1.15); }
    for (const [F, h] of this.moved) { const a = F.root.position.clone(); const y = F.root.rotation.y, q = Math.atan2(Math.sin((F.color === 'w' ? Math.PI : 0) - y), Math.cos((F.color === 'w' ? Math.PI : 0) - y)), m = a.distanceTo(h) > 0.5; if (m && F.riding) F.hplay('Walk'); else if (m && F.key !== 'bq') F.play('Walking_A', { loop: true, speed: 1.2 }); tween(0.8, (t) => { F.root.position.lerpVectors(a, h, t); F.root.rotation.y = y + q * t; }).then(() => { if (m) F.idle(); }); }
    tween(0.6, (t) => { this.key.intensity = KEY * (1 - t); this.rim.intensity = RIM * (1 - t); this.post.f.cine.value = cine ? 1 - t : 0; });
    if (cine) { snd.drums(false); this.hud.cine(false); this.back(); } this.A = this.V = null; for (const F of this.figs.values()) F.root.visible = true;
    await this.walk(A, dest); await this.turn(A, A.color === 'w' ? Math.PI : 0);
  }
  async intro(A, V, run) {
    this.dir.shot({ p: () => A.root.position.clone().addScaledVector(this.f, -2.6).addScaledVector(this.r, 1.4).setY(A.h * 0.8), l: () => V.chest(), d: 2, fov: 44, dof: 0.008, focus: () => A.chest() });
    if (A.color === 'w') snd.play('draw', 0.6); await this.walk(A, this.S, { run }); if (!A.riding) A.play(A.type === 'r' ? 'Melee_Unarmed_Idle' : A.type === 'k' ? 'Melee_2H_Idle' : 'Idle_A', { loop: true });
  }
  async atk_p(A, V, crit, short) {
    await this.intro(A, V, true); const c1 = A.color === 'w' ? 'Melee_1H_Attack_Stab' : 'Melee_1H_Attack_Slice_Diagonal';
    if (!short) { this.shotClose(V, 1.2); if (V.color === 'b' && !V.riding && V.type !== 'r') V.play('Skeletons_Taunt', { speed: 1.3 }); await wait(0.75); this.shotSide(2.4, 4.6); await this.defend(A, V, c1); this.shotClose(A, 0.8); await wait(0.5); }
    const jump = Math.random() < 0.55; if (crit && !short) this.bullet(V, 2); else this.shotSide(1.6, 4); if (!short) this.slow(0.45, 0.9);
    await this.strike(A, jump ? 'Melee_1H_Attack_Jump_Chop' : A.color === 'w' ? 'Melee_1H_Attack_Stab' : 'Melee_1H_Attack_Chop', () => { this.impact(V, this.f, { heavy: 0.4 }); if (!short) this.slow(0.22, crit ? 1.2 : 0.6); }, { heavy: 1 });
    await this.after(V, short);
  }
  async after(V, short, o) { const d = this.die(V, o); if (!short) { await wait(0.55); this.dir.shot({ p: this.P(0.6, 4, 0.7), p2: this.P(0.9, 3.7, 1.9), l: V.root.position.clone().addScaledVector(this.f, 0.6).setY(0.55), d: 2.4, fov: 42, dof: 0.008 }); } await d; }
  async atk_k(A, V, crit, short) {
    await this.intro(A, V); if (!short) { this.shotClose(A, 1.2, true); snd.horn(A.color === 'b'); await wait(0.9); this.shotSide(2.6, 5); await this.defend(A, V, 'Melee_2H_Attack_Slice'); }
    if (crit && !short) this.bullet(V, 2.4); else this.shotSide(2, 4.4); if (!short) this.slow(0.6, 1);
    await this.strike(A, crit ? 'Melee_2H_Attack_Spin' : 'Melee_2H_Attack_Chop', () => { this.impact(V, this.f, { heavy: 1 }); this.fx.ring(V.root.position, COL[A.color].magic, 6); if (!short) this.slow(0.2, 0.8); }, { heavy: 1 });
    await this.after(V, short, { back: 1.2 });
  }
  async atk_n(A, V, crit, short) {
    const pa = A.root.position.clone(), pv = V.root.position.clone(); await this.turn(A, yawTo(pa, pv));
    if (!short) { this.M.copy(pa); this.light(); this.shotClose(A, 1.3, true); A.hplay('Idle_HitReact2', { loop: false }); snd.horn(A.color === 'b'); A.play('Melee_1H_Attack_Slice_Diagonal', { speed: 0.7 }); this.fx.dust(pa, 10); await wait(1); this.M.copy(pv); this.shotOver(V, A, 1.4); if (V.type !== 'r' && !V.riding) V.play(V.type === 'b' || V.type === 'q' ? 'Ranged_Magic_Raise' : 'Melee_Blocking', { loop: false }); await wait(0.35); }
    this.M.copy(pv); this.light(); const hit = pv.clone().addScaledVector(this.f, -1.5), d = pa.distanceTo(hit), dur = Math.max(0.6, d / 5.2); if (!short) this.slow(0.55, dur * 1.3);
    A.hplay('Gallop', { speed: 1 }); const clip = 'Melee_1H_Attack_Stab'; wait(Math.max(0, dur - hitT[clip])).then(() => { A.play(clip, { fade: 0.1 }); this.fx.trail(() => A.edge(), COL[A.color].magic); });
    let n = 0; await tween(dur, (t) => { A.root.position.lerpVectors(pa, hit, t); A.root.position.y = Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.9; if (t * dur > n * 0.16) { n++; snd.play('step', 0.7, 0.7); this.fx.dust(A.root.position, 3, 0.9); } if (!short && t > 0.62 && !this.cutN) { this.cutN = 1; this.dir.shot({ p: this.P(0.4, 5.3, 0.6), p2: this.P(0.7, 4.8, 0.8), l: this.P(-0.3, 0, 1.45), d: 1.4, fov: 42, dof: 0.007, roll: -0.07 }); } }, ease.lin); this.cutN = 0;
    this.fx.trail(null); snd.play('metal', 0.7); this.impact(V, this.f, { heavy: 0.9 }); if (!short) this.slow(0.2, crit ? 1.1 : 0.7);
    const dead = this.die(V, { kind: V.riding || V.type === 'r' ? 'hit' : 'fling' }); const e = pv.clone(); await tween(0.5, (t) => { A.root.position.lerpVectors(hit, e, t); A.root.position.y = 0; }, ease.out); A.idle();
    if (!short) { this.dir.shot({ p: this.P(0.6, 6.2, 0.6), p2: this.P(1.4, 5.7, 1.3), l: pv.clone().addScaledVector(this.f, 1.1).setY(1.25), d: 2.4, fov: 42, dof: 0.007 }); } await dead;
  }
  async atk_b(A, V, crit, short) {
    const dark = A.color === 'b', c = COL[A.color].magic, H = () => A.tip(); if (A.root.position.distanceTo(V.root.position) > 5.3) await this.intro(A, V); else await this.turn(A, yawTo(A.root.position, V.root.position));
    this.S = A.root.position.clone(); this.M = this.S.clone().lerp(V.root.position, 0.5).setY(0);
    const cir = this.fx.magicCircle(A.root.position, c, 2.8); if (!short) this.shotLow(A, 2.2); snd.charge(1.4, dark); A.play('Ranged_Magic_Raise', { speed: 1.35 }); await wait(0.4);
    const orb = this.fx.orb(c, 0.2); orb.o.scale.setScalar(0.1); const hold = this.fx.stream(() => orb.o.position.copy(H()).add(V3(0, 0.25, 0))); await tween(short ? 0.5 : 0.95, (t) => orb.o.scale.setScalar(0.1 + t * 1.25), ease.lin);
    if (!short) { this.shotClose(V, 1); if (V.type === 'p' || V.type === 'k') V.play('Melee_Blocking', { loop: true }); await wait(0.65); }
    this.shotOver(A, V, 1.2); A.play('Ranged_Magic_Shoot', { speed: 0.85 }); await wait(0.14); hold(); snd.whoosh(); const p0 = orb.o.position.clone(), n = crit ? 3 : 1;
    if (!short) { this.slow(0.55, 0.8); this.dir.shot({ p: () => orb.o.position.clone().addScaledVector(this.f, -1.1).addScaledVector(this.r, 1.35).add(V3(0, 0.3, 0)), l: () => V.chest(), d: 1, fov: 52, dof: 0.006 }); }
    await tween(0.3 + p0.distanceTo(V.chest()) * 0.06, (t) => { const e = V.chest(); orb.o.position.lerpVectors(p0, e, t); orb.o.position.y += Math.sin(Math.PI * t) * 0.35; }, ease.in); orb.end(); cir.end(); this.M.copy(V.root.position).addScaledVector(this.f, -0.7).setY(0); this.light();
    this.shotSide(1.8, 4.4); this.impact(V, this.f, { heavy: 1, col: c }); this.fx.burst(V.chest(), { n: 130, col: c, spd: 6, life: 1.1, size: 0.2 }); this.fx.dust(V.root.position.clone().setY(0.6), 18, 1.6, dark ? 0x1d4a33 : 0x3b4a66); this.fx.ring(V.root.position, c, 7); this.fx.flashLight(V.chest(), c, 90, 0.7); if (!short) this.slow(0.25, 0.7);
    if (crit && V.type !== 'r') { snd.zap(); this.fx.beam(V.root.position, c, 0.9, 1.4); }
    await this.after(V, short, { kind: V.type === 'r' || V.riding || Math.random() < 0.35 ? 'hit' : 'ash' });
  }
  async atk_q(A, V, crit, short) {
    const dark = A.color === 'b', c = COL[A.color].magic; if (A.root.position.distanceTo(V.root.position) > 5.3) await this.intro(A, V); else await this.turn(A, yawTo(A.root.position, V.root.position));
    this.M = A.root.position.clone().lerp(V.root.position, 0.5).setY(0); const cir = this.fx.magicCircle(A.root.position, c, 3.4), y = (h, d) => { const a = A.root.position.y; return tween(d, (t) => { A.root.position.y = a + (h - a) * t; }); };
    if (!short) { this.shotLow(A, 2.4); A.play('Ranged_Magic_Summon', { speed: 1.5 }); } else A.play('Ranged_Magic_Raise', { speed: 1.6 }); snd.charge(1.6, dark); snd.whoosh(); const st = this.fx.stream(() => { if (Math.random() < 0.6) this.fx.burst(A.root.position.clone().setY(0.1), { n: 2, col: c, r: 1, ry: 0.1, spd: 0.4, up: 3, grav: -2, life: 1, size: 0.1 }); }); await y(0.75, short ? 0.5 : 1.3);
    if (!short) { this.shotClose(V, 1); await wait(0.55); this.dir.shot({ p: this.P(0.3, 5.6, 0.6), p2: this.P(0.1, 5, 1.6), l: this.P(0.2, 0, 1.5), d: 2.4, fov: 46, dof: 0.006 }); }
    A.play('Ranged_Magic_Spellcasting', { loop: true }); const top = () => V.root.position.clone().add(V3(rnd(-1.5, 1.5), 11, rnd(-1.5, 1.5))), n = short ? 2 : crit ? 6 : 4;
    for (let i = 0; i < n; i++) { snd.zap(); if (i % 2) snd.boom(0.35); this.fx.lightning(() => A.hand(undefined, i % 2), () => V.chest(), c, 0.32); if (i % 2 === 0) this.fx.lightning(top(), () => V.head(), c, 0.36, 0.24, 0.9); this.fx.flashLight(V.chest().add(V3(0, 1, 0)), c, 90, 0.25); V.flash(c, 0.8, 0.2); if (!V.riding && V.type !== 'r') V.play('Hit_A', { speed: 1.5, fade: 0.05 }); this.fx.burst(V.chest(), { n: 22, col: c, spd: 4, life: 0.5 }); this.fx.shake(0.22); this.punch(0.4); await wait(0.27); }
    if (!short) this.slow(0.35, 0.8); snd.boom(1); this.fx.beam(V.root.position, c, 1, 1.5); this.fx.ring(V.root.position, c, 8, 0.8); this.fx.shake(0.55); this.punch(1); tween(0.4, (t) => { this.post.f.flash.value.set(dark ? 0.6 : 0.8, 1, dark ? 0.8 : 1, 0.4 * (1 - t)); });
    this.M.copy(V.root.position).addScaledVector(this.f, -0.7).setY(0); this.light(); st(); cir.end(); y(0, 0.9).then(() => A.idle()); await this.after(V, short, { kind: V.type === 'r' || V.riding ? 'hit' : 'ash' });
  }
  async atk_r(A, V, crit, short) {
    await this.intro(A, V); if (!short) { if (V.type !== 'r') { this.shotOver(V, A, 1.8); if (V.type === 'b' || V.type === 'q') { V.play('Ranged_Magic_Shoot', { speed: 0.8 }); await wait(0.15); this.fx.lightning(() => V.tip(), () => A.chest(), COL[V.color].magic, 0.4); snd.zap(); A.flash(COL[V.color].magic, 0.6); await wait(0.5); } else await this.strike(V, V.type === 'k' ? 'Melee_2H_Attack_Chop' : 'Melee_1H_Attack_Chop', () => { this.fx.sparks(A.chest().addScaledVector(this.f, 0.5), this.f, 0xffd28a, 50); snd.play('metal', 0.8, 1.3); this.fx.shake(0.12); }); } else { this.shotSide(1.6); await this.defend(A, V, 'Melee_Unarmed_Attack_Punch_A'); } this.shotClose(A, 1.3, true); snd.play('stone', 0.6, 0.5); await wait(0.9); }
    if (V.type !== 'r' && !V.riding && (crit || Math.random() < 0.55)) { // Sprung und platt machen
      this.dir.shot({ p: this.P(2.4, 3.6, 0.35), p2: this.P(2, 3.4, 0.6), l: () => A.chest().lerp(V.root.position, 0.4), d: 1.6, fov: 50, dof: 0.006, roll: 0.05 }); const a = A.root.position.clone(), b = V.root.position.clone(); A.play('Jump_Full_Long', { speed: 2.33 / 1.15 }); await wait(0.22); snd.whoosh(); if (!short) this.slow(0.6, 0.7);
      await tween(0.85, (t) => { A.root.position.lerpVectors(a, b, t); A.root.position.y = Math.sin(Math.PI * t) * 2.7; if (t > 0.93 && !this.sq) { this.sq = 1; this.sqd = this.die(V, { kind: 'squash' }); } }, ease.lin); this.sq = 0; A.root.position.copy(b); snd.play('slam', 1, 0.7); snd.boom(1); this.fx.shake(0.9); this.punch(1.2); this.fx.ring(b, 0xffc890, 8); this.fx.dust(b.clone().setY(0.2), 30, 1.8); if (!short) this.slow(0.3, 0.5); await wait(0.35); A.idle(); const bk = b.clone().addScaledVector(this.f, -1.5); await wait(0.25); this.walk(A, bk, { turn: false, speed: 2.4 }); if (!short) this.dir.shot({ p: this.P(1.4, 2.6, 1.1), p2: this.P(1.6, 2.2, 1.6), l: b.clone().setY(0.15), d: 2, fov: 38 }); await (this.sqd || 0); return;
    }
    if (crit && !short) this.bullet(V, 2); else this.shotSide(1.6, 4.6); if (!short) this.slow(0.6, 0.6);
    await this.strike(A, 'Melee_Unarmed_Attack_Punch_A', () => { snd.play('slam', 0.8); this.impact(V, this.f, { heavy: 1 }); this.fx.dust(V.chest(), 12, 1.1); if (!short) this.slow(0.2, 0.7); }, { heavy: 1 });
    await this.after(V, short, { kind: 'fling' });
  }

  // ---------- Besondere Momente ----------
  async promote(P, make) { const c = COL[P.color].magic, p = P.root.position.clone(), cir = this.fx.magicCircle(p, c, 3); snd.charge(1.1, P.color === 'b'); P.play('Cheering'); await wait(0.5); this.fx.beam(p, c, 1, 1.6); const d = P.dissolve(0.6); await wait(0.45); snd.boom(0.6); const F = make(); F.root.position.copy(p); F.root.scale.setScalar(0.01); tween(0.5, (t) => F.root.scale.setScalar(t), ease.back); this.fx.ring(p, c, 7); await d; cir.end(); await wait(0.4); return F; }
  async mate(K, win) {
    this.f = V3(Math.sin(K.root.rotation.y), 0, Math.cos(K.root.rotation.y)).negate(); this.r = V3(this.f.z, 0, -this.f.x); this.M = K.root.position.clone(); this.A = null; this.V = K; this.hud.cine(true); this.post.f.cine.value = 1; snd.horn(win === 'b'); this.key.position.copy(this.P(-2.5, 2.5, 4.5)); this.key.target.position.copy(this.M).setY(1); this.rim.position.copy(this.P(1.5, -2, 2.6)); this.rim.color.set(COL[win].magic); tween(0.5, (t) => { this.key.intensity = KEY * t; this.rim.intensity = RIM * t; });
    this.shotClose(K, 2.4); K.play('Hit_B', { speed: 0.6 }); await wait(1.5); this.dir.shot({ p: this.P(-2.6, 1.8, 0.5), p2: this.P(-3.6, 2.6, 1.8), l: () => K.chest().setY(0.7), d: 4, fov: 42, dof: 0.008 });
    for (const F of this.figs.values()) if (F.color === win) setTimeout(() => F.play('Cheering', { loop: true, speed: rnd(0.8, 1.1) }), 0); await wait(0.6); K.play(K.color === 'b' ? 'Skeletons_Death' : 'Death_B', { speed: 0.8 }); if (K.color === 'b') this.bonesFly(K, 10, 3); snd.play('bell', 0.9, 0.6); await wait(1.4); snd.play('thud', 1, 0.6); this.fx.beam(K.chest(), COL[K.color].soul, 0.7, 2.2); this.fx.souls(K.chest(), COL[K.color].soul, 90); snd.dissolve(); await wait(1.6);
    this.hud.cine(false); this.V = null; for (const F of this.figs.values()) F.root.visible = true; tween(1, (t) => { this.key.intensity = KEY * (1 - t); this.rim.intensity = RIM * (1 - t); this.post.f.cine.value = 1 - t; }); this.back();
  }
  reset() { this.trk = null; this.key.intensity = this.rim.intensity = 0; this.post.f.cine.value = this.post.f.punch.value = this.post.f.flash.value.w = 0; this.dir.mute = false; this.A = this.V = null; this.cutN = this.sq = 0; if (this.thrown) this.thrown.removeFromParent(); snd.drums(false); this.hud.cine(false); }
}
Object.assign(Battle.prototype, kit);
