import * as T from 'three';
import { loadFjord } from './fjord.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';
import { Engine } from '../chess/engine.js';
import { think } from '../chess/levels.js';
import { clock, tick, tween, wait, ease, cancelAll, rnd } from './clock.js';
import { loadFigures, Fig, COL } from './figures.js';
import { buildHall, sq, toSq } from './hall.js';
import { FX } from './fx.js';
import { Post } from './post.js';
import { Battle, Director } from './battle.js';
import { snd } from './sound.js';
import { t, lang, setLang, applyLang } from './i18n.js';

const $ = (s) => document.querySelector(s), low = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('grimvault.' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('grimvault.' + k, JSON.stringify(v)) };

// ---------- App-Hülle ----------
// In der iOS-/Mac-App liegen Menü und Einstellungen nativ über der Szene; say() meldet Ereignisse an Swift, __app nimmt Befehle an
const shell = window.webkit?.messageHandlers?.grim, say = (e, d) => shell?.postMessage({ e, ...d }); let slow = shell ? 17.9 : 25, idle = false, stats = false, fr = [], frT = 0;
if (shell) document.documentElement.classList.add('app');

// ---------- Bühne ----------
const renderer = new T.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.info.autoReset = false;
const scene = new T.Scene(); scene.background = new T.Color(0x020306);
const camera = new T.PerspectiveCamera(34, 1, 0.15, 190); scene.add(camera);
const ctl = new OrbitControls(camera, renderer.domElement);
Object.assign(ctl, { enableDamping: true, enablePan: false, minPolarAngle: 0.2, maxPolarAngle: 1.36, minDistance: 9, rotateSpeed: 0.6 }); ctl.touches.ONE = T.TOUCH.ROTATE;
const figs = new Map(), dir = new Director(camera); let hall, fx, post, battle, dpr = Math.min(devicePixelRatio || 1, 1.5), W = 0, H = 0;

// ---------- Spielstand ----------
let game = new Chess(), busy = true, sel = null, legal = [], epoch = 0, started = false, over = false;
const cfg = Object.assign({ side: 'w', mode: 'ai', level: 2, fights: 'full', place: 'vault' }, store.get('cfg', {}));
let engine;

