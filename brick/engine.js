// Brick-Render-Engine: Geometrie-Veredelung, ABS-Material, Studiolicht, Render-Pipeline.
// Wird vom Builder (index.html) und vom Thumbnail-Generator (tools/thumbs.html) benutzt.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const STUD_R = 0.3;
const STUD_H = 0.2;
// Luft zwischen Steinen (0,1 mm). Ohne sie liegen Noppe und Innendecke des Steins darüber (beide 4 LDU) sowie Unterkante und
// Oberseite in genau einer Ebene und flackern gegeneinander, sichtbar durch transparente Steine.
const AIR = 0.012;
const FAR = 10;               // "keine Kante in der Nähe"
const COS_SMOOTH = Math.cos(THREE.MathUtils.degToRad(35));

// ─── Noppe mit echter Rundung ────────────────────────────────────────────────
// Liefert Dreiecke (Position + Normale) einer Noppe, Fuß auf y=0.
function studTris(segs, h = STUD_H) {
  const b = 0.035, prof = [];               // Profil: [radius, y, nr, ny]
  prof.push([STUD_R, 0, 1, 0]);
  const steps = 3;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI / 2;
    prof.push([STUD_R - b + b * Math.cos(a), h - b + b * Math.sin(a), Math.cos(a), Math.sin(a)]);
  }
  const pos = [], nor = [];
  const push = (p, c, s) => { pos.push(p[0] * c, p[1], p[0] * s); nor.push(p[2] * c, p[3], p[2] * s); };
  for (let i = 0; i < segs; i++) {
    const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    for (let k = 0; k < prof.length - 1; k++) {
      const p = prof[k], q = prof[k + 1];
      push(p, c0, s0); push(q, c0, s0); push(q, c1, s1);
      push(p, c0, s0); push(q, c1, s1); push(p, c1, s1);
    }
    const t = prof[prof.length - 1];
    pos.push(0, h, 0); nor.push(0, 1, 0);
    push(t, c1, s1); push(t, c0, s0);
  }
  return { pos, nor };
}

