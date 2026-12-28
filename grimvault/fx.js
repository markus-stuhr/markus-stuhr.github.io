import * as T from 'three';
import { clock, tween, wait, ease, rnd, pick } from './clock.js';
import { NOISE, noiseTex } from './shaders.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

class Particles {
  constructor(n, smoke) {
    this.n = n; this.i = 0; this.smoke = smoke;
    const g = this.g = new T.BufferGeometry();
    this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    this.v = new Float32Array(n * 3); this.d = Array.from({ length: n }, () => ({ l: 0 }));
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('col', new T.BufferAttribute(this.c, 4)); g.setAttribute('sz', new T.BufferAttribute(this.s, 1));
    this.m = new T.ShaderMaterial({
      ...(smoke ? { transparent: true, depthWrite: false } : ADD), uniforms: { h: { value: 800 }, tNoise: { value: noiseTex } },
      vertexShader: 'attribute vec4 col; attribute float sz; varying vec4 vc; varying float vs; uniform float h; void main(){ vc=col; vs=position.x+position.z; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(sz*h*projectionMatrix[1][1]*.5/-m.z,700.); }',
      fragmentShader: smoke
        ? `varying vec4 vc; varying float vs; ${NOISE} void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; float n=gvN(vec3(q*4.,vs)); float a=smoothstep(1.,.1,r)*smoothstep(.15,.75,n+.35*(1.-r)); gl_FragColor=vec4(vc.rgb,vc.a*a); }`
        : 'varying vec4 vc; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(vc.rgb*(a*a+pow(a,8.)*2.),vc.a); }',
    });
    this.o = new T.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = smoke ? 4 : 5;
  }
  add(p, v, o) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p.set([p.x, p.y, p.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3);
    this.d[i] = { l: o.life, L: o.life, g: o.grav || 0, k: o.drag || 0, s: o.size, gr: o.grow || 0, c: o.col, a: o.a ?? 1, w: o.wob || 0, f: o.floor };
  }
  step(dt) {
    const { p, v, c, s, d } = this;
    for (let i = 0; i < this.n; i++) {
      const o = d[i]; if (o.l <= 0) { if (s[i]) { s[i] = 0; p[i * 3 + 1] = -999; } continue; }
      o.l -= dt; const j = i * 3, k = Math.max(0, 1 - o.k * dt), t = 1 - o.l / o.L;
      v[j] *= k; v[j + 2] *= k; v[j + 1] = v[j + 1] * k - o.g * dt;
      if (o.w) { v[j] += Math.sin(clock.now * 3 + i) * o.w * dt; v[j + 2] += Math.cos(clock.now * 2.6 + i * 2) * o.w * dt; }
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (o.f && p[j + 1] < 0.04) { p[j + 1] = 0.04; v[j + 1] *= -0.35; v[j] *= 0.6; v[j + 2] *= 0.6; }
      const a = this.smoke ? Math.min(1, t * 6) * (1 - t) : (1 - t) ** 1.4;
      s[i] = o.s * (1 + o.gr * t); c[i * 4] = o.c.r * (this.smoke ? 1 : a); c[i * 4 + 1] = o.c.g * (this.smoke ? 1 : a); c[i * 4 + 2] = o.c.b * (this.smoke ? 1 : a); c[i * 4 + 3] = a * o.a;
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

// Band, das immer zur Kamera zeigt (Blitze) oder zwei Kanten folgt (Klingenspur)
class Ribbon {
  constructor(n, col) {
    this.n = n; this.pos = new Float32Array(n * 6); const a = new Float32Array(n * 4), ix = [];
    for (let i = 0; i < n; i++) { a.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new T.BufferAttribute(a, 2)); g.setIndex(ix);
    this.m = new T.ShaderMaterial({ ...ADD, side: T.DoubleSide, uniforms: { c: { value: new T.Color(col) }, a: { value: 0 }, mode: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float a,mode; void main(){ float e=mode>.5? pow(u.x,1.6)*pow(u.y,1.5)*1.3 : exp(-pow((u.y-.5)*7.,2.))*3.+exp(-pow((u.y-.5)*3.,2.))*.5; gl_FragColor=vec4(c*e*a,1.); }' });
    this.o = new T.Mesh(g, this.m); this.o.frustumCulled = false; this.o.visible = false; this.o.renderOrder = 6;
  }
  set(i, a, b) { this.pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); }
}

export class FX {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera;
    this.fire = new Particles(1800); this.smoke = new Particles(420, true); scene.add(this.fire.o, this.smoke.o);
    this.bolts = Array.from({ length: 8 }, () => new Ribbon(26, 0xffffff)); this.bolts.forEach((b) => scene.add(b.o));
    this.trailR = new Ribbon(16, 0xffffff); this.trailR.m.uniforms.mode.value = 1; scene.add(this.trailR.o); this.trailPts = [];
    this.lights = [0, 1].map(() => { const l = new T.PointLight(0xffffff, 0, 16, 1.8); l.position.y = -50; scene.add(l); return l; });
    this.debris = []; this.shakeAmt = 0; this.emit = new Set();
    this.halo = this.haloTex(); this.circle = this.circleTex();
  }
  setHeight(h) { this.fire.m.uniforms.h.value = this.smoke.m.uniforms.h.value = h; }
  burst(p, o) {
    const n = o.n || 20, D = o.dir, c = new T.Color(o.col ?? 0xffaa44), P = o.smoke ? this.smoke : this.fire, v = V();
    if (!o.smoke) c.multiplyScalar(o.glow ?? 2.5);
    for (let i = 0; i < n; i++) {
      v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
      if (D) v.multiplyScalar(o.spread ?? 0.6).add(D);
      if (o.up) v.y = Math.abs(v.y) * o.up;
      v.multiplyScalar((o.spd ?? 3) * rnd(0.35, 1));
      const q = p.clone(); if (o.r) q.add(V(rnd(-1, 1), rnd(-1, 1) * (o.ry ?? 1), rnd(-1, 1)).multiplyScalar(o.r));
      P.add(q, v, { life: (o.life ?? 0.8) * rnd(0.5, 1.1), size: (o.size ?? 0.12) * rnd(0.6, 1.3), grav: o.grav, drag: o.drag, grow: o.grow, col: c, a: o.a, wob: o.wob, floor: o.floor });
    }
  }
  sparks(p, dir, col = 0xffc26a, n = 34) { this.burst(p, { n, dir, spread: 0.9, spd: 6, col, size: 0.075, life: 0.6, grav: 9, floor: 1, glow: 2.6 }); this.flashLight(p, col, 8, 0.16); }
  dust(p, n = 14, size = 1.1, col = 0x6b6358, a = 0.4) { this.burst(p, { n, smoke: 1, col, size, spd: 1.8, up: 0.45, life: 1.7, drag: 1.8, grow: 1.6, a, r: 0.4, ry: 0.1 }); }
  souls(p, col, n = 40) { this.burst(p, { n, col, r: 0.6, spd: 0.6, up: 2.2, grav: -1.1, drag: 0.8, life: 2.2, size: 0.12, wob: 3, glow: 2.4 }); }
  // Dauer-Emitter: fn() wird pro Schritt mit dt gerufen, bis stop() kommt
  stream(fn) { this.emit.add(fn); return () => this.emit.delete(fn); }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  flashLight(p, col, int, dur) {
    const l = this.lights[1]; l.position.copy(p); l.color.set(col); tween(dur, (t) => { l.intensity = int * (1 - t); }, ease.lin);
  }
  async lightning(a, b, col = 0x9fc4ff, dur = 0.5, w = 0.16, amp = 0.55) {
    const r = this.bolts.find((x) => !x.o.visible); if (!r) return;
    r.o.visible = true; r.m.uniforms.c.value.set(col);
    let last = -1; const s = V(), p = V(), dir = V(), side = V(), cam = this.camera.position;
    await tween(dur, (t) => {
      r.m.uniforms.a.value = (1 - t) * rnd(1.6, 3.2);
      const k = Math.floor(t * dur / 0.045); if (k === last) return; last = k;
      const A = typeof a === 'function' ? a() : a, B = typeof b === 'function' ? b() : b;
      dir.subVectors(B, A); let ox = 0, oy = 0, oz = 0;
      for (let i = 0; i < r.n; i++) {
        const f = i / (r.n - 1), e = Math.sin(f * Math.PI);
        ox = ox * 0.72 + rnd(-1, 1) * amp; oy = oy * 0.72 + rnd(-1, 1) * amp; oz = oz * 0.72 + rnd(-1, 1) * amp;
        p.copy(A).addScaledVector(dir, f).add(s.set(ox * e, oy * e * 0.5, oz * e));
        side.subVectors(cam, p).cross(dir).normalize().multiplyScalar(w * 3);
        r.set(i, s.copy(p).add(side), p.sub(side));
      }
      r.g.attributes.position.needsUpdate = true;
    }, ease.lin);
    r.o.visible = false;
  }
  // Klingenspur: tip/base liefern Weltpunkte
  trail(src, col) { this.trailSrc = src; this.trailR.m.uniforms.c.value.set(col); if (src) this.trailPts = []; this.trailA = 1; }
  stepTrail(dt) {
    const R = this.trailR, P = this.trailPts;
    if (this.trailSrc) { const [a, b] = this.trailSrc(); P.push([a, b]); if (P.length > R.n) P.shift(); } else { this.trailA = Math.max(0, (this.trailA || 0) - dt * 5); if (P.length > 2) P.shift(); }
    R.o.visible = P.length > 2 && this.trailA > 0; if (!R.o.visible) return;
    R.m.uniforms.a.value = 1.3 * this.trailA;
    for (let i = 0; i < R.n; i++) { const q = P[Math.max(0, P.length - R.n + i)]; R.set(i, q[0], q[1]); }
    R.g.attributes.position.needsUpdate = true;
  }
  haloTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  }
  circleTex() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.translate(256, 256); x.strokeStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 10;
    for (const [r, w] of [[240, 5], [196, 3], [120, 3]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    x.lineWidth = 3; for (const o of [0, Math.PI]) { x.beginPath(); for (let i = 0; i <= 3; i++) { const a = o + i * Math.PI * 2 / 3; x.lineTo(Math.cos(a) * 196, Math.sin(a) * 196); } x.stroke(); }
    for (let i = 0; i < 22; i++) { x.save(); x.rotate(i / 22 * Math.PI * 2); x.translate(0, -218); rune(x, 11, i * 7 + 3); x.restore(); }
    return new T.CanvasTexture(c);
  }
  sprite(col, s) { const m = new T.Sprite(new T.SpriteMaterial({ map: this.halo, color: col, ...ADD })); m.scale.setScalar(s); m.renderOrder = 6; return m; }
  // Zauberkreis am Boden
  magicCircle(p, col, size = 2.6, y = 0.05) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: this.circle, color: new T.Color(col).multiplyScalar(2.2), ...ADD }));
    m.position.copy(p); m.position.y = y; m.renderOrder = 3; this.scene.add(m);
    const stop = this.stream((dt) => { m.rotation.y += dt * 0.9; });
    tween(0.5, (t) => m.scale.setScalar(0.01 + size * t), ease.back);
    return { o: m, end: async () => { await tween(0.5, (t) => { m.material.opacity = 1 - t; m.scale.setScalar(size * (1 + t * 0.4)); }); stop(); this.scene.remove(m); } };
  }
  async ring(p, col, size = 5, dur = 0.6) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...ADD, uniforms: { c: { value: new T.Color(col) }, t: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float t; void main(){ float r=length(u)*2.; float a=smoothstep(t-.22,t,r)*smoothstep(t+.02,t,r); gl_FragColor=vec4(c*a*(1.-t)*3.,1.); }' }));
    m.position.copy(p); m.position.y = 0.07; m.scale.setScalar(size); m.renderOrder = 3; this.scene.add(m);
    await tween(dur, (t) => { m.material.uniforms.t.value = t * 0.97; }, ease.out); this.scene.remove(m); m.geometry.dispose(); m.material.dispose();
  }
  // Schutzblase
  bubble(p, col, r = 1.35) {
    const u = { c: { value: new T.Color(col) }, a: { value: 0 }, h: { value: 0 }, time: { value: 0 }, tNoise: { value: noiseTex } };
    const m = new T.Mesh(new T.SphereGeometry(r, 40, 28), new T.ShaderMaterial({ ...ADD, uniforms: u,
      vertexShader: 'varying vec3 n,v,q; void main(){ q=position; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 n,v,q; uniform vec3 c; uniform float a,h,time; ${NOISE} void main(){ float f=pow(1.-abs(dot(n,v)),2.2); float w=smoothstep(.06,0.,abs(gvF(q*2.5+time*.6)-.5)); gl_FragColor=vec4(c*(f*1.7+w*.5*(.4+h*3.)+h*.6)*a,1.); }` }));
    m.position.copy(p); m.renderOrder = 6; this.scene.add(m);
    const stop = this.stream((dt) => { u.time.value += dt; u.h.value = Math.max(0, u.h.value - dt * 3); });
    tween(0.3, (t) => { u.a.value = t; m.scale.setScalar(0.3 + 0.7 * t); }, ease.back);
    return { hit: () => { u.h.value = 1; }, end: async (shatter) => {
      if (shatter) this.burst(p, { n: 90, col, r: r * 0.8, spd: 5, life: 0.8, size: 0.12, grav: 5, glow: 3 });
      await tween(0.25, (t) => { u.a.value = 1 - t; m.scale.setScalar(1 + t * 0.5); }); stop(); this.scene.remove(m); } };
  }
  async beam(p, col, r = 0.8, dur = 1.4) {
    const m = new T.Mesh(new T.CylinderGeometry(r, r, 16, 32, 1, true).translate(0, 8, 0), new T.ShaderMaterial({ ...ADD, side: T.DoubleSide, uniforms: { c: { value: new T.Color(col) }, a: { value: 0 }, time: { value: 0 }, tNoise: { value: noiseTex } },
      vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec2 u; varying vec3 n,v; uniform vec3 c; uniform float a,time; ${NOISE} void main(){ float f=pow(abs(dot(n,v)),1.5); float k=gvN(vec3(u.x*22.,u.y*5.-time*4.,1.)); gl_FragColor=vec4(c*f*(.35+k*k*1.6)*a*pow(1.-u.y,1.3),1.); }` }));
    m.position.copy(p); m.position.y = 0; m.renderOrder = 6; this.scene.add(m); this.flashLight(p.clone().setY(1.5), col, 50, dur);
    await tween(dur, (t) => { m.material.uniforms.a.value = Math.sin(Math.PI * t) * 1.8; m.material.uniforms.time.value = t * dur; m.scale.x = m.scale.z = 1 - t * 0.5; }, ease.lin);
    this.scene.remove(m); m.geometry.dispose(); m.material.dispose();
  }
  // Leuchtgeschoss: trägt Licht 0 mit sich
  orb(col, s = 0.22) {
    const g = new T.Group(); g.add(new T.Mesh(new T.IcosahedronGeometry(s, 2), new T.MeshBasicMaterial({ color: new T.Color(col).lerp(new T.Color(1, 1, 1), 0.5).multiplyScalar(3.5) })), this.sprite(new T.Color(col).multiplyScalar(1.6), s * 8));
    this.scene.add(g); const l = this.lights[0]; l.color.set(col);
    const stop = this.stream(() => { l.position.copy(g.getWorldPosition(new T.Vector3())); l.intensity = 16 * g.scale.x * rnd(0.85, 1.15); this.burst(l.position, { n: 2, col, spd: 0.7, size: s * 0.9, life: 0.5, r: s * 0.6 }); });
    return { o: g, end: () => { stop(); g.removeFromParent(); l.intensity = 0; } };
  }
  // Gebündelter Strahl zwischen zwei beweglichen Punkten
  lance(a, b, col, r = 0.15) {
    const u = { c: { value: new T.Color(col) }, time: { value: 0 }, tNoise: { value: noiseTex }, L: { value: 1 } };
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0), new T.ShaderMaterial({ ...ADD, side: T.DoubleSide, uniforms: u,
      vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec2 u; varying vec3 n,v; uniform vec3 c; uniform float time,L; ${NOISE} void main(){ float f=abs(dot(n,v)); float k=gvN(vec3(u.x*9.,u.y*L*3.-time*14.,time*3.)); gl_FragColor=vec4((c*pow(f,1.4)*(.5+k*2.2)+vec3(pow(f,7.)*2.4)),1.); }` }));
    m.renderOrder = 6; m.frustumCulled = false; this.scene.add(m); const l = this.lights[0], A = V(), B = V(), D = V(), up = V(0, 1, 0); l.color.set(col);
    const stop = this.stream((dt) => { A.copy(a()); B.copy(b()); D.subVectors(B, A); const n = D.length(); u.L.value = n; u.time.value += dt; m.position.copy(A); m.quaternion.setFromUnitVectors(up, D.normalize()); const w = r * rnd(0.8, 1.2); m.scale.set(w, n, w); l.position.copy(B).addScaledVector(D, -0.4); l.intensity = 30 * rnd(0.7, 1.2); this.burst(B, { n: 3, col, spd: 3, size: 0.12, life: 0.35 }); });
    return { end: () => { stop(); m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); l.intensity = 0; } };
  }
  // Kristallspitzen, die aus dem Boden brechen
  spikes(p, col, { n = 9, r = 1, h = 1.4, lean = 0.35 } = {}) {
    const g = new T.Group(), M = new T.MeshStandardMaterial({ color: new T.Color(col).lerp(new T.Color(1, 1, 1), 0.35), emissive: new T.Color(col), emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.1, flatShading: true });
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(0.5), d = r * rnd(0.35, 1), H = h * rnd(0.55, 1.15), c = new T.Mesh(new T.ConeGeometry(H * 0.13, H, 5).translate(0, H / 2, 0), M); c.position.set(Math.sin(a) * d, -0.05, Math.cos(a) * d); c.rotation.set(Math.cos(a) * lean * rnd(0.3, 1.4), rnd(6), -Math.sin(a) * lean * rnd(0.3, 1.4)); c.castShadow = c.receiveShadow = true; c.scale.setScalar(0.001); g.add(c); const w = rnd(0.12); tween(0.22 + w, (t) => c.scale.setScalar(Math.max(0.001, t)), ease.back); }
    g.position.copy(p).setY(0); this.scene.add(g); this.props = this.props || new Set(); this.props.add(g);
    return { o: g, end: async (shatter) => { if (shatter) this.burst(p.clone().setY(0.6), { n: 70, col, r: r * 0.8, spd: 5, grav: 9, life: 0.9, size: 0.12, glow: 2.4 }); else await tween(0.7, (t) => { g.position.y = -h * 1.2 * t; }, ease.in); g.removeFromParent(); this.props.delete(g); M.dispose(); } };
  }
  // Physik für Trümmer und Knochen
  fling(o, vel, { r = 0.15, life = 3, spin = 9 } = {}) { this.debris.push({ o, v: vel, w: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spin), r, l: life, L: life, s: o.scale.x }); }
  // Alles, was nicht zur festen Szene (keep) oder zu einer Figur gehört, ist Effekt-Rest und fliegt beim Abbruch raus
  clear() {
    if (this.keep) for (const o of [...this.scene.children]) if (!this.keep.has(o) && !o.userData.fig) this.scene.remove(o);
    (this.props || []).forEach((o) => o.removeFromParent()); this.debris.forEach((q) => q.o.removeFromParent()); this.debris = []; this.emit.clear(); this.trail(null); this.trailPts = []; this.bolts.forEach((b) => { b.o.visible = false; });
    this.lights.forEach((l) => { l.intensity = 0; });
  }
  step(dt) {
    this.fire.step(dt); this.smoke.step(dt); this.stepTrail(dt); for (const f of [...this.emit]) f(dt);
    this.debris = this.debris.filter((q) => {
      q.l -= dt; q.v.y -= 13 * dt; q.o.position.addScaledVector(q.v, dt);
      q.o.rotation.x += q.w.x * dt; q.o.rotation.y += q.w.y * dt; q.o.rotation.z += q.w.z * dt;
      const out = Math.max(Math.abs(q.o.position.x), Math.abs(q.o.position.z)) > 9.8, fl = (out ? -1.2 : 0) + q.r;
      if (q.o.position.y < fl) { q.o.position.y = fl; if (q.v.y < -2.5 && q.hit) q.hit(); q.v.y *= -0.38; q.v.x *= 0.7; q.v.z *= 0.7; q.w.multiplyScalar(0.55); }
      if (q.l < 0.6) q.o.scale.setScalar(Math.max(0.001, q.s * q.l / 0.6));
      if (q.l <= 0) { q.o.removeFromParent(); return false; } return true;
    });
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6);
  }
}
// Erfundene Runen aus Strichen, unabhängig von installierten Schriften
export function rune(x, s, seed) {
  const h = (n) => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  x.beginPath(); x.moveTo(-s * 0.4, -s); x.lineTo(-s * 0.4, s);
  if (h(1) > 0.45) { x.moveTo(s * 0.5, -s); x.lineTo(s * 0.5, s); }
  const y = () => (Math.floor(h(y.i = (y.i || 2) + 1) * 5) / 2 - 1) * s;
  for (let i = 0; i < 2 + Math.floor(h(9) * 2); i++) { x.moveTo(-s * 0.4, y()); x.lineTo(s * 0.5, y()); }
  x.stroke();
}
