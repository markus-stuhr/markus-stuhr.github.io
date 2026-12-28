// Samples (Kenney CC0) plus synthetische Magie, alles durch einen Gruft-Hall
import { rnd } from './clock.js';
const N = { metal: 3, stone: 3, punch: 3, step: 3, thud: 3, bone: 3, glass: 1, slam: 1, bell: 2, draw: 1, cloth: 1, click: 1, door: 1 };
class Snd {
  constructor() { this.muted = localStorage.getItem('grimvault.muted') === '1'; this.buf = {}; this.last = {}; }
  wake() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.9; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    const ir = c.createBuffer(2, c.sampleRate * 3, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
    const rv = c.createConvolver(); rv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.42; this.wet.connect(rv).connect(this.out);
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const k in N) for (let i = 0; i < N[k]; i++) this.load(k + i);
    this.load('crystal-cave').then(() => { const s = c.createBufferSource(); s.buffer = this.buf['crystal-cave']; s.loop = true; this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.gain.linearRampToValueAtTime(0.26, c.currentTime + 4); s.connect(this.mus); this.mus.connect(this.out); this.mus.connect(this.wet); s.start(); });
    // Grundton und Wind der Gruft
    this.dr = c.createGain(); this.dr.gain.value = 0.05; this.dr.connect(this.out); for (const f of [36.7, 55, 55.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const l = c.createBiquadFilter(); l.frequency.value = 130; o.connect(l).connect(this.dr); o.start(); }
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 2.5; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 180; lfo.connect(lg).connect(bp.frequency); lfo.start(); const wg = this.wg = c.createGain(); this.bp = bp; wg.gain.value = 0.035; w.connect(bp).connect(wg).connect(this.out); w.start(); if (this.P) this.place(this.P);
  }
  async load(n) { try { this.buf[n] = await this.c.decodeAudioData(await (await fetch(new URL(`audio/${n}.mp3`, import.meta.url))).arrayBuffer()); } catch (e) { console.warn('Ton fehlt', n); } }
  mute(m) { this.muted = m; localStorage.setItem('grimvault.muted', m ? '1' : '0'); if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.c.currentTime, 0.05); }
  play(k, v = 0.6, rate = 1) {
    if (!this.c) return; const t = performance.now(); if (t - (this.last[k] || 0) < 50) return; this.last[k] = t;
    const b = this.buf[k + Math.floor(rnd(N[k]))]; if (!b) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.playbackRate.value = rate * rnd(0.92, 1.08); g.gain.value = v; s.connect(g); g.connect(this.out); g.connect(this.wet); s.start();
  }
  // Rauschen mit gleitendem Filter
  noise(dur, f0, f1, v, { q = 1, type = 'bandpass', at = 0.3 } = {}) {
    if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g); g.connect(this.out); g.connect(this.wet); s.start(t, rnd(1)); s.stop(t + dur + 0.05);
  }
  tone(f0, f1, dur, v, type = 'sine', at = 0.02) {
    if (!this.c) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.out); g.connect(this.wet); o.start(); o.stop(t + dur + 0.05);
  }
  // Grundklang des Ortes: Wind und Brummen
  place(P) { this.P = P; if (!this.c) return; const t = this.c.currentTime; this.wg.gain.setTargetAtTime(P.wind[0], t, 0.6); this.bp.frequency.setTargetAtTime(P.wind[1], t, 0.6); this.dr.gain.setTargetAtTime(P.drone, t, 0.6); }
  roar() { for (const [f, k] of [[92, 1], [61, 1.3], [138, 0.6]]) this.tone(f, f * 0.42, 2.3, 0.2 * k, 'sawtooth', 0.3); this.noise(2.4, 260, 900, 0.5, { q: 0.7, at: 0.25 }); setTimeout(() => this.noise(2, 500, 2400, 0.5, { q: 0.5, at: 0.3 }), 650); }
  swoosh(h = 0) { this.noise(h ? 0.38 : 0.26, h ? 350 : 700, h ? 1100 : 2600, 0.5, { q: 1.4, at: 0.55 }); }
  boom(v = 0.8) { this.tone(110, 28, 0.9, v); this.noise(0.7, 900, 60, v * 0.6, { type: 'lowpass', at: 0.02 }); }
  charge(d = 1.2, dark) { for (const m of dark ? [1, 1.06, 1.5] : [1, 1.25, 1.5]) this.tone((dark ? 90 : 180) * m, (dark ? 260 : 720) * m, d, 0.07, dark ? 'sawtooth' : 'triangle', d * 0.8); this.noise(d, 400, 4200, 0.14, { q: 4, at: 0.9 }); }
  zap() { this.noise(0.45, 6000, 700, 0.5, { q: 0.6, at: 0.02 }); this.tone(1500, 70, 0.3, 0.16, 'sawtooth'); }
  whoosh() { this.noise(0.8, 200, 1600, 0.45, { q: 0.8, at: 0.6 }); }
  dissolve() { this.noise(1.6, 2500, 7000, 0.12, { q: 2, at: 0.3 }); this.tone(520, 980, 1.5, 0.05, 'sine', 0.5); }
  drums(on) {
    clearInterval(this.dt); if (this.mus) this.mus.gain.setTargetAtTime(on ? 0.06 : 0.26, this.c.currentTime, 0.4); if (!on || !this.c) return;
    let i = 0; const hit = (v, f) => { this.tone(f, f * 0.42, 0.42, v); this.noise(0.12, 500, 120, v * 0.4, { type: 'lowpass', at: 0.02 }); };
    const beat = () => { const k = i++ % 8; if ([0, 3, 6].includes(k)) hit(k ? 0.36 : 0.55, 82); if ([2, 5, 7].includes(k)) hit(0.2, 128); }; beat(); this.dt = setInterval(beat, 215);
  }
  horn(dark) { for (const f of dark ? [73, 110, 116] : [98, 147, 196]) this.tone(f, f * 1.01, 2.4, 0.16, 'sawtooth', 0.35); this.play('bell', 0.5, dark ? 0.6 : 0.8); }
}
export const snd = new Snd();