// ─── Geometrie veredeln ──────────────────────────────────────────────────────
// Eingabe: nicht-indizierte Dreiecke in Stud-Einheiten (y nach oben).
// - LDraw-Noppen (16-Eck) werden durch runde Noppen mit Fase ersetzt
// - Normalen glatt bis 35°, darüber harte Kante
// - pro Dreieck bis zu 4 harte Kanten als Attribut; der Shader rundet sie optisch ab
export function prepareGeometry(P, { studs = [], studSegs = 32 } = {}) {
  let T = P.length / 9;
  // 1) Vertices verschweißen
  const ids = new Map(), V = [];
  let tri = [];
  const fn = [];
  const vid = (x, y, z) => {
    const k = Math.round(x * 2000) + '_' + Math.round(y * 2000) + '_' + Math.round(z * 2000);
    let i = ids.get(k);
    if (i === undefined) { i = V.length / 3; ids.set(k, i); V.push(x, y, z); }
    return i;
  };
  const area = [];
  for (let t = 0; t < T; t++) {
    const o = t * 9;
    const a = vid(P[o], P[o + 1], P[o + 2]), b = vid(P[o + 3], P[o + 4], P[o + 5]), c = vid(P[o + 6], P[o + 7], P[o + 8]);
    if (a === b || b === c || a === c) continue;
    const ux = V[b*3]-V[a*3], uy = V[b*3+1]-V[a*3+1], uz = V[b*3+2]-V[a*3+2];
    const vx = V[c*3]-V[a*3], vy = V[c*3+1]-V[a*3+1], vz = V[c*3+2]-V[a*3+2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) continue;
    tri.push(a, b, c); fn.push(nx/l, ny/l, nz/l); area.push(l);
  }
  T = tri.length / 3;
  const ndot = (a, b) => fn[a*3]*fn[b*3] + fn[a*3+1]*fn[b*3+1] + fn[a*3+2]*fn[b*3+2];

  const edgeMap = (alive) => {
    const m = new Map();
    for (let t = 0; t < T; t++) {
      if (alive && !alive[t]) continue;
      for (let e = 0; e < 3; e++) {
        const a = tri[t*3+e], b = tri[t*3+(e+1)%3], k = a < b ? a * 4194304 + b : b * 4194304 + a;
        const l = m.get(k); if (l) l.push(t); else m.set(k, [t]);
      }
    }
    return m;
  };

  // 2) Noppen erkennen und ersetzen
  const alive = new Uint8Array(T).fill(1);
  const found = studs.map(s => [s[0], s[1], s[2], STUD_H]);
  {
    const em = edgeMap(), seen = new Uint8Array(T), caps = [];
    for (let t = 0; t < T; t++) {
      if (seen[t] || fn[t*3+1] < 0.999) continue;
      const comp = [t]; seen[t] = 1;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let q = 0; q < comp.length; q++) {
        const c = comp[q];
        for (let e = 0; e < 3; e++) {
          const a = tri[c*3+e], b = tri[c*3+(e+1)%3];
          x0 = Math.min(x0, V[a*3]); x1 = Math.max(x1, V[a*3]); z0 = Math.min(z0, V[a*3+2]); z1 = Math.max(z1, V[a*3+2]);
          for (const n of em.get(a < b ? a * 4194304 + b : b * 4194304 + a))
            if (!seen[n] && fn[n*3+1] > 0.999) { seen[n] = 1; comp.push(n); }
        }
      }
      if (Math.abs(x1 - x0 - 0.6) > 0.02 || Math.abs(z1 - z0 - 0.6) > 0.02 || comp.length < 6) continue;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = V[tri[t*3]*3+1];
      const ok = comp.every(c => [0, 1, 2].every(e => {
        const v = tri[c*3+e], r = Math.hypot(V[v*3] - cx, V[v*3+2] - cz);
        return r < 0.02 || Math.abs(r - STUD_R) < 0.015;
      }));
      if (ok) caps.push({ cx, cz, y, comp });
    }
    if (caps.length) {
      const grid = new Map();
      for (let t = 0; t < T; t++) {
        if (Math.abs(fn[t*3+1]) > 0.05) continue;
        const x = (V[tri[t*3]*3] + V[tri[t*3+1]*3] + V[tri[t*3+2]*3]) / 3, z = (V[tri[t*3]*3+2] + V[tri[t*3+1]*3+2] + V[tri[t*3+2]*3+2]) / 3;
        const k = Math.floor(x / 0.5) + '_' + Math.floor(z / 0.5);
        const l = grid.get(k); if (l) l.push(t); else grid.set(k, [t]);
      }
      for (const c of caps) {
        const gx = Math.floor(c.cx / 0.5), gz = Math.floor(c.cz / 0.5), wall = [];
        let base = c.y;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
          for (const t of grid.get((gx + i) + '_' + (gz + j)) || []) {
            let ok = true, lo = 1e9;
            for (let e = 0; e < 3 && ok; e++) {
              const v = tri[t*3+e], r = Math.hypot(V[v*3] - c.cx, V[v*3+2] - c.cz), y = V[v*3+1];
              lo = Math.min(lo, y);
              ok = Math.abs(r - STUD_R) < 0.015 && y < c.y + 0.002 && y > c.y - 0.205;
            }
            if (ok) { wall.push(t); base = Math.min(base, lo); }
          }
        if (wall.length < 16 || c.y - base < 0.1) continue;
        for (const t of c.comp) alive[t] = 0;
        for (const t of wall) alive[t] = 0;
        found.push([c.cx, base, c.cz, c.y - base]);
      }
    }
  }

  // 3) Glatte Eck-Normalen
  const v2t = new Map();
  for (let t = 0; t < T; t++) if (alive[t]) for (let e = 0; e < 3; e++) {
    const v = tri[t*3+e], l = v2t.get(v); if (l) l.push(t); else v2t.set(v, [t]);
  }
  const sn = new Float32Array(T * 9);
  for (let t = 0; t < T; t++) if (alive[t]) for (let e = 0; e < 3; e++) {
    let x = 0, y = 0, z = 0;
    for (const n of v2t.get(tri[t*3+e])) if (ndot(t, n) > COS_SMOOTH) { x += fn[n*3] * area[n]; y += fn[n*3+1] * area[n]; z += fn[n*3+2] * area[n]; }
    const l = Math.hypot(x, y, z) || 1; sn[t*9+e*3] = x/l; sn[t*9+e*3+1] = y/l; sn[t*9+e*3+2] = z/l;
  }
  const cornerN = (t, v) => { const e = tri[t*3] === v ? 0 : tri[t*3+1] === v ? 1 : 2; return [sn[t*9+e*3], sn[t*9+e*3+1], sn[t*9+e*3+2]]; };
  const half = (a, b) => { const x = a[0]+b[0], y = a[1]+b[1], z = a[2]+b[2], l = Math.hypot(x, y, z); return l < 0.05 ? a : [x/l, y/l, z/l]; };

  // 4) Harte Kanten finden (inkl. T-Stöße, an denen LDraw-Flächen unterschiedlich geteilt sind)
  const em = edgeMap(alive), lone = new Map();
  const lineKey = (a, b) => {
    let dx = V[b*3]-V[a*3], dy = V[b*3+1]-V[a*3+1], dz = V[b*3+2]-V[a*3+2]; const l = Math.hypot(dx, dy, dz);
    dx /= l; dy /= l; dz /= l;
    if (dx < -1e-3 || (Math.abs(dx) < 1e-3 && (dy < -1e-3 || (Math.abs(dy) < 1e-3 && dz < 0)))) { dx = -dx; dy = -dy; dz = -dz; }
    const s = V[a*3]*dx + V[a*3+1]*dy + V[a*3+2]*dz, r = x => Math.round(x * 100);
    const px = V[a*3]-s*dx, py = V[a*3+1]-s*dy, pz = V[a*3+2]-s*dz, s2 = V[b*3]*dx + V[b*3+1]*dy + V[b*3+2]*dz;
    return { k: [r(dx), r(dy), r(dz), r(px), r(py), r(pz)].join('_'), lo: Math.min(s, s2), hi: Math.max(s, s2) };
  };
  for (const [k, l] of em) if (l.length === 1) {
    const b = k % 4194304, a = (k - b) / 4194304, L = lineKey(a, b);
    const arr = lone.get(L.k); const it = { t: l[0], lo: L.lo, hi: L.hi };
    if (arr) arr.push(it); else lone.set(L.k, [it]);
  }
  const hard = new Map();   // edgeKey → Map(tri → [Na, Nb]) mit a<b
  const vHard = new Map();  // Vertex → harte Kanten dort
  const setHard = (k, t, a, b, na, nb) => {
    let m = hard.get(k);
    if (!m) { m = new Map(); hard.set(k, m); }
    m.set(t, [na, nb]);
    for (const [v, w, nv, nw] of [[a, b, na, nb], [b, a, nb, na]]) {
      const it = { w, nv, nw, t, k }; const l = vHard.get(v); if (l) l.push(it); else vHard.set(v, [it]);
    }
  };
  for (const [k, l] of em) {
    const b = k % 4194304, a = (k - b) / 4194304;
    if (l.length > 1) {
      for (const t of l) {
        let soft = false, other = -1;
        for (const n of l) if (n !== t) { if (ndot(t, n) > COS_SMOOTH) soft = true; else other = n; }
        if (soft || other < 0) continue;
        setHard(k, t, a, b, half(cornerN(t, a), cornerN(other, a)), half(cornerN(t, b), cornerN(other, b)));
      }
    } else {
      const t = l[0], L = lineKey(a, b);
      let soft = false, other = -1;
      for (const o of lone.get(L.k)) {
        if (o.t === t || Math.min(o.hi, L.hi) - Math.max(o.lo, L.lo) < 0.01) continue;
        if (ndot(t, o.t) > COS_SMOOTH) soft = true; else other = o.t;
      }
      if (soft || other < 0) continue;
      const nn = [fn[other*3], fn[other*3+1], fn[other*3+2]];
      setHard(k, t, a, b, half(cornerN(t, a), nn), half(cornerN(t, b), nn));
    }
  }

  // 5) Attribute schreiben
  const sg = found.length ? studTris(studSegs) : null, sv = sg ? sg.pos.length / 3 : 0;
  let live = 0; for (let t = 0; t < T; t++) live += alive[t];
  const N = live * 3 + found.length * sv;
  const pos = new Float32Array(N * 3), nor = new Int16Array(N * 4), dist = new Float32Array(N * 4).fill(FAR), stud = new Float32Array(N * 2).fill(9);
  const E = [0, 1, 2, 3].map(() => new Int8Array(N * 4));
  const q8 = x => Math.max(-127, Math.min(127, Math.round(x * 127))), q16 = x => Math.max(-32767, Math.min(32767, Math.round(x * 32767)));
  let o = 0;
  for (let t = 0; t < T; t++) {
    if (!alive[t]) continue;
    const vs = [tri[t*3], tri[t*3+1], tri[t*3+2]], slots = [], used = new Set();
    for (let e = 0; e < 3; e++) {
      const a = vs[e], b = vs[(e+1)%3], c = vs[(e+2)%3], lo = Math.min(a, b), hi = Math.max(a, b), k = lo * 4194304 + hi;
      used.add(k);
      const h = hard.get(k)?.get(t); if (!h) continue;
      const len = Math.hypot(V[a*3]-V[b*3], V[a*3+1]-V[b*3+1], V[a*3+2]-V[b*3+2]);
      const d = [0, 0, 0]; d[(e+2)%3] = area[t] / len;
      const n = []; n[e] = a === lo ? h[0] : h[1]; n[(e+1)%3] = a === lo ? h[1] : h[0]; n[(e+2)%3] = half(h[0], h[1]);
      slots.push({ d, n });
    }
    // Kanten, die das Dreieck nur an einer Ecke berühren (sonst Lücken an den Diagonalen)
    for (let e = 0; e < 3 && slots.length < 4; e++) {
      const v = vs[e];
      for (const it of vHard.get(v) || []) {
        if (slots.length >= 4 || used.has(it.k) || ndot(t, it.t) < 0.999) continue;
        let ex = V[it.w*3]-V[v*3], ey = V[it.w*3+1]-V[v*3+1], ez = V[it.w*3+2]-V[v*3+2]; const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
        const d = [0, 0, 0]; let ok = true;
        for (const f of [(e+1)%3, (e+2)%3]) {
          const wx = V[vs[f]*3]-V[v*3], wy = V[vs[f]*3+1]-V[v*3+1], wz = V[vs[f]*3+2]-V[v*3+2], s = wx*ex + wy*ey + wz*ez;
          if (s < -0.001) ok = false;
          d[f] = Math.hypot(wx - s*ex, wy - s*ey, wz - s*ez);
        }
        if (!ok) continue;
        used.add(it.k);
        const m = half(it.nv, it.nw), n = [m, m, m]; n[e] = it.nv;
        slots.push({ d, n });
      }
    }
    for (let e = 0; e < 3; e++, o++) {
      const v = vs[e];
      pos[o*3] = V[v*3]; pos[o*3+1] = V[v*3+1]; pos[o*3+2] = V[v*3+2];
      for (let i = 0; i < 3; i++) nor[o*4+i] = q16(sn[t*9+e*3+i]);
      slots.forEach((s, i) => { dist[o*4+i] = s.d[e]; for (let j = 0; j < 3; j++) E[i][o*4+j] = q8(s.n[e][j]); });
    }
  }
  for (const [x, y, z, h] of found) {
    const f = (h - AIR) / STUD_H;
    for (let i = 0; i < sv; i++, o++) {
      pos[o*3] = sg.pos[i*3] + x; pos[o*3+1] = sg.pos[i*3+1] * f + y; pos[o*3+2] = sg.pos[i*3+2] + z;
      for (let j = 0; j < 3; j++) nor[o*4+j] = q16(sg.nor[i*3+j]);
      stud[o*2] = sg.pos[i*3] / STUD_R; stud[o*2+1] = sg.pos[i*3+2] / STUD_R;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  geo.setAttribute('aDist', new THREE.BufferAttribute(dist, 4));
  geo.setAttribute('aStud', new THREE.BufferAttribute(stud, 2));
  E.forEach((e, i) => geo.setAttribute('aE' + i, new THREE.BufferAttribute(e, 4, true)));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  geo.userData.studs = found.length;
  return geo;
}

export function fromBuffer(g, opts) {
  const n = g.index ? g.toNonIndexed() : g;
  return prepareGeometry(n.attributes.position.array, opts);
}

// ─── Prozedurale Texturen ────────────────────────────────────────────────────
let _surface = null, _logo = null;
function rng(seed) { return () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6D2B79F5 | 0) >>> 0) / 4294967296; }