// Ort wechseln: Kulisse, Licht, Nebel, Spiegelungen und Klang
let pmrem, envRT;
function setPlace(key, first) {
  if (!hall.has(key)) key = 'vault'; if (hall.key === key) return; hall.setPlace(key); hall.step(0.01, clock.real || 1); dress();
}
function dress() {
  const P = hall.P; post.fog.mC.value.set(P.fogC); post.fog.amb.value.set(P.amb); scene.environmentIntensity = P.env; mirror(); snd.place(P); face();
}
// Spiegelungen aus der leeren Kulisse neu aufnehmen
function mirror() {
  const hid = scene.children.filter((o) => o.userData.fig || o === marks); hid.forEach((o) => { o.visible = false; });
  pmrem ??= new T.PMREMGenerator(renderer); scene.position.y = -2.5; const old = envRT; envRT = pmrem.fromScene(scene, 0.02, 0.1, 80); scene.position.y = 0; scene.environment = envRT.texture; old?.dispose(); hid.forEach((o) => { o.visible = true; });
  hall.shadows(true);
}
// Drache und Polarlicht liegen immer gegenüber vom Spieler; zu zweit bleibt der Ort stehen
function face() { if (hall.face(started && cfg.mode !== 'two' && view === 'b' ? -1 : 1)) mirror(); }
// Shader der neuen Kulisse parallel übersetzen, für Brett- und Kampflicht. Ohne das wartet das erste Bild auf dem iPhone mehrere Sekunden
let warming = false, moving = null;
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function warm() {
  const old = renderer.getRenderTarget(); renderer.setRenderTarget(post.rt); // Ausgabeformat gehört zum Shader
  for (const fight of [true, false]) { hall.mode(fight); renderer.compile(scene, camera); }
  renderer.setRenderTarget(old); const t0 = performance.now();
  while (performance.now() - t0 < 20000 && renderer.info.programs.some((p) => !p.isReady())) await nap(15);
  hold();
}
// Fertige Shader nie freigeben: sonst übersetzt three sie bei jedem Neuaufstellen und bei jeder Rückkehr an einen Ort noch einmal.
// Nur eingebaute Materialien: ShaderMaterial bekommt bei jedem Neubau eine neue Nummer im Schlüssel und würde sich ansammeln
function hold() { for (const p of renderer.info.programs) if (!p.held && !/^\d/.test(p.cacheKey)) { p.held = true; p.usedTimes++; } }
// Die anderen Orte schon im Menü vorbereiten: unsichtbar bauen, Shader im Hintergrund übersetzen, jedes Teil einmal auf eine winzige Fläche zeichnen.
// Der Entwurf liegt auf Ebene 4, gezeichnet wird Ebene 3. Ohne das dauert der allererste Besuch auf dem iPhone bis zu 10 s
const wings = new T.Group(); scene.add(wings); const prep = { on: false, done: [] };
async function prepare() {
  const cam = new T.PerspectiveCamera(50, 1, 0.1, 200), hf = { type: T.HalfFloatType }; cam.layers.set(3); cam.position.set(0, 12, 24); cam.lookAt(0, 0, 0);
  const rts = [new T.WebGLRenderTarget(8, 8, { ...hf, samples: 2, depthTexture: new T.DepthTexture(8, 8, T.UnsignedIntType) }), new T.WebGLRenderTarget(8, 8, hf)]; // wie Bild und wie Spiegelung
  const free = async () => { do await Promise.race([new Promise((r) => requestAnimationFrame(r)), nap(250)]); while (started || moving || document.hidden || window.__grim.paused); };
  // Arbeit in kleinen Stücken zwischen zwei Bildern, danach ist alles wieder wie vorher
  const slices = async (list, fn, budget = 5) => { for (let i = 0; i < list.length;) { await free(); const t = performance.now(), sm = renderer.shadowMap, old = renderer.getRenderTarget(); sm.autoUpdate = false; try { do fn(list[i++]); while (i < list.length && performance.now() - t < budget); } finally { sm.autoUpdate = true; renderer.setRenderTarget(old); hall.mode(false); } } };
  prep.on = true;
  try {
    scene.traverse((o) => { if (o.isLight) o.layers.enable(3); });
    for (const key of hall.places) {
      await free(); if (hall.key === key || prep.done.includes(key)) continue;
      hall.draft(key, wings); const all = []; wings.traverse((o) => { o.layers.set(4); o.visible = true; if (o.material) { o.frustumCulled = false; all.push(o); } });
      const jobs = [false, true].flatMap((fight) => all.map((o) => ({ o, fight })));
      await slices(jobs, ({ o, fight }) => { hall.mode(fight); renderer.setRenderTarget(rts[0]); const kids = o.children; o.children = []; try { renderer.compile(o, cam, scene); } finally { o.children = kids; } });
      while (renderer.info.programs.some((p) => !p.isReady())) await nap(30);
      hold();
      // Je Shader und Zeichenart reicht ein Teil. Die Grafikkarte übersetzt erst beim Zeichnen, die eigene Uhr merkt davon nichts, deshalb nur eins pro Bild
      const seen = new Set(), once = jobs.filter(({ o, fight }) => { const k = [fight, ...[].concat(o.material).map((m) => [renderer.properties.get(m).currentProgram?.id ?? m.id, m.side, m.blending, m.transparent, m.depthWrite, m.depthTest])].join() + Object.keys(o.geometry.attributes); return !seen.has(k) && seen.add(k); }); prep.jobs = (prep.jobs || 0) + once.length;
      await slices(once, ({ o, fight }) => { hall.mode(fight); o.layers.set(3); for (const rt of fight ? [rts[0]] : rts) { renderer.setRenderTarget(rt); renderer.render(scene, cam); } o.layers.set(4); }, 0);
      hall.scrap(wings); prep.done.push(key);
    }
  } catch (e) { console.warn('Vorbereitung abgebrochen', e); } finally { hall.scrap(wings); rts.forEach((r) => { r.depthTexture?.dispose(); r.dispose(); }); prep.on = false; }
}
async function travel(key) { warming = true; try { hall.setPlace(key); hall.step(0.01, clock.real || 1); await warm(); dress(); } finally { warming = false; } }
// Ort mit Blende wechseln. Wer währenddessen noch einmal wählt, landet am zuletzt gewählten Ort
function goPlace(key) {
  cfg.place = hall.has(key) ? key : 'vault'; $('#fade').classList.add('on'); say('busy', { on: true });
  return moving ??= (async () => {
    try { await nap(200); while (hall.key !== cfg.place) await travel(cfg.place); await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), nap(300)]); }
    finally { moving = null; $('#fade').classList.remove('on'); say('busy', { on: false }); }
  })();
}

