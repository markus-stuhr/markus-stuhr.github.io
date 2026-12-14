// Kleines SVG-Liniendiagramm: Breite folgt dem Container, Fadenkreuz per Maus, Finger oder Pfeiltasten.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const h = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
const tipp = document.getElementById('tipp');

export function zeigeTipp(x, y, titel, zeilen) {
  tipp.replaceChildren(h('div', 'k', titel));
  for (const [wert, name, farbe] of zeilen) {
    const r = h('div', 'r'); if (farbe) { const i = h('i'); i.style.borderColor = farbe; r.append(i); }
    r.append(h('b', '', wert), h('span', 'k', name)); tipp.append(r);
  }
  tipp.hidden = false;
  const b = tipp.getBoundingClientRect();
  tipp.style.transform = `translate(${Math.max(6, Math.min(innerWidth - b.width - 6, x + 14 + b.width > innerWidth ? x - b.width - 14 : x + 14))}px,${Math.max(6, y - b.height - 12)}px)`;
}
export const versteckeTipp = () => { tipp.hidden = true; };

/* o: { x:[a,b], y:[a,b], hoehe, xTicks:[[wert,text]], yTicks:[..], fy, fx, label,
        reihen:[{name,farbe,punkte:[[x,y]],dick,ende,punkt,strich,still}], flaeche:{name,punkte:[[x,lo,hi]],farbe,deck}, linien:[{y,text}] } */