// RG = Normalen-Abweichung (Kratzer, leichte Welligkeit), B = Rauheit (Fingerabdrücke, Abrieb)
function surfaceTexture() {
  if (_surface) return _surface;
  const S = 1024, r = rng(4711);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
  const h = mk(); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  const line = (ctx, x, y, a, len, bend, w, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const X = x + ox, Y = y + oy;
      if (X < -len || Y < -len || X > S + len || Y > S + len) continue;
      ctx.beginPath(); ctx.moveTo(X, Y);
      ctx.quadraticCurveTo(X + Math.cos(a + bend) * len / 2, Y + Math.sin(a + bend) * len / 2, X + Math.cos(a) * len, Y + Math.sin(a) * len);
      ctx.stroke();
    }
  };
  for (let i = 0; i < 520; i++) line(h, r()*S, r()*S, r()*6.28, 20 + r()*r()*190, (r()-.5)*.35, .7 + r()*.5, `rgba(0,0,0,${.06 + r()*.16})`);
  for (let i = 0; i < 34; i++) line(h, r()*S, r()*S, r()*6.28, 50 + r()*230, (r()-.5)*.25, 1.2 + r()*1.1, `rgba(0,0,0,${.3 + r()*.35})`);
  const g = mk(); g.fillStyle = '#404040'; g.fillRect(0, 0, S, S);
  const blob = (x, y, R, col) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
    const X = x+ox, Y = y+oy; if (X < -R || Y < -R || X > S+R || Y > S+R) continue;
    const gr = g.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(X-R, Y-R, 2*R, 2*R); } };
  for (let i = 0; i < 70; i++) blob(r()*S, r()*S, 60 + r()*170, r() < .6 ? `rgba(255,255,255,${.03 + r()*.09})` : `rgba(0,0,0,${.05 + r()*.12})`);
  for (let f = 0; f < 5; f++) {               // angedeutete Fingerabdrücke
    const x = r()*S, y = r()*S, a = r()*3.14;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) for (let k = 3; k < 15; k++) {
      g.strokeStyle = `rgba(255,255,255,${.10 * (1 - k/17)})`; g.lineWidth = 2.6; g.beginPath(); g.ellipse(x+ox, y+oy, k*5.2, k*7.4, a, 0, 6.29); g.stroke();
    }
  }
  for (let i = 0; i < 300; i++) line(g, r()*S, r()*S, r()*6.28, 20 + r()*150, (r()-.5)*.3, 1.2, `rgba(255,255,255,${.08 + r()*.2})`);
  const H = h.getImageData(0, 0, S, S).data, G = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4);
  const at = (x, y) => H[(((y + S) % S) * S + (x + S) % S) * 4];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    out[i]   = Math.max(0, Math.min(255, 128 + (at(x-1, y) - at(x+1, y)) * 1.2));
    out[i+1] = Math.max(0, Math.min(255, 128 + (at(x, y-1) - at(x, y+1)) * 1.2));
    out[i+2] = G[i]; out[i+3] = 255;
  }
  _surface = new THREE.DataTexture(out, S, S);
  return finishTex(_surface);
}
function finishTex(t, wrap = THREE.RepeatWrapping) {
  t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Erhabener Schriftzug auf den Noppen als Normal-Map
function logoTexture() {
  if (_logo) return _logo;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.filter = 'blur(1.6px)'; x.fillStyle = '#fff';
  x.font = 'italic 900 62px "Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('BRICK', S/2 - 2, S/2 + 3, 196);
  const H = x.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4);
  const at = (X, Y) => H[(Math.min(S-1, Math.max(0, Y)) * S + Math.min(S-1, Math.max(0, X))) * 4];
  for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
    const i = (Y * S + X) * 4;
    out[i] = 128 + (at(X-1, Y) - at(X+1, Y)) * .48; out[i+1] = 128 + (at(X, Y-1) - at(X, Y+1)) * .48; out[i+2] = at(X, Y); out[i+3] = 255;
  }
  _logo = new THREE.DataTexture(out, S, S);
  return finishTex(_logo, THREE.ClampToEdgeWrapping);
}