// Auflösung setzen, ohne die Kamera zu bewegen (auch beim automatischen Nachregeln)
function fit() {
  W = innerWidth; H = innerHeight; dpr = Math.min(dpr, Math.sqrt(2.1e6 / (W * H))); renderer.setPixelRatio(1); renderer.setSize(Math.round(W * dpr), Math.round(H * dpr), false); post?.resize(W, H, dpr); camera.aspect = W / H; camera.updateProjectionMatrix();
  if (fx) { fx.setHeight(H * dpr); hall.motes.uniforms.h.value = H * dpr; }
}
function resize() {
  fit(); if (post && !dir.on && !flying) { const v = homeView(); ctl.maxDistance = Math.max(30, v.p.length() + 4); if (started) { camera.position.copy(v.p); ctl.target.copy(v.c); } }
}
// Kamerastand, bei dem das ganze Brett ins Bild passt; in allen Orten gleich
function homeView(side = view) {
  const s = side === 'w' ? 1 : -1, tall = camera.aspect < 0.8, el = tall ? 0.8 : 0.52, vf = 17 * Math.PI / 180, hf = Math.atan(Math.tan(vf) * camera.aspect);
  const d = Math.max(19 / (2 * Math.tan(hf)) + 4.5, (tall ? 19 : 16.2) / (2 * Math.tan(vf)) * 1.25), p = new T.Vector3(0, Math.sin(el) * d, Math.cos(el) * d * s), l = new T.Vector3(0, 0, (tall ? -4 : -6.6) * s), c = new T.Vector3();
  // c ist der Drehpunkt (Brettmitte), l der Blickpunkt; lift hebt den Blick beim Drehen immer um denselben Winkel zur Kulisse
  lift = c.clone().sub(p).angleTo(l.clone().sub(p)); return { p, l, c };
}
// Nach einer Weile ohne Berührung gleitet die Kamera im Bogen zurück in die Standardansicht
let lift = 0, homing = 0, touched = false, held = false, lastT = 0; const sA = new T.Spherical(), sB = new T.Spherical(), vA = new T.Vector3();
ctl.addEventListener('start', () => { held = touched = true; homing = 0; }); ctl.addEventListener('end', () => { held = false; lastT = clock.real; });
function orbit(real) {
  if (touched && !held && !homing && clock.real - lastT > 8) homing = 0.001;
  if (homing) {
    const v = homeView(); homing = Math.min(1, homing + real * 1.2); const k = (1 - Math.exp(-real * 3.2)) * homing * homing; sA.setFromVector3(vA.copy(camera.position).sub(ctl.target)); sB.setFromVector3(vA.copy(v.p).sub(v.c));
    const dt = Math.atan2(Math.sin(sB.theta - sA.theta), Math.cos(sB.theta - sA.theta)), dp = sB.phi - sA.phi, dr = sB.radius - sA.radius; sA.theta += dt * k; sA.phi += dp * k; sA.radius += dr * k; ctl.target.lerp(v.c, k); camera.position.setFromSpherical(sA).add(ctl.target);
    if (Math.abs(dt) + Math.abs(dp) + Math.abs(dr) * 0.1 < 0.002) { homing = 0; touched = false; }
  }
  ctl.update(); if (lift) camera.rotateX(lift);
}
let view = 'w', flying = false, pause = 0;
async function fly(v, d = 1.1) {
  flying = true; dir.wasOn = dir.on; dir.on = false; ctl.enabled = false; const p0 = camera.position.clone(), f0 = camera.fov, l0 = started && dir.wasOn ? dir.look.clone() : camera.getWorldDirection(new T.Vector3()).multiplyScalar(12).add(p0), lk = new T.Vector3(), d0 = post.c.dof.value, e = epoch;
  await tween(d, (k) => { camera.position.lerpVectors(p0, v.p, k); camera.position.y += Math.sin(Math.PI * k) * 1.2; camera.lookAt(lk.lerpVectors(l0, v.l, Math.min(1, k * 1.5))); camera.fov = f0 + (34 - f0) * k; camera.updateProjectionMatrix(); post.c.dof.value = d0 * (1 - k); });
  if (e !== epoch) return; ctl.target.copy(v.c); camera.position.copy(v.p); flying = false; ctl.enabled = true;
}
let saved = null; const back = () => { fly(saved || homeView()); };

// ---------- Figuren ----------
const add = (color, type, s) => { const F = new Fig(color, type); F.root.position.copy(sq(s)); F.root.rotation.y = color === 'w' ? Math.PI : 0; F.root.userData.fig = true; scene.add(F.root); figs.set(s, F); return F; };
function sync() { for (const F of figs.values()) F.dispose(); figs.clear(); for (const r of game.board()) for (const p of r) if (p) add(p.color, p.type, p.square); }

