// Simulierte Zeit: alle Abläufe (Züge, Kämpfe) laufen über wait/tween, damit
// Zeitlupe, Überspringen und Testen ohne requestAnimationFrame funktionieren.
export const clock = { now: 0, real: 0, scale: 1, skip: false };
let tasks = [];
export const ease = {
  lin: (t) => t,
  io: (t) => t * t * (3 - 2 * t),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};
export const tween = (dur, fn, e = ease.io) => new Promise((res) => {
  tasks.push({ t: 0, dur: Math.max(dur, 1e-4), fn, e, res });
  if (fn) fn(0);
});
export const wait = (dur) => tween(dur, null);
// Laufende Abläufe verwerfen (Zug zurück, neues Spiel mitten im Kampf)
export const cancelAll = () => { tasks = []; clock.scale = 1; clock.skip = false; };
export function tick(dt) {
  clock.now += dt;
  const cur = tasks; tasks = [];
  const keep = [];
  for (const k of cur) {
    k.t += dt;
    const p = Math.min(1, k.t / k.dur);
    if (k.fn) k.fn(k.e(p));
    if (p >= 1) k.res(); else keep.push(k);
  }
  tasks = keep.concat(tasks);
}
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Laden mit Sicherheitsnetz: bei Fehlern bis zu drei Versuche; hängt eine Übertragung, startet nach 12 s eine zweite daneben
export const fetchSafe = (get) => { const run = (n) => get().catch((e) => { if (!n) throw e; return new Promise((r) => setTimeout(r, 700)).then(() => run(n - 1)); }); let t; const a = run(2), b = new Promise((ok, no) => { t = setTimeout(() => run(1).then(ok, no), 12000); }); return Promise.race([a, b.catch(() => a)]).finally(() => clearTimeout(t)); };