// ─── Material ────────────────────────────────────────────────────────────────
export const uniforms = { uBevel: { value: 0.03 }, uWear: { value: 1 }, uTexel: { value: 0.001 }, uCalm: { value: 1 } };

// calm: für Transparentes. Winzige Lichtspitzen an Rundungen springen beim Bewegen von Pixel zu Pixel → rauer, wo sich
// die Fläche stark krümmt, und Spitzen kappen, bevor Kantenglättung und Bloom sie verteilen.
function patch(mat, { wear = 1, calm = false } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, { tSurface: { value: surfaceTexture() }, tLogo: { value: logoTexture() }, uWearM: { value: wear } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aDist; attribute vec2 aStud; attribute vec3 aE0, aE1, aE2, aE3;
        varying vec4 vDist; varying vec2 vStud; varying vec3 vE0, vE1, vE2, vE3, vOP, vON; varying vec3 vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vDist = aDist; vStud = aStud; vE0 = aE0; vE1 = aE1; vE2 = aE2; vE3 = aE3; vOP = position; vON = normal;
        vec4 org = modelMatrix * vec4(0., 0., 0., 1.);
        #ifdef USE_INSTANCING
          org = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        #endif
        vSeed = fract(sin(vec3(dot(org.xyz, vec3(12.99, 78.23, 37.72)), dot(org.xyz, vec3(39.35, 11.14, 83.16)), dot(org.xyz, vec3(73.16, 52.23, 9.15)))) * 43758.547);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform mat3 normalMatrix; uniform sampler2D tSurface, tLogo; uniform float uBevel, uWear, uWearM, uTexel, uCalm;
        varying vec4 vDist; varying vec2 vStud; varying vec3 vE0, vE1, vE2, vE3, vOP, vON; varying vec3 vSeed;`)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
        vec3 oN = normalize(vON);
        float px = length(vViewPosition) * uTexel;                       // Pixelgröße in Studs
        float bev = clamp(px * 1.1, uBevel, uBevel * 2.4);               // Fase bleibt auch aus der Ferne sichtbar
        vec4 bw = 1.0 - clamp(vDist / bev, 0.0, 1.0);
        vec3 bN = oN + bw.x * (vE0 - oN) + bw.y * (vE1 - oN) + bw.z * (vE2 - oN) + bw.w * (vE3 - oN);
        bN = normalize(mix(oN, bN, step(0.001, dot(bN, bN))));
        float edge = max(max(bw.x, bw.y), max(bw.z, bw.w));
        vec3 nonPerturbedNormal = normalize(normalMatrix * bN) * faceDirection;`)
      .replace('#include <normal_fragment_maps>', `
        vec3 aN = abs(oN); vec2 suv; vec3 tU, tV;
        if (aN.y > aN.x && aN.y > aN.z) { suv = vOP.xz; tU = vec3(1.,0.,0.); tV = vec3(0.,0.,1.); }
        else if (aN.x > aN.z) { suv = vOP.zy; tU = vec3(0.,0.,1.); tV = vec3(0.,1.,0.); }
        else { suv = vOP.xy; tU = vec3(1.,0.,0.); tV = vec3(0.,1.,0.); }
        vec2 so = vSeed.xy * 7.0 + aN.zx * 3.1;
        vec3 sf = texture2D(tSurface, suv * 0.29 + so).xyz;
        vec3 sf2 = texture2D(tSurface, suv.yx * 0.11 + so.yx).xyz;
        float wear = uWear * uWearM;
        vec2 dn = ((sf.xy - 0.50196) * 0.24 + (sf2.xy - 0.50196) * 0.12) * wear;
        // Spritzguss ist nie ganz plan: jede Fläche minimal verkippt/gewölbt
        dn += (vSeed.yz - 0.5) * 0.012 + sin(suv * 2.1 + vSeed.xy * 6.28) * 0.006;
        float logoH = 0.0;
        if (max(abs(vStud.x), abs(vStud.y)) < 0.98 && oN.y > 0.98) {
          vec3 lg = texture2D(tLogo, vStud * 0.5 + 0.5).xyz;
          dn += (lg.xy - 0.50196) * 1.5; logoH = lg.z;
        }
        vec3 pN = normalize(bN + tU * dn.x + tV * dn.y);
        vec3 normal = normalize(normalMatrix * pN) * faceDirection;
        roughnessFactor = clamp(roughnessFactor + ((sf.z - 0.27) * 0.32 + (sf2.z - 0.27) * 0.4 + edge * 0.06) * wear, 0.06, 1.0);
        diffuseColor.rgb *= 1.0 + (vSeed.z - 0.5) * 0.045;               // Chargen-Schwankung
        diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.55, 1.0, edge);    // Fuge zwischen Steinen
        ${calm ? 'vec3 kr = fwidth(bN); roughnessFactor = max(roughnessFactor, uCalm * min(0.42, 1.1 * sqrt(dot(kr, kr))));' : ''}`);
    if (calm) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        float lm = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), lk = lm > 0.7 ? 0.7 + 0.5 * (1.0 - exp((0.7 - lm) / 0.5)) : lm;
        outgoingLight *= mix(1.0, lk / max(lm, 1e-4), uCalm);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'brick-abs-1' + (calm ? 'c' : '');
  return mat;
}