// ---------- Markierungen ----------
const marks = new T.Group(); scene.add(marks); const markM = {};
function markTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = x.shadowColor = '#fff'; x.shadowBlur = 12;
  if (kind === 'dot') { x.beginPath(); x.arc(64, 64, 15, 0, 7); x.fill(); x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 27, 0, 7); x.stroke(); }
  if (kind === 'hit') { x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 48, 0, 7); x.stroke(); x.lineWidth = 6; for (let i = 0; i < 4; i++) { x.save(); x.translate(64, 64); x.rotate(i * Math.PI / 2 + Math.PI / 4); x.beginPath(); x.moveTo(0, -56); x.lineTo(0, -34); x.stroke(); x.restore(); } }
  if (kind === 'sel') { x.lineWidth = 6; x.strokeRect(12, 12, 104, 104); x.globalAlpha = 0.28; x.fillRect(12, 12, 104, 104); }
  if (kind === 'last') { x.globalAlpha = 0.5; x.fillRect(12, 12, 104, 104); }
  return new T.CanvasTexture(c);
}
function mark(s, kind, col, k = 1.6) { const key = kind + col; markM[key] ??= new T.MeshBasicMaterial({ map: markTex(kind), color: new T.Color(col).multiplyScalar(k), transparent: true, depthWrite: false, blending: T.AdditiveBlending }); const m = new T.Mesh(markG, markM[key]); m.position.copy(sq(s)).setY(0.025); m.renderOrder = 2; marks.add(m);
  // Zweite, schwächere Lage ohne Tiefentest: so bleiben Zielfelder hinter Figuren sichtbar
  if (kind !== 'last') { const gk = key + 'g'; if (!markM[gk]) { markM[gk] = markM[key].clone(); Object.assign(markM[gk], { depthTest: false, opacity: kind === 'sel' ? 0.22 : 0.5 }); } const h = new T.Mesh(markG, markM[gk]); h.position.copy(m.position); h.renderOrder = 6; marks.add(h); } }
const markG = new T.PlaneGeometry(1.95, 1.95).rotateX(-Math.PI / 2);
let last = null;
function drawMarks() {
  marks.clear(); if (last) { mark(last.from, 'last', 0xc89a3c, 0.35); mark(last.to, 'last', 0xc89a3c, 0.6); }
  if (sel) { mark(sel, 'sel', 0xffc45a, 1.9); for (const m of legal) mark(m.to, m.captured ? 'hit' : 'dot', m.captured ? 0xff4a32 : 0xffd27a, m.captured ? 2.4 : 1.5); }
  if (game.inCheck()) { const k = [...figs].find(([, F]) => F.type === 'k' && F.color === game.turn()); if (k) mark(k[0], 'sel', 0xff2418, 2); }
}

// ---------- Ablauf ----------
const human = () => cfg.mode === 'two' || (cfg.mode === 'ai' && game.turn() === cfg.side);
const name = (F) => t('n_' + F.key);
const hud = {
  cine(on) { document.body.classList.toggle('cine', on); },
  fight(A, V, roll) { const e = $('#vs'); $('#vsA').textContent = name(A); $('#vsB').textContent = name(V); e.dataset.a = A.color; const n = $('#d20 b'), o = { v: 1 }; tween(0.9, (k) => { n.textContent = k < 1 ? 1 + Math.floor(rnd(20)) : roll; }); $('#d20').classList.remove('crit', 'done'); wait(0.95).then(() => { $('#d20').classList.add('done'); if (roll === 20) $('#d20').classList.add('crit'); $('#vsR').textContent = roll === 20 ? t('crit') : t('hit'); }); $('#vsR').textContent = ''; e.classList.add('on'); wait(3.4).then(() => e.classList.remove('on')); },
};
function status() {
  const c = game.turn(), el = $('#status'); el.dataset.c = c; let s;
  if (over) s = ''; else if (cfg.mode === 'demo') s = t('demoTurn', t('side_' + c)); else if (cfg.mode === 'two') s = t('turn', t('side_' + c)); else s = human() ? t('yourTurn') : t('think');
  if (!over && game.inCheck()) s = t('check') + ' ' + s; el.textContent = s;
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9 }, G = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' }, lost = { w: [], b: [] }; for (const m of game.history({ verbose: true })) if (m.captured) lost[m.color === 'w' ? 'b' : 'w'].push(m.captured);
  for (const k of ['w', 'b']) $('#lost-' + k).textContent = lost[k].sort((a, b) => V[b] - V[a]).map((x) => G[x]).join('');
  $('#undo').disabled = cfg.mode === 'demo' || !game.history().length;
}
const save = () => { store.set('game', over ? null : { pgn: game.pgn(), cfg }); };