export function diagramm(ziel, o) {
  const plot = h('div', 'plot'); ziel.append(plot);
  let alt = 0;
  const zeichne = () => {
    const B = Math.round(plot.clientWidth); if (!B || B === alt) return; alt = B;
    const H = o.hoehe || 230, L = Math.max(38, 12 + 7.5 * Math.max(...o.yTicks.map(v => o.fy(v, true).length))), R = o.rechts ?? 12, O = 12, U = 24;
    const X = v => L + (v - o.x[0]) / (o.x[1] - o.x[0]) * (B - L - R), Y = v => O + (1 - (v - o.y[0]) / (o.y[1] - o.y[0])) * (H - O - U);
    const s = el('svg', { viewBox: `0 0 ${B} ${H}`, height: H, role: 'img', 'aria-label': o.label, tabindex: 0 });
    for (const t of o.yTicks) { s.append(el('line', { x1: L, x2: B - R, y1: Y(t), y2: Y(t), style: 'stroke:var(--grid)' }), el('text', { x: L - 7, y: Y(t) + 4, 'text-anchor': 'end' }, o.fy(t, true))); }
    let frei = -99;
    for (const [v, t] of o.xTicks) { const px = X(v); if (px - frei < 38) continue; frei = px; s.append(el('text', { x: px, y: H - 6, 'text-anchor': px < L + 12 ? 'start' : px > B - R - 14 ? 'end' : 'middle' }, t)); }
    const weg = p => { let d = '', stift = false; for (const [x, y] of p) { if (y == null) { stift = false; continue; } d += (stift ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); stift = true; } return d; };
    for (const f of [].concat(o.flaeche || [])) {
      s.append(el('path', { d: 'M' + f.punkte.map(p => X(p[0]).toFixed(1) + ' ' + Y(p[2]).toFixed(1)).join('L') + 'L' + [...f.punkte].reverse().map(p => X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('L') + 'Z', style: `fill:${f.farbe};opacity:${f.deck || 1}` }));
    }
    for (const l of o.linien || []) s.append(el('line', { x1: L, x2: B - R, y1: Y(l.y), y2: Y(l.y), 'stroke-dasharray': '6 4', style: 'stroke:var(--ink2);stroke-width:1.5' }), el('text', { x: L + 6, y: Y(l.y) - 6, class: 'stark' }, l.text));
    for (const r of o.reihen) {
      s.append(el('path', { d: weg(r.punkte), style: `fill:none;stroke:${r.farbe};stroke-width:${r.dick || 2};stroke-linejoin:round;stroke-linecap:round${r.strich ? ';stroke-dasharray:3 4' : ''}` }));
      const e = [...r.punkte].reverse().find(p => p[1] != null);
      if (r.punkt) s.append(el('circle', { cx: X(e[0]), cy: Y(e[1]), r: 5, style: r.offen ? `fill:var(--card);stroke:${r.farbe};stroke-width:2` : `fill:${r.farbe};stroke:var(--card);stroke-width:2` }));
      if (r.ende) s.append(el('text', { x: X(e[0]) + 9, y: Y(e[1]) + 4, class: 'stark' }, r.ende));
    }
    const faden = el('line', { y1: O, y2: H - U, style: 'stroke:var(--axis)', visibility: 'hidden' }); s.append(faden);
    const marken = el('g'); s.append(marken);
    const xs = [...new Set(o.reihen.flatMap(r => r.punkte.filter(p => p[1] != null).map(p => p[0])))].sort((a, b) => a - b);
    let i = xs.length - 1;
    const zeige = k => {
      i = Math.max(0, Math.min(xs.length - 1, k)); const v = xs[i], px = X(v), box = s.getBoundingClientRect(), z = [];
      faden.setAttribute('x1', px); faden.setAttribute('x2', px); faden.setAttribute('visibility', 'visible'); marken.replaceChildren();
      for (const r of o.reihen) { const p = r.punkte.find(q => q[0] === v && q[1] != null); if (!p) continue; z.push([o.fy(p[1]), r.name, r.farbe]); marken.append(el('circle', { cx: px, cy: Y(p[1]), r: 4, style: `fill:${r.farbe};stroke:var(--card);stroke-width:2` })); }
      for (const f of [].concat(o.flaeche || [])) { const p = f.punkte.find(q => q[0] === v); if (p && p[1] !== p[2]) z.push([`${o.fy(p[1])} – ${o.fy(p[2])}`, f.name]); }
      for (const l of o.linien || []) z.push([l.text, l.name || '']);
      zeigeTipp(box.left + px * box.width / B, box.top + 40, o.fx(v), z);
    };
    const weg2 = () => { faden.setAttribute('visibility', 'hidden'); marken.replaceChildren(); versteckeTipp(); };
    const maus = e => { const b = s.getBoundingClientRect(), v = o.x[0] + ((e.clientX - b.left) * B / b.width - L) / (B - L - R) * (o.x[1] - o.x[0]); let k = 0; xs.forEach((q, n) => { if (Math.abs(q - v) < Math.abs(xs[k] - v)) k = n; }); zeige(k); };
    s.addEventListener('pointermove', maus); s.addEventListener('pointerdown', maus); s.addEventListener('pointerleave', weg2); s.addEventListener('blur', weg2);
    s.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); zeige(i + d * (e.shiftKey ? 10 : 1)); } else if (e.key === 'Escape') weg2(); });
    plot.replaceChildren(s);
  };
  new ResizeObserver(zeichne).observe(plot); zeichne();
}

export function schluessel(ziel, eintraege) {
  const d = h('div', 'schluessel');
  for (const [name, farbe, flaeche] of eintraege) { const s = h('span'), i = h('i', flaeche ? 'fl' : ''); if (flaeche) { i.style.background = farbe; if (flaeche !== 1 && flaeche !== true) i.style.opacity = flaeche; } else i.style.borderColor = farbe; s.append(i, name); d.append(s); }
  ziel.append(d);
}
export function tabelle(ziel, titel, kopf, zeilen) {
  const d = h('details', 'tab'); d.append(h('summary', '', titel));
  d.addEventListener('toggle', () => {
    if (!d.open || d.children.length > 1) return;
    const w = h('div', 'tabw'), t = h('table'), k = h('tr'); kopf.forEach(x => k.append(h('th', '', x))); t.append(k);
    for (const z of zeilen) { const r = h('tr'); z.forEach(x => r.append(h('td', '', x))); t.append(r); }
    w.append(t); d.append(w);
  });
  ziel.append(d);
}
export { h };