export function plasticMaterial(color, o = {}) {
  return patch(new THREE.MeshPhysicalMaterial({ color, roughness: 0.21, metalness: 0, ior: 1.52, side: THREE.DoubleSide, ...o }), o.userData || {});
}
export function metalMaterial(color) {
  return patch(new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.92, side: THREE.DoubleSide }));
}
export function transMaterial(color) {
  const c = new THREE.Color(color);
  return patch(new THREE.MeshPhysicalMaterial({
    color: c.clone().lerp(new THREE.Color(1, 1, 1), 0.3), roughness: 0.06, ior: 1.5, transmission: 1, thickness: 0.35,
    attenuationColor: c, attenuationDistance: 1.6, specularIntensity: 1, side: THREE.DoubleSide,
  }), { wear: 0.6, calm: true });
}
export function lightMaterial(color, emissive) {
  return patch(new THREE.MeshPhysicalMaterial({ color, emissive, emissiveIntensity: 1.6, roughness: 0.2, side: THREE.DoubleSide }), { wear: 0.6 });
}

// ─── Studio-Umgebung (Softboxen) für Reflexionen ─────────────────────────────
export function studioEnvironment(renderer, night = false) {
  const s = new THREE.Scene(), k = night ? 0.05 : 1;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { k: { value: k }, n: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform float k, n; void main(){ float y = normalize(p).y;
      vec3 c = mix(vec3(.40,.39,.37), vec3(.40,.44,.50), smoothstep(-.1,.25,y)); c = mix(c, vec3(.26,.30,.37), smoothstep(.25,1.,y));
      c = mix(c, vec3(.12,.12,.12), smoothstep(-.05,-.75,y)); gl_FragColor = vec4(mix(c, c * vec3(.45,.65,1.4), n) * k, 1.); }`,
  }));
  s.add(dome);
  const box = (x, y, z, w, h, i, col = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i * k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(6, 26, 4, 24, 15, 5.5, 0xfffaf0);           // große Deckenbox
  box(28, 13, 14, 9, 22, 6, 0xfff1dc);            // Key rechts
  box(-30, 11, 8, 6, 24, 4.2, 0xdfeaff);          // kühle Kante links
  box(-8, 9, -30, 26, 7, 3.2, 0xffffff);          // Gegenlicht hinten
  for (let i = -1; i <= 1; i++) box(i * 9, 10, 31, 6, 13, 2.4, 0xf4f8ff);   // Fensterreihe vorn
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, 0.012, 0.1, 100);
  g.dispose(); s.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); });
  return rt.texture;
}

// ─── Pipeline: AO + Bloom + progressive Verfeinerung im Stillstand ───────────
// Sammelt die versetzten Einzelbilder unsichtbar und blendet erst das ruhige Ergebnis weich ein.
// Ändert sich nur die Szene (nicht die Kamera), bleibt das weiche Bild überall stehen, wo sich nichts geändert hat.
class AccumulatePass extends Pass {
  constructor(max) {
    super();
    this.max = max; this.hidden = 14; this.count = 0; this.fresh = true;
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.acc = [rt(), rt()]; this.sharp = rt(); this.start = [rt()]; this.shown = rt();
    const mat = (uniforms, body) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D a, b, c; uniform float w; uniform vec2 px;' + body });
    this.mix = mat({ a: { value: null }, b: { value: null }, w: { value: 1 } },
      'void main(){ vec4 n = min(texture2D(b, u), vec4(12.)); gl_FragColor = w >= 1. ? n : mix(texture2D(a, u), n, w); }');
    // a: zuletzt gezeigt, b: neues scharfes Bild, c: altes scharfes Bild
    this.keep = mat({ a: { value: null }, b: { value: null }, c: { value: null }, px: { value: new THREE.Vector2() } },
      `float d(vec2 o){ vec3 v = abs(min(texture2D(b, u + o * px), vec4(12.)) - texture2D(c, u + o * px)).rgb; return max(v.r, max(v.g, v.b)); }
       void main(){ float m = d(vec2(0.)); for (int i = 0; i < 8; i++) { float t = float(i) * .7854; vec2 e = vec2(cos(t), sin(t)); m = max(m, max(d(e * 4.), d(e * 9.))); }
       gl_FragColor = mix(texture2D(a, u), min(texture2D(b, u), vec4(12.)), smoothstep(.006, .03, m)); }`);
    this.q = new FullScreenQuad(this.mix);
  }
  setSize(w, h) { [...this.acc, ...this.start, this.sharp, this.shown].forEach(r => r.setSize(w, h)); this.keep.uniforms.px.value.set(1 / w, 1 / h); this.count = 0; this.fresh = true; }
  blend(r, a, b, w, out) { const u = this.mix.uniforms; u.a.value = a?.texture ?? null; u.b.value = b.texture; u.w.value = w; this.q.material = this.mix; r.setRenderTarget(out); this.q.render(r); }
  render(r, write, read) {
    if (!this.count) {
      if (this.fresh) this.blend(r, null, read, 1, this.start[0]);
      else {
        const u = this.keep.uniforms; u.a.value = this.shown.texture; u.b.value = read.texture; u.c.value = this.sharp.texture;
        this.q.material = this.keep; r.setRenderTarget(this.start[0]); this.q.render(r);
      }
      this.blend(r, null, read, 1, this.sharp); this.fresh = false;
    }
    this.blend(r, this.acc[0], read, 1 / (this.count + 1), this.acc[1]); this.acc.reverse(); this.count++;
    const t = Math.min(1, Math.max(0, (this.count - this.hidden) / (this.max - this.hidden)));
    this.blend(r, this.start[0], this.acc[0], t * t * (3 - 2 * t), this.shown);
    this.blend(r, null, this.shown, 1, write);
  }
}

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// Toleranz, weil die Dämpfung der Kamerasteuerung sehr lange minimal nachläuft
const differs = (a, b) => a.elements.some((v, i) => Math.abs(v - b.elements[i]) > 2e-4);

export function createPipeline(renderer, scene, camera, sun, { ao = true, maxSamples = 48 } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, size.x, size.y);
  const gs = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => gs(Math.ceil(w / 2), Math.ceil(h / 2));   // AO in halber Auflösung
  // Hintergrundbild aus dem Normalen-Durchlauf heraushalten (würde dort als Würfel um die Kamera gezeichnet)
  const ro = gtao.renderOverride.bind(gtao);
  gtao.renderOverride = (...a) => { const b = scene.background; scene.background = null; ro(...a); scene.background = b; };
  gtao.normalMaterial.side = THREE.DoubleSide;
  gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.85; gtao.enabled = ao; composer.addPass(gtao);
  const bloom = new UnrealBloomPass(size.clone(), 0.12, 0.6, 1.4); composer.addPass(bloom);
  const acc = new AccumulatePass(maxSamples); composer.addPass(acc);
  composer.addPass(new OutputPass());

  const base = sun.position.clone();
  const last = new THREE.Matrix4(), lastP = new THREE.Matrix4();
  let shadowDirty = true;
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const api = {
    composer, gtao, bloom, sunSpread: 0.075, lastMove: 0, aperture: 0.004, focus: null,
    invalidate(shadow = true) { acc.count = 0; if (shadow) shadowDirty = true; },
    setSize(w, h, pr) { renderer.setPixelRatio(pr); renderer.setSize(w, h); composer.setPixelRatio(pr); composer.setSize(w, h); acc.count = 0; },
    get samples() { return acc.count; },
    // rendert nur, wenn sich etwas geändert hat oder noch verfeinert wird → true, wenn gerendert
    render() {
      camera.updateMatrixWorld();
      const moved = differs(last, camera.matrixWorld) || differs(lastP, camera.projectionMatrix);
      if (moved) api.lastMove = performance.now();
      if (moved) { acc.count = 0; acc.fresh = true; }
      if (acc.count && performance.now() - api.lastMove < 300) return false;     // Kamera erst ausrollen lassen
      if (acc.count >= maxSamples) return false;
      if (moved) { last.copy(camera.matrixWorld); lastP.copy(camera.projectionMatrix); }
      const i = acc.count, s = renderer.getSize(size);
      uniforms.uTexel.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / (s.y * renderer.getPixelRatio());
      const home = camera.position.clone();
      if (i > 0) {
        // Subpixel-Versatz (Kantenglättung) + Punkt auf der Lichtscheibe (weiche Schatten)
        // + Punkt auf der Linse: Tisch und Zimmer werden weich, das Modell am Blickpunkt bleibt scharf
        const pr = renderer.getPixelRatio(), dist = api.focus ? api.focus() : 0, R0 = dist * api.aperture * Math.sqrt(halton(i, 7)), A = i * 2.399963 + 1;
        const lx = R0 * Math.cos(A), ly = R0 * Math.sin(A), f = dist ? s.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist) : 0;
        camera.position.addScaledVector(t1.setFromMatrixColumn(camera.matrixWorld, 0), lx).addScaledVector(t2.setFromMatrixColumn(camera.matrixWorld, 1), ly);
        camera.setViewOffset(s.x, s.y, (halton(i, 2) - .5) / pr - lx * f, (halton(i, 3) - .5) / pr + ly * f, s.x, s.y);
        const r = Math.sqrt(halton(i, 5)) * base.length() * api.sunSpread, a = i * 2.399963;
        t1.set(0, 1, 0).cross(base).normalize(); t2.copy(base).cross(t1).normalize();
        sun.position.copy(base).addScaledVector(t1, r * Math.cos(a)).addScaledVector(t2, r * Math.sin(a));
      } else sun.position.copy(base);
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = i > 0 || shadowDirty || api._jittered;
      if (shadowDirty) scene.traverse(o => { if (o.isPointLight) o.shadow.needsUpdate = true; });   // Leuchtsteine: nur bei Änderungen neu
      api._jittered = i > 0; shadowDirty = false;
      composer.render();
      if (i > 0) { camera.position.copy(home); camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
      return true;
    },
  };
  return api;
}

export { STUD_R, STUD_H };

// ─── Katalog-JSON (LDraw-Bake) → fertige Geometrie samt Footprint ────────────
const LDU = 1 / 20, GAP = 0.012;            // GAP: echte Steine sind je 0,1 mm kleiner als das Raster
// base: feste Unterkante (LDU) für Teile, bei denen etwas unter oder neben dem Raster übersteht; Mitte = LDraw-Ursprung
export function catalogGeometry(d, { studSegs, base } = {}) {
  const n = d.indices.length, P = new Float32Array(n * 3), p = d.positions;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) {
    const j = d.indices[i] * 3, x = p[j] * LDU, y = -p[j + 1] * LDU, z = -p[j + 2] * LDU;   // 180° um X
    P[i*3] = x; P[i*3+1] = y; P[i*3+2] = z;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  if (base !== undefined) y0 = -base * LDU;
  const cx = base !== undefined ? 0 : (x0 + x1) / 2, cz = base !== undefined ? 0 : (z0 + z1) / 2;
  for (let i = 0; i < n; i++) { P[i*3] -= cx; P[i*3+1] -= y0; P[i*3+2] -= cz; }
  const geo = prepareGeometry(P, { studSegs: studSegs || (n > 60000 ? 16 : 32) });
  const py = geo.attributes.position; for (let i = 0; i < py.count; i++) if (Math.abs(py.array[i*3+1]) < 1e-4) py.array[i*3+1] = AIR / 2;
  const sx = x1 - x0, sz = z1 - z0;
  const a = geo.attributes.position, fx = sx > .5 ? (sx - GAP) / sx : 1, fz = sz > .5 ? (sz - GAP) / sz : 1;
  for (let i = 0; i < a.count; i++) { a.array[i*3] *= fx; a.array[i*3+2] *= fz; }
  return { geo, sx, sy: y1 - y0, sz };
}

// ─── Thumbnails: linke Hälfte = Lichtanteil auf Weiß, rechte Hälfte = Glanz ──
// Ergebnis = Farbe × Licht + Glanz, dadurch in jeder Steinfarbe einfärbbar.
const S2L = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const L2S = new Uint8ClampedArray(4096).map((_, i) => { const c = i / 4095; return 255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055); });
let _tc = null;
export function tintThumb(img, canvas, linear, alpha = 1) {
  const w = img.naturalWidth / 2, h = img.naturalHeight;
  _tc ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  _tc.canvas.width = w * 2; _tc.canvas.height = h; _tc.drawImage(img, 0, 0);
  const s = _tc.getImageData(0, 0, w * 2, h).data;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'), out = ctx.createImageData(w, h), o = out.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w * 2 + x) * 4, k = (y * w + x) * 4, a = s[i + 3];
    if (!a) continue;
    const L = S2L[s[i]] * 1.25, G = S2L[s[i + w * 4]];
    for (let c = 0; c < 3; c++) o[k + c] = L2S[Math.min(4095, (linear[c] * L + G) * 4095) | 0];
    o[k + 3] = a * alpha;
  }
  ctx.putImageData(out, 0, 0);
}