async function play(m) {
  const e = epoch, A = figs.get(m.from), mv = game.move(m); busy = true; sel = null; legal = []; last = null; drawMarks(); status(); const to = sq(mv.to);
  const vs = mv.isEnPassant() ? mv.to[0] + mv.from[1] : mv.to, V = mv.captured ? figs.get(vs) : null; figs.delete(mv.from);
  if (V) {
    figs.delete(vs); figs.set('A', A); figs.set('V', V); const roll = Math.random() < 0.18 ? 20 : 8 + Math.floor(rnd(12));
    saved = !dir.on && !flying && started ? { p: camera.position.clone(), l: camera.getWorldDirection(new T.Vector3()).multiplyScalar(14).add(camera.position), c: ctl.target.clone() } : homeView(); battle.flat = cfg.fights === 'off'; if (!battle.flat) { ctl.enabled = false; hud.fight(A, V, roll); }
    await battle.fight(A, V, to, { crit: roll === 20, short: cfg.fights === 'short' }); figs.delete('A'); figs.delete('V'); V.dispose();
  } else {
    figs.set(mv.to, A); if (mv.isKingsideCastle() || mv.isQueensideCastle()) { const r = mv.to[1], a = (mv.isKingsideCastle() ? 'h' : 'a') + r, b = (mv.isKingsideCastle() ? 'f' : 'd') + r, R = figs.get(a); figs.delete(a); figs.set(b, R); battle.move(A, to); await battle.leap(R, sq(b), { h: 3, d: 1.3 }); fx.shake(0.4); snd.boom(0.6); fx.dust(sq(b), 16, 1.4); await battle.turn(R, R.color === 'w' ? Math.PI : 0); } else await battle.move(A, to);
  }
  if (e !== epoch) return; figs.set(mv.to, A);
  if (mv.promotion) { const F = await battle.promote(A, () => add(A.color, mv.promotion, mv.to)); A.dispose(); figs.set(mv.to, F); }
  last = { from: mv.from, to: mv.to }; drawMarks(); if (game.isGameOver()) return finish(); if (game.inCheck()) { snd.play('bell', 0.6); banner(t('checkB')); hall.pulse = 1; }
  save(); next();
}
async function next() {
  const e = epoch; busy = !human(); status(); if (cfg.mode === 'two' && started && view !== game.turn()) { view = game.turn(); await fly(homeView(), 1.3); if (e !== epoch) return; } if (!busy) return;
  const t0 = performance.now(), h = game.history({ verbose: true }), pos = h.length ? h[0].before + ' moves ' + h.map((m) => m.from + m.to + (m.promotion || '')).join(' ') : game.fen();
  let best; try { engine ||= new Engine(); best = await think(engine, pos, cfg.mode === 'demo' ? 5 : cfg.level); } catch (x) { console.warn('Engine', x); const m = game.moves({ verbose: true }); const k = m[Math.floor(rnd(m.length))]; best = k.from + k.to + (k.promotion || ''); }
  await new Promise((r) => setTimeout(r, Math.max(0, 500 - (performance.now() - t0)))); if (e !== epoch || !best) return; play({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] });
}
async function finish() {
  over = true; busy = true; save(); status(); const e = epoch, mate = game.isCheckmate(), win = game.turn() === 'w' ? 'b' : 'w';
  if (mate) { const K = [...figs.values()].find((F) => F.type === 'k' && F.color !== win); saved = homeView(); banner(t('mateB')); await battle.mate(K, win); await wait(1.2); } else await wait(0.8); if (e !== epoch) return;
  $('#endT').textContent = mate ? t('win_' + win) : t('draw'); $('#endD').textContent = mate ? (cfg.mode === 'ai' ? t(win === cfg.side ? 'youWin' : 'youLose') : t('mateD')) : t(game.isStalemate() ? 'stale' : game.isThreefoldRepetition() ? 'three' : game.isInsufficientMaterial() ? 'insuff' : 'fifty'); $('#end').dataset.c = mate ? win : ''; $('#end').classList.add('on');
}
let bT; function banner(s) { const b = $('#banner'); b.textContent = s; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(bT); bT = setTimeout(() => b.classList.remove('on'), 2000); }

function halt() { epoch++; cancelAll(); fx.clear(); battle.reset(); dir.on = false; flying = false; ctl.enabled = started; post.c.dof.value = 0; sel = null; legal = []; last = null; over = false; $('#end').classList.remove('on'); $('#promo').classList.remove('on'); $('#vs').classList.remove('on'); document.body.classList.remove('skip'); camera.fov = 34; camera.updateProjectionMatrix(); }
function start(pgn) {
  if (moving) return moving.then(() => start(pgn));
  halt(); game = new Chess(); if (pgn) game.loadPgn(pgn); const h = game.history({ verbose: true }).at(-1); if (h) last = { from: h.from, to: h.to }; sync(); drawMarks(); started = true; $('#start').classList.remove('on'); document.body.classList.add('play'); view = cfg.mode === 'ai' ? cfg.side : cfg.mode === 'two' ? game.turn() : 'w'; face(); say('play'); store.set('cfg', cfg); save(); snd.play('door', 0.8, 0.7); snd.horn(view === 'b'); busy = true; status(); const e = epoch; const s = view === 'w' ? 1 : -1; camera.position.set(-1.5 * s, 3.4, 9.5 * s); camera.lookAt(0, 4.6, -20 * s); fly(homeView(), 4.2).then(() => { if (e === epoch) { if (game.isGameOver()) finish(); else next(); } });
}
function undo() { if (cfg.mode === 'demo') return; const mid = cfg.mode === 'ai' && game.turn() !== cfg.side; halt(); game.undo(); if (cfg.mode === 'ai' && !mid) game.undo(); if (cfg.mode === 'ai' && game.turn() !== cfg.side && !game.history().length) { sync(); } sync(); const h = game.history({ verbose: true }).at(-1); if (h) last = { from: h.from, to: h.to }; drawMarks(); save(); if (cfg.mode === 'two') view = game.turn(); const v = homeView(); camera.position.copy(v.p); ctl.target.copy(v.c); camera.lookAt(v.l); next(); }

// ---------- Eingabe ----------
const ray = new T.Raycaster(), P2 = new T.Vector2(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), hp = new T.Vector3(), cap = new T.Box3();
function pickAt(x, y) {
  P2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(P2, camera); let fig = null, bd = 1e9; for (const [s, F] of figs) { const p = F.root.position, r = 0.55; cap.min.set(p.x - r, 0, p.z - r); cap.max.set(p.x + r, F.h * 0.95, p.z + r); const h = ray.ray.intersectBox(cap, hp); if (h) { const d = hp.distanceTo(camera.position); if (d < bd) { bd = d; fig = s; } } }
  const g = ray.ray.intersectPlane(ground, hp) ? toSq(hp) : null; return { fig, g };
}
function tap(x, y) {
  if (clock.scale !== 1 || dir.on) return skip(); if (busy || over || !started) return; const { fig, g } = pickAt(x, y), can = (s) => legal.filter((m) => m.to === s);
  const tgt = sel && (fig && can(fig).length ? fig : g && can(g).length ? g : null); if (tgt) { const c = can(tgt); if (c.length > 1) return askPromo(c); return play({ from: sel, to: tgt }); }
  const own = [fig, g].find((s) => s && game.get(s)?.color === game.turn()); if (own && own !== sel) { sel = own; legal = game.moves({ square: own, verbose: true }); snd.play('click', 0.4); const F = figs.get(own); F.flash(COL[F.color].magic, 0.5, 0.4); } else { sel = null; legal = []; } drawMarks();
}
function askPromo(c) { $('#promo').classList.add('on'); for (const b of $('#promo').querySelectorAll('button')) { b.textContent = t('n_' + game.turn() + b.dataset.p); b.onclick = () => { $('#promo').classList.remove('on'); play({ from: c[0].from, to: c[0].to, promotion: b.dataset.p }); }; } }
let dn = null; const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => { snd.wake(); dn = e.isPrimary ? [e.clientX, e.clientY] : null; }); cv.addEventListener('pointerup', (e) => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 7) tap(e.clientX, e.clientY); dn = null; });
cv.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || busy || dn) { if (busy) $('#tip').textContent = ''; return; } const { fig, g } = pickAt(e.clientX, e.clientY), s = fig || g, p = s && game.get(s); $('#tip').textContent = p ? `${t('n_' + p.color + p.type)} · ${t('p_' + p.type)}` : ''; cv.style.cursor = p && p.color === game.turn() || (sel && legal.some((m) => m.to === g || m.to === fig)) ? 'pointer' : ''; });
function skip() { if (dir.on && !clock.skip && !dir.mute) { clock.skip = true; document.body.classList.add('skip'); } }
addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Escape') { if (dir.on) { e.preventDefault(); skip(); } else if (e.code === 'Escape') { sel = null; legal = []; drawMarks(); } } });

// ---------- Oberfläche ----------
function sync_ui() { document.querySelectorAll('[data-set]').forEach((b) => b.classList.toggle('sel', String(cfg[b.dataset.set]) === b.dataset.v)); $('#level').value = cfg.level; $('#opts').dataset.mode = cfg.mode; const F = { full: 'fFull', short: 'fShort', off: 'fOff' }; $('#fights').textContent = t(F[cfg.fights]); $('#mute').classList.toggle('off', snd.muted); $('#mute').setAttribute('aria-pressed', snd.muted); $('#go').textContent = t(cfg.mode === 'demo' ? 'goDemo' : 'go_' + cfg.place); }
document.querySelectorAll('[data-set]').forEach((b) => { b.onclick = () => { snd.wake(); snd.play('click', 0.4); if (b.dataset.set === 'place') { if (cfg.place !== b.dataset.v) goPlace(b.dataset.v); store.set('cfg', cfg); } else cfg[b.dataset.set] = b.dataset.v; sync_ui(); }; });
$('#level').onchange = (e) => { cfg.level = +e.target.value; };
$('#go').onclick = () => { snd.wake(); start(); }; $('#resume').onclick = () => { snd.wake(); const s = store.get('game'); Object.assign(cfg, s.cfg, { place: cfg.place, fights: cfg.fights }); sync_ui(); start(s.pgn); };
$('#again').onclick = () => start(); $('#menu').onclick = $('#new').onclick = () => menu();
$('#undo').onclick = undo; $('#home').onclick = () => { if (!dir.on && !flying) { touched = true; homing = 0.3; } };
$('#mute').onclick = () => { snd.wake(); snd.mute(!snd.muted); sync_ui(); }; $('#fights').onclick = () => { cfg.fights = { full: 'short', short: 'off', off: 'full' }[cfg.fights]; store.set('cfg', cfg); sync_ui(); };
document.querySelectorAll('.lang').forEach((b) => { b.onclick = () => { setLang(lang() === 'de' ? 'en' : 'de'); applyLang(); sync_ui(); if (started) status(); }; });
function menu() { if (started) save(); halt(); started = false; face(); ctl.enabled = false; busy = true; document.body.classList.remove('play'); marks.clear(); $('#start').classList.add('on'); $('#resume').hidden = !store.get('game')?.pgn; sync_ui(); tell(); }
const tell = () => say('menu', { cfg: { ...cfg }, resume: !!store.get('game')?.pgn, muted: snd.muted });

// ---------- Schleife ----------
const lookM = new T.Vector3(0, 1.4, 0);
function step(dt, real) {
  fogK = 1 - Math.exp(-real * 2);
  clock.real += real; tick(dt); fx.step(dt); for (const F of figs.values()) F.step(dt); hall.dim += ((dir.on ? 0.42 : 1) - hall.dim) * Math.min(1, real * 6); post.fog.dens.value = (0.45 + hall.dim * 0.55) * hall.dens; hall.focus = dir.on ? dir.look : null; hall.step(real, clock.real);
  marks.visible = !dir.on;
  if (dir.on) { dir.step(clock.skip ? dt : Math.max(dt, real * 0.4)); post.c.focus.value = dir.focus; post.c.dof.value = dir.dof; battle.occlude(); hall.occlude(camera.position, dir.look); } else if (!started) { const a = Math.sin(clock.real * 0.07) * 0.75 + 0.55, n = camera.aspect < 0.8 ? 19 : 14.5; camera.position.set(Math.sin(a) * n, 3.1 + Math.sin(clock.real * 0.11) * 1.1, Math.cos(a) * n); camera.lookAt(lookM); hall.occlude(camera.position, lookM); } else { if (!flying) orbit(real); hall.occlude(camera.position, ctl.target); }
  const s = fx.shakeAmt * fx.shakeAmt * (dir.on ? 0.55 : 0.3); if (s > 1e-4 && (dir.on || !flying)) { shk.set(rnd(-s, s), rnd(-s, s), rnd(-s, s)); camera.position.add(shk); } else shk.set(0, 0, 0); camera.updateMatrixWorld();
}
const shk = new T.Vector3(), fogL = [], fogI = []; let fogK = 1; // Feuerschein im Nebel folgt den Flammen nur träge
function draw() { hall.mode(dir.on || battle.key.intensity > 0.01 || fx.lights.some((l) => l.intensity > 0.01), battle.M); fogL.forEach(({ l, k, r }, i) => { post.fog.L.value[i].set(l.position.x, l.position.y, l.position.z, r); const I = i < hall.fog.length ? (fogI[i] = (fogI[i] ?? l.intensity) + (l.intensity - (fogI[i] ?? l.intensity)) * fogK) : l.intensity; post.fog.LC.value[i].copy(l.color).multiplyScalar(I * k); }); hall.shadows(); renderer.info.reset(); post.render(clock.real); camera.position.sub(shk); }
const flush = async (n = 14) => { for (let i = 0; i < n; i++) await null; };
// n Schritte ohne Bildausgabe, für Überspringen und Tests
async function pump(sec, d = 1 / 40) { for (let x = 0; x < sec; x += d) { step(d * clock.scale, d); await flush(); } }
let lt = 0, skipping = false, slowN = 0, avg = 16;
function frame(now) {
  requestAnimationFrame(frame); if (idle && now - lt < 30) return; const raw = now - lt, r = Math.min(0.05, raw / 1000); lt = now; if (skipping || warming || window.__grim.paused) return;
  if (clock.skip) { skipping = true; (async () => { const t0 = performance.now(); while (clock.skip && dir.on && performance.now() - t0 < 400) { clock.scale = 1; await pump(0.1); } skipping = false; if (!dir.on) { clock.skip = false; document.body.classList.remove('skip'); } })(); return; }
  step(r * clock.scale, r); draw();
  if (stats && raw < 1000) { fr.push(raw); if ((frT += raw) > 1000) { fr.sort((a, b) => a - b); say('stats', { fps: Math.round(1000 * fr.length / frT), p95: Math.round(fr[Math.floor(fr.length * 0.95)]), w: renderer.domElement.width, h: renderer.domElement.height, dpr: +dpr.toFixed(2) }); fr = []; frT = 0; } }
  // Auflösung senken, wenn die Grafikkarte nicht nachkommt
  if (!document.hidden && !idle && !prep.on && raw < 200) { avg += (raw - avg) * 0.04; if (avg > slow && ++slowN > 90 && dpr > (shell ? 1 : 0.7)) { dpr = Math.max(shell ? 1 : 0.7, dpr * (shell ? 0.9 : 0.85)); slowN = 0; avg = 16.7; fit(); } else if (avg < slow - (shell ? 0.3 : 1)) slowN = Math.max(0, slowN - 1); }
}

(async () => {
  applyLang(); sync_ui(); try { await document.fonts.load('700 40px "Grenze Gotisch"'); } catch {}
  const fj = loadFjord(); await loadFigures((p) => { $('#bar i').style.width = p * 85 + '%'; }); await fj; fx = new FX(scene, camera); hall = buildHall(scene, low); post = new Post(renderer, scene, camera, hall.moon, low);
  battle = new Battle({ scene, fx, dir, figs, hall, post, hud, back }); fogL.push(...hall.fog, ...fx.lights.map((l) => ({ l, k: 0.02, r: 9 })), { l: battle.rim, k: 0.012, r: 8 });
  hall.cast(battle.key, low ? 1024 : 1536, 1, true); battle.key.shadow.bias = -0.0008; if (!low) for (const l of fx.lights) hall.cast(l, 512, 0.8, true); hall.extra.push(battle.rim, ...(low ? fx.lights : [])); hall.mode(false);
  resize(); sync();
  pmrem = new T.PMREMGenerator(renderer); envRT = pmrem.fromScene(new T.Scene()); scene.environment = envRT.texture; // schon beim ersten Übersetzen eine Spiegelung, sonst entstehen alle Shader doppelt
  await travel(hall.has(cfg.place) ? cfg.place : 'vault'); if (shell) { const s = fx.shake.bind(fx); fx.shake = (a) => { s(a); if (!clock.skip && started) say('hit', { a }); }; }
  menu();
  // Alle Effekt-Shader einmal übersetzen, damit der erste Kampf nicht ruckelt
  const z = new T.Vector3(0, 1, 0); const o = fx.orb(0xffffff), b = fx.bubble(z, 0xffffff), c = fx.magicCircle(z, 0xffffff); fx.beam(z, 0xffffff, 1, 0.1); fx.ring(z, 0xffffff, 1, 0.1); fx.lightning(z, new T.Vector3(1, 1, 1), 0xffffff, 0.1); step(0.02, 0.02); draw(); fx.lights.forEach((l) => { l.intensity = 0; }); draw(); battle.key.intensity = 1; draw(); battle.key.intensity = 0; o.end(); b.end(); c.end(); await pump(0.8); fx.clear(); fx.keep = new Set(scene.children.filter((x) => !x.userData.fig));
  hold(); $('#bar i').style.width = '100%'; document.body.classList.add('ready'); lt = performance.now(); requestAnimationFrame(frame); say('ready'); setTimeout(prepare, 1200);
})().catch((e) => { console.error(e); $('#load').textContent = t('err'); say('fail', { m: String(e) }); });
addEventListener('resize', resize);
addEventListener('beforeunload', () => { if (started) save(); });
window.__app = {
  start(c) { snd.wake(); Object.assign(cfg, c); if (hall.key !== cfg.place) goPlace(cfg.place); sync_ui(); return start(); },
  resume() { $('#resume').onclick(); }, place(k) { if (cfg.place !== k) { goPlace(k); store.set('cfg', cfg); } }, menu, undo, home() { $('#home').onclick(); }, skip,
  set({ muted, fights, idle: i, stats: s, paused, dpr: q, saver }) { if (q) { dpr = q; fit(); } if (saver !== undefined) slow = saver ? 37 : 17.9; if (muted !== undefined && muted !== snd.muted) snd.mute(muted); if (fights) { cfg.fights = fights; store.set('cfg', cfg); } if (i !== undefined) idle = i; if (s !== undefined) { stats = s; fr = []; frT = 0; } if (paused !== undefined) { window.__grim.paused = paused; lt = performance.now(); if (started) save(); snd.c?.[paused ? 'suspend' : 'resume'](); } sync_ui(); },
};
window.__grim = { T, clock, prep, figs, dir, camera, get game() { return game; }, get battle() { return battle; }, get post() { return post; }, get hall() { return hall; }, get fx() { return fx; }, renderer, cfg, play, start, pump, setPlace, face, setView(v) { view = v; started = true; face(); }, draw, step, add, sync, undo, homeView, get busy() { return busy; }, load(fen) { halt(); game = new Chess(fen); sync(); drawMarks(); started = true; busy = false; $('#start').classList.remove('on'); document.body.classList.add('play'); const v = homeView(); camera.position.copy(v.p); ctl.target.copy(v.c); status(); } };
