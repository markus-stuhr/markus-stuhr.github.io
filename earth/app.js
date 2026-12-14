import { ZIELE, PROTOKOLL, BUDGET, PFAD } from './ziele.js';
import { T, QUELLEN } from './texte.js';
import { diagramm, schluessel, tabelle, zeigeTipp, versteckeTipp, h } from './diagramm.js';

const $ = id => document.getElementById(id);
const ROH = 'https://raw.githubusercontent.com/markus-stuhr/markus-stuhr.github.io/earth-data/';
let sprache = new URLSearchParams(location.search).get('lang') || merke('earth-lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
if (!T[sprache]) sprache = 'de';
let t = T[sprache], live, emi, kopie = false, land = 'DEU', modus = 'gesamt', karte, welt;

function merke(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } }
const z = (v, n = 0) => v.toLocaleString(sprache === 'de' ? 'de-DE' : 'en-GB', { minimumFractionDigits: n, maximumFractionDigits: n }).replace('-', '−');
const vz = (v, n) => (v > 0 ? '+' : '') + z(v, n);
const prozent = (v, n = 0) => z(v, n) + (sprache === 'de' ? ' %' : '%');
const ORT = () => sprache === 'de' ? 'de-DE' : 'en-GB';
const datum = s => {
  const [j, m, d] = s.split('-').map(Number); if (!m) return s;
  return new Date(Date.UTC(j, m - 1, d || 1)).toLocaleDateString(ORT(), { timeZone: 'UTC', year: 'numeric', month: 'long', ...(d ? { day: 'numeric' } : {}) });
};
const monatJahr = x => { const j = Math.floor(x), m = Math.floor((x - j) * 12); return new Date(Date.UTC(j, m, 1)).toLocaleDateString(ORT(), { timeZone: 'UTC', month: 'short', year: 'numeric' }); };
const tagText = n => new Date(Date.UTC(2001, 0, 1 + n)).toLocaleDateString(ORT(), { timeZone: 'UTC', day: 'numeric', month: 'long' });

// ---------- Ampel ----------
const anteil = g => Math.max(0, g.ist / g.soll);
const ampel = g => anteil(g) >= 1 ? 'gruen' : anteil(g) >= .5 ? 'gelb' : 'rot';
const FARBE = { gruen: 'var(--good)', gelb: 'var(--warn)', rot: 'var(--crit)' };
// Jeder Status hat eine eigene Form, damit er auch ohne Farbe lesbar ist
const FORM = { gruen: '<circle cx="8" cy="8" r="7"/><path d="M4.8 8.2l2.2 2.2 4.2-4.6" fill="none" stroke="#fff" stroke-width="1.8"/>', gelb: '<path d="M8 1l7.4 13.4H.6z"/><path d="M8 6v4M8 11.4v1.4" stroke="#0b0b0b" stroke-width="1.7"/>', rot: '<rect x="1" y="1" width="14" height="14" rx="3"/><path d="M5 5l6 6M11 5l-6 6" stroke="#fff" stroke-width="1.8"/>' };
const zeichen = (s, rand) => `<svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true" style="fill:${FARBE[s]}${rand ? ';filter:drop-shadow(0 0 1px #fff)' : ''}">${FORM[s]}</svg>`;

function kopfbereich() {
  const n = { rot: 0, gelb: 0, gruen: 0 }; ZIELE.forEach(g => n[ampel(g)]++);
  const lage = n.rot * 2 >= ZIELE.length ? 'rot' : n.gruen === ZIELE.length ? 'gruen' : 'gelb';
  $('gesamt').textContent = t.gesamt[lage];
  $('gesamtText').textContent = t.gesamtText(n.gruen, ZIELE.length);
  $('zaehler').innerHTML = ['rot', 'gelb', 'gruen'].map(s => `<li>${zeichen(s, 1)}${n[s]} ${t.status[s]}</li>`).join('');
  const JAHR = 365.2425 * 864e5, ende = BUDGET.ab + BUDGET.gt / BUDGET.proJahr * JAHR;
  const monate = Math.max(0, Math.floor((ende - Date.now()) / JAHR * 12));
  $('budgetText').textContent = t.budgetText(Math.floor(monate / 12), monate % 12, new Date(ende).toLocaleDateString(ORT(), { month: 'long', year: 'numeric' }));
  const zahl = h('span'), einheit = h('small', '', ' ' + t.tonnen); $('budget').replaceChildren(zahl, einheit);
  const tick = () => { zahl.innerHTML = z(Math.max(0, Math.round((BUDGET.gt - BUDGET.proJahr * (Date.now() - BUDGET.ab) / JAHR) * 1e9))).replace(/\d/g, '<i>$&</i>'); };
  tick(); clearInterval(kopfbereich.uhr); kopfbereich.uhr = setInterval(tick, matchMedia('(prefers-reduced-motion: reduce)').matches ? 5000 : 100);
}

// Jahre, für die es noch keinen endgültigen Wert gibt: [Jahr, Wert, Anzahl Monate]
const neueJahre = () => (live.vorlaeufig?.jahre || []).filter(j => j[0] > live.erwaermung.gemessen.at(-1)[0]);
const monatsname = n => new Date(Date.UTC(2001, n - 1, 1)).toLocaleDateString(ORT(), { timeZone: 'UTC', month: 'long' });

function streifen() {
  const neu = neueJahre(), r = [...live.erwaermung.gemessen, ...neu], box = $('streifen'); box.replaceChildren();
  const mix = v => v < 0 ? `color-mix(in oklab,#257de0 ${Math.min(100, 25 - v * 220)}%,#e4e8e7)` : v < 1 ? `color-mix(in oklab,#dc3c3d ${v * 88}%,#e4e8e7)` : `color-mix(in oklab,#5e0f14 ${Math.min(100, (v - 1) * 170)}%,#d33)`;
  for (const [j, v] of r) { const i = h('i'); i.style.background = mix(v); i.dataset.j = j; i.dataset.v = v; if (j > live.erwaermung.gemessen.at(-1)[0]) i.className = 'neu'; box.append(i); }
  box.setAttribute('role', 'img'); box.setAttribute('aria-label', `${t.warmKopf}: ${r.at(-1)[0]} ${vz(r.at(-1)[1], 2)} °C`);
  const auf = e => { const i = document.elementFromPoint(e.clientX, e.clientY); if (i?.dataset.j) zeigeTipp(e.clientX, e.clientY, i.dataset.j, [[vz(+i.dataset.v, 2) + ' °C', i.className ? t.vorlaeufig : '']]); };
  box.onpointermove = auf; box.onpointerdown = auf; box.onpointerleave = versteckeTipp;
  $('stWert').textContent = `${neu.length ? t.bisherJahr(r.at(-1)[0]) : r.at(-1)[0]}: ${vz(r.at(-1)[1], 2)} °C${neu.length ? ` (${t.vorlaeufig})` : ''}`; $('stEnde').textContent = r.at(-1)[0];
}

function ziele() {
  const offen = new Set([...document.querySelectorAll('.ziel[open]')].map(d => d.dataset.id));
  $('zielListe').innerHTML = ZIELE.map(g => {
    const s = ampel(g), x = g[sprache], p = Math.round(anteil(g) * 100);
    return `<details class="ziel" data-id="${g.id}"${offen.has(g.id) ? ' open' : ''}><summary><div><h3>${x.name}</h3><p>${x.kurz}</p></div>
      <div class="tempo">${x.warum || t.tempo(p)}<div class="balken"><i style="width:${Math.min(100, p)}%;background:${FARBE[s]}"></i></div></div>
      <div class="status">${zeichen(s)}${t.status[s]}</div><svg class="pfeil" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></summary>
      <div class="mehr"><div><p>${x.text}</p><p class="klein leise">${t.quelle}: <a href="${g.quelle[1]}">${g.quelle[0]}</a></p></div>
      <dl>${x.fakten.map(f => `<dt>${f[0]}</dt><dd>${f[1]}</dd>`).join('')}</dl></div></details>`;
  }).join('');
  $('regel').innerHTML = ['gruen', 'gelb', 'rot'].map(s => `<li>${zeichen(s)}${t.regel[s]}</li>`).join('');
}

// ---------- Diagramme ----------
function kopf(id, titel, zahl, einheit, text) {
  const k = $(id); k.replaceChildren(); const d = h('div', 'kopf'); d.append(h('h3', '', titel));
  if (zahl) { const n = h('div', 'zahl', zahl); n.append(h('small', '', ' ' + einheit)); d.append(n); }
  d.append(h('p', '', text)); k.append(d); return k;
}
const fuss = (k, text) => k.append(h('p', 'quelle', text));
const jahre = (a, b, s) => { const o = []; for (let j = a; j <= b; j += s) o.push([j, String(j)]); return o; };
const MON = () => [0, 59, 120, 181, 243, 304].map(n => [n, new Date(Date.UTC(2001, 0, 1 + n)).toLocaleDateString(ORT(), { timeZone: 'UTC', month: 'short' })]);

function pfad() {
  const b = PFAD.basis, runter = p => b * (1 - p / 100), r = live.emissionen.reihe;
  const n = [[2025, b], ...Object.entries(PFAD.noetig).map(([j, p]) => [+j, runter(p)])];
  const band = [[2025, b, b], ...Object.entries(PFAD.zugesagt).map(([j, [a, c]]) => [+j, runter(c), runter(a)])];
  const mitte = band.map(([j, a, c]) => [j, (a + c) / 2]);
  const k = kopf('cPfad', t.pfadKopf, '', '', `${t.pfadEinheit}. ${t.pfadLuecke(z(mitte.at(-1)[1] - n.at(-1)[1]))}`);
  schluessel(k, [[t.bisher, 'var(--ink)'], [t.zugesagt, 'var(--s2)'], [t.noetig, 'var(--s1)']]);
  diagramm(k, { label: t.pfadKopf, hoehe: 340, rechts: 44, x: [1990, 2035], y: [0, 70], yTicks: [0, 20, 40, 60], xTicks: jahre(1990, 2035, innerWidth < 600 ? 20 : 10), fy: (v, achse) => z(v, achse ? 0 : 1), fx: String,
    flaeche: { name: t.spanne, punkte: band, farbe: 'var(--s2)', deck: .22 },
    reihen: [{ name: t.bisher, farbe: 'var(--ink)', punkte: r }, { name: t.zugesagt, farbe: 'var(--s2)', punkte: mitte, punkt: 1, ende: z(mitte.at(-1)[1]) }, { name: t.noetig, farbe: 'var(--s1)', punkte: n, punkt: 1, ende: z(n.at(-1)[1]) }, { name: '2025', farbe: 'var(--ink)', punkte: [[2025, b]], punkt: 1 }] });
  fuss(k, t.pfadQ);
  const alle = [...r.map(([j, v]) => [j, z(v, 1), '', '']), ...n.map(([j, v], i) => [j, i ? '' : z(v, 1), i ? `${z(band[i][1], 1)} – ${z(band[i][2], 1)}` : '', i ? z(v, 1) : ''])].reverse();
  tabelle(k, t.tabelle, [t.jahr, t.bisher, t.zugesagt, t.noetig], alle);
}

function tageskurve(id, d, zahl, einheit, text, norm, y, yTicks, n, zusatz) {
  const k = kopf(id, id === 'cTemp' ? t.tempKopf : t.eisKopf, zahl, einheit, text), js = Object.keys(d.jahre).sort(), neu = js.at(-1), vor = js.at(-2);
  const farbe = j => j === neu ? 'var(--s1)' : j === vor ? 'var(--s2)' : 'var(--ink2)';
  schluessel(k, [...[...js].reverse().map(j => [j, farbe(j)]), [norm, 'var(--band)', 1]]);
  diagramm(k, { label: `${zahl} ${einheit}. ${text}`, x: [0, 364], y, yTicks, xTicks: MON(), fy: (v, a) => z(v, a ? 0 : n), fx: tagText,
    flaeche: { name: norm, farbe: 'var(--band)', punkte: d.huelle.map((h, i) => [i, h[0], h[2]]) },
    reihen: js.map(j => ({ name: j, farbe: farbe(j), dick: j === neu ? 2.5 : 1.5, punkt: j === neu, punkte: d.jahre[j].map((v, i) => [i, v]) })) });
  fuss(k, `${t.stand}: ${datum(d.stand)}${zusatz || ''}`);
  tabelle(k, t.tabelle, [t.datum, ...js, t.mittel], d.huelle.map((h, i) => [tagText(i), ...js.map(j => d.jahre[j][i] == null ? '' : z(d.jahre[j][i], n)), z(h[1], n)]));
}

function messwerte() {
  const { temperatur: w, eis: e, co2: c, ch4: m, erwaermung: g, wende: s } = live;
  tageskurve('cTemp', w, z(w.wert, 1), '°C', w.abweichung >= 0 ? t.tempText(z(w.abweichung, 1) + ' °C') : t.tempText2(z(-w.abweichung, 1) + ' °C'), `${t.spanne} ${w.von}–${w.bis}`, [11, 18], [12, 14, 16, 18], 2, w.vorlaeufig ? ` (${t.vorlaeufig})` : '');
  tageskurve('cEis', e, z(e.wert, 1), t.eisEinheit, t.eisText(z(Math.abs(e.mittel - e.wert), 1), e.wert < e.mittel), `${t.spanne} 1981–2010`, [0, 18], [0, 5, 10, 15], 2);

  const gas = (id, titel, d, n, einheit, text, y, yt, x, xt) => {
    const k = kopf(id, titel, z(d.wert, n), einheit, text);
    schluessel(k, [[t.trend, 'var(--s1)'], [t.monat, 'var(--ink2)']]);
    diagramm(k, { label: `${titel}: ${z(d.wert, n)} ${einheit}`, x, y, yTicks: yt, xTicks: xt, fy: (v, a) => a ? String(v) : `${z(v, n)} ${einheit}`, fx: monatJahr, reihen: [{ name: t.monat, farbe: 'var(--ink2)', dick: 1, punkte: d.monate.map(p => [p[0], p[1]]) }, { name: t.trend, farbe: 'var(--s1)', punkte: d.monate.map(p => [p[0], p[2]]), punkt: 1 }] });
    fuss(k, `${t.stand}: ${datum(d.stand)}`);
    tabelle(k, t.tabelle, [t.datum, t.monat, t.trend], [...d.monate].reverse().map(p => [monatJahr(p[0]), z(p[1], n), z(p[2], n)]));
  };
  gas('cCo2', t.co2Kopf, c, 1, 'ppm', t.co2Text(vz(c.wert - c.vorjahr, 1) + ' ppm'), [300, 440], [320, 360, 400, 440], [1958, 2027], jahre(1960, 2020, 20));
  const monat = m.stand.slice(5), m20 = m.monate.find(p => Math.abs(p[0] - (2020 + (monat - .5) / 12)) < .02);
  gas('cCh4', t.ch4Kopf, m, 0, 'ppb', t.ch4Text(vz(m.wert - m20[1], 0) + ' ppb'), [1600, 2000], [1600, 1700, 1800, 1900, 2000], [1983, 2027], jahre(1990, 2020, 10));

  const [gj, gv] = g.gemessen.at(-1), neu = neueJahre(), nj = neu.at(-1), gm2 = z(g.mensch.at(-1)[1], 2) + ' °C';
  const k = nj ? kopf('cWarm', t.warmKopf, vz(nj[1], 2), '°C', t.warmNeu(nj[0], monatsname(nj[2]), gj, vz(gv, 2) + ' °C', gm2)) : kopf('cWarm', t.warmKopf, vz(gv, 2), '°C', t.warmText(gm2, gj));
  schluessel(k, [[t.mensch, 'var(--s2)'], [t.gemessen, 'var(--s1)']]);
  diagramm(k, { label: t.warmKopf, x: [1850, 2030], y: [-.4, 1.8], yTicks: [0, .5, 1], xTicks: jahre(1850, 2000, 50), fy: (v, a) => z(v, a ? 1 : 2) + (a ? '' : ' °C'), fx: String, linien: [{ y: 1.5, text: t.grenze, name: 'Paris' }],
    reihen: [{ name: t.gemessen, farbe: 'var(--s1)', dick: 1.5, punkte: g.gemessen }, { name: t.mensch, farbe: 'var(--s2)', dick: 2.5, punkte: g.mensch, punkt: 1 }, ...(nj ? [{ name: t.vorlaeufig, farbe: 'var(--s1)', dick: 1.5, punkte: neu.map(p => [p[0], p[1]]), punkt: 1, offen: 1 }] : [])] });
  fuss(k, nj ? `${t.stand}: ${datum(live.vorlaeufig.stand)}. ${t.warmQ}.` : `${t.stand}: ${gj}`);
  const gm = new Map(g.mensch); tabelle(k, t.tabelle, [t.jahr, t.gemessen, t.mensch], [...g.gemessen, ...neu.map(p => [`${p[0]} (${t.vorlaeufig})`, p[1]])].reverse().map(([j, v]) => [j, z(v, 2), gm.has(j) ? z(gm.get(j), 2) : '']));

  const q = kopf('cWende', t.wendeKopf, prozent(s.strom.at(-1)[1]), '', `${t.wendeText} ${prozent(s.auto.at(-1)[1])}.`);
  schluessel(q, [[t.strom, 'var(--s1)'], [t.auto, 'var(--s2)']]);
  diagramm(q, { label: t.wendeKopf, rechts: 46, x: [2000, s.strom.at(-1)[0]], y: [0, 50], yTicks: [0, 10, 20, 30, 40, 50], xTicks: jahre(2000, 2025, 5), fy: (v, a) => a ? z(v) : prozent(v, 1), fx: String,
    reihen: [{ name: t.strom, farbe: 'var(--s1)', punkte: s.strom, punkt: 1, ende: prozent(s.strom.at(-1)[1]) }, { name: t.auto, farbe: 'var(--s2)', punkte: s.auto, punkt: 1, ende: prozent(s.auto.at(-1)[1]) }] });
  fuss(q, `${t.stand}: ${s.stand}. ${t.wendeFuss}`);
  const am = new Map(s.auto); tabelle(q, t.tabelle, [t.jahr, t.strom, t.auto], [...s.strom].reverse().map(([j, v]) => [j, prozent(v, 1), am.has(j) ? prozent(am.get(j), 1) : '']));
}

// ---------- Länder ----------
const STUFEN = { gesamt: [10, 50, 200, 1000, 5000], kopf: [1, 2.5, 5, 10, 15], summe: [1, 5, 20, 50, 100] };
const wert = (l, m = modus) => m === 'gesamt' ? l.co2.at(-1) : m === 'kopf' ? l.kopf : l.summe / 1000;
const zeigWert = (v, m = modus) => z(v, m === 'kopf' || v < 10 ? 1 : 0);
// Kleine Staaten fehlen in der Kartengeometrie, ihre Namen kommen aus dem Browser
const ISO2 = Object.fromEntries('AND:AD AIA:AI ATG:AG ABW:AW BHR:BH BRB:BB BMU:BM BES:BQ VGB:VG CPV:CV CXR:CX COM:KM COK:CK CUW:CW DMA:DM FRO:FO GUF:GF PYF:PF GRD:GD GLP:GP HKG:HK KIR:KI LIE:LI MAC:MO MDV:MV MLT:MT MHL:MH MTQ:MQ MUS:MU MYT:YT FSM:FM MSR:MS NRU:NR NIU:NU PLW:PW REU:RE SHN:SH KNA:KN LCA:LC SPM:PM VCT:VC WSM:WS STP:ST SYC:SC SGP:SG SXM:SX TON:TO TCA:TC TUV:TV WLF:WF'.split(' ').map(p => p.split(':')));
const name = iso => namen.get(iso)?.[sprache] || (ISO2[iso] && new Intl.DisplayNames([sprache], { type: 'region' }).of(ISO2[iso])) || emi.laender[iso]?.name || iso;
const namen = new Map();
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const farben = () => [0, 1, 2, 3, 4, 5].map(i => css('--r' + i));

function laenderKarte() {
  if (!window.maplibregl || !welt) return;
  karte = new maplibregl.Map({ container: 'karte', center: [12, 28], zoom: innerWidth < 600 ? .9 : 1.7, minZoom: .4, maxZoom: 5, attributionControl: false, cooperativeGestures: true,
    locale: { 'CooperativeGesturesHandler.WindowsHelpText': t.gesten.win, 'CooperativeGesturesHandler.MacHelpText': t.gesten.mac, 'CooperativeGesturesHandler.MobileHelpText': t.gesten.mob },
    style: { version: 8, projection: { type: 'globe' }, sources: { w: { type: 'geojson', data: welt } }, layers: [{ id: 'meer', type: 'background', paint: { 'background-color': css('--meer') } }, { id: 'l', type: 'fill', source: 'w', paint: { 'fill-color': css('--leer') } }, { id: 'g', type: 'line', source: 'w', paint: { 'line-color': css('--card'), 'line-width': .7 } }, { id: 'wahl', type: 'line', source: 'w', filter: ['==', 'iso', land], paint: { 'line-color': css('--ink'), 'line-width': 2.2 } }] } });
  karte.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  karte.on('load', faerbe);
  karte.on('mousemove', 'l', e => { const iso = e.features[0].properties.iso, l = emi.laender[iso], o = e.originalEvent; karte.getCanvas().style.cursor = l ? 'pointer' : ''; zeigeTipp(o.clientX, o.clientY, e.features[0].properties[sprache], [[l ? zeigWert(wert(l)) : t.keine, l ? t.einheit[modus] : '']]); });
  karte.on('mouseleave', 'l', versteckeTipp);
  karte.on('click', 'l', e => { const iso = e.features[0].properties.iso; if (emi.laender[iso]) waehle(iso); });
}
function faerbe() {
  if (!karte?.getLayer('l')) return;
  const f = farben(), st = STUFEN[modus], paare = [];
  for (const g of welt.features) { const l = emi.laender[g.properties.iso]; if (l) { const v = wert(l); paare.push(g.properties.iso, f[st.filter(s => v >= s).length]); } }
  karte.setPaintProperty('l', 'fill-color', ['match', ['get', 'iso'], ...paare, css('--leer')]);
  karte.setPaintProperty('meer', 'background-color', css('--meer')); karte.setPaintProperty('g', 'line-color', css('--card')); karte.setPaintProperty('wahl', 'line-color', css('--ink'));
}
function waehle(iso) { land = iso; karte?.getLayer('wahl') && karte.setFilter('wahl', ['==', 'iso', iso]); landInfo(); rangliste(); }

function landInfo() {
  const k = $('landInfo'), l = emi.laender[land]; k.replaceChildren();
  const s = h('select'); s.setAttribute('aria-label', t.land);
  Object.keys(emi.laender).map(i => [i, name(i)]).sort((a, b) => a[1].localeCompare(b[1], sprache)).forEach(([i, n]) => s.append(new Option(n, i, i === land, i === land)));
  s.onchange = () => waehle(s.value); k.append(s);
  const d = h('dl'), z0 = l.co2[0], zeile = (a, b) => { const r = h('div'); r.append(h('dt', '', a), h('dd', '', b)); d.append(r); };
  zeile(t.modi.gesamt, `${zeigWert(wert(l, 'gesamt'), 'gesamt')} ${sprache === 'de' ? 'Mio. t' : 'm t'}`); zeile(t.modi.kopf, `${z(l.kopf, 1)} t`); zeile(t.modi.summe, `${z(l.summe / 1000, 1)} ${sprache === 'de' ? 'Mrd. t' : 'bn t'}`);
  zeile(t.anteil, prozent(l.anteil, 1)); if (l.ab === 1990 && z0 > 0) zeile(t.seit90, (v => (v > 0 ? '+' : '') + prozent(v))((l.co2.at(-1) / z0 - 1) * 100)); if (l.strom) zeile(`${t.oeko} (${l.strom[0]})`, prozent(l.strom[1]));
  k.append(d);
  const p = l.co2.map((v, i) => [l.ab + i, v]), max = Math.max(...l.co2, .01), st = schritt(max), oben = Math.ceil(max / st) * st, n = st < 1 ? 1 : 0;
  diagramm(k, { label: `${name(land)} 1990–${emi.stand}`, hoehe: 150, x: [p[0][0], +emi.stand], y: [0, oben], yTicks: [0, oben / 2, oben], xTicks: [[1990, '1990'], [2005, '2005'], [+emi.stand, emi.stand]], fy: (v, a) => a ? (v >= 10000 ? z(v / 1000) + 'k' : z(v, n || (v % 1 ? 1 : 0))) : zeigWert(v, 'gesamt') + (sprache === 'de' ? ' Mio. t' : ' m t'), fx: String, reihen: [{ name: name(land), farbe: 'var(--s1)', punkte: p, punkt: 1 }] });
  fuss(k, `${t.stand}: ${emi.stand}`);
}
const schritt = m => { const p = 10 ** Math.floor(Math.log10(m)), f = m / p; return (f <= 2 ? .5 : f <= 5 ? 1 : 2) * p; };

function rangliste() {
  const k = $('rang'); k.replaceChildren(h('h3', '', `${t.rangT[modus]}, ${t.einheit[modus]}`));
  const alle = Object.entries(emi.laender).filter(([, l]) => modus !== 'kopf' || l.co2.at(-1) >= 1).map(([i, l]) => [i, wert(l)]).sort((a, b) => b[1] - a[1]);
  const top = alle.slice(0, 10); if (!top.some(x => x[0] === land)) { const e = alle.find(x => x[0] === land); if (e) top.push(e); }
  for (const [i, v] of top) {
    const r = h('button', 'rz' + (i === land ? ' an' : '')), b = h('span', 'b'), bal = h('i'); r.type = 'button';
    bal.style.width = `calc((100% - 70px) * ${v / alle[0][1]})`; b.append(bal, h('span', '', zeigWert(v))); r.append(h('span', 'n', `${alle.findIndex(x => x[0] === i) + 1}. ${name(i)}`), b); r.onclick = () => waehle(i); k.append(r);
  }
  tabelle(k, t.tabelle, [t.land, t.modi.gesamt + ' (Mt)', t.modi.kopf + ' (t)', t.modi.summe + ' (Gt)'], Object.entries(emi.laender).sort((a, b) => wert(b[1]) - wert(a[1])).map(([i, l]) => [name(i), z(l.co2.at(-1), 1), z(l.kopf, 1), z(l.summe / 1000, 1)]));
}
function modusWahl() {
  $('modi').replaceChildren(...Object.keys(STUFEN).map(m => { const b = h('button', '', t.modi[m]); b.type = 'button'; b.setAttribute('aria-pressed', m === modus); b.onclick = () => { modus = m; modusWahl(); faerbe(); rangliste(); }; return b; }));
  const st = STUFEN[modus], f = farben();
  $('legende').innerHTML = `${t.einheit[modus]}<div>${f.map((c, i) => `<span><b style="background:${c}"></b>${i ? '≥ ' + z(st[i - 1], st[i - 1] % 1 ? 1 : 0) : '< ' + z(st[0])}</span>`).join('')}</div>`;
}

// ---------- Rest ----------
function rest() {
  $('protListe').innerHTML = PROTOKOLL.map(p => `<li><time class="leise" datetime="${p.d}">${datum(p.d)}</time><div><h3>${p[sprache][0]}</h3><p>${p[sprache][1]}${p.quelle ? ` <a href="${p.quelle[1]}">${t.quelle}</a>` : ''}</p></div></li>`).join('');
  $('methText').innerHTML = t.meth + `<ul aria-label="${t.quellen}">${QUELLEN.map(q => `<li><a href="${q[1]}">${q[0]}</a>: ${q[2][sprache]}</li>`).join('')}</ul>`;
  const a = live && new Date(live.abruf);
  $('fuss').textContent = live ? `${t.abruf}: ${a.toLocaleString(ORT(), { dateStyle: 'long', timeStyle: 'short' })}. ${kopie ? t.kopie : ''}` : t.fehler;
}
function alles() {
  t = T[sprache]; document.documentElement.lang = sprache; document.title = t.marke;
  document.querySelectorAll('[data-i]').forEach(e => { e.textContent = t[e.dataset.i]; });
  $('sprache').textContent = t.sprache; kopfbereich(); ziele(); rest();
  if (live) { streifen(); pfad(); messwerte(); }
  if (emi) { modusWahl(); landInfo(); rangliste(); }
}
$('sprache').onclick = () => { sprache = sprache === 'de' ? 'en' : 'de'; merke('earth-lang', sprache); alles(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (emi) { modusWahl(); faerbe(); } });
addEventListener('scroll', versteckeTipp, { passive: true });

async function lade(datei) {
  if (!/^(localhost|127\.)/.test(location.hostname)) try {
    const r = await fetch(ROH + datei, { signal: AbortSignal.timeout(6000) }); if (r.ok) return await r.json();
  } catch { /* weiter mit der Kopie im Repo */ }
  kopie = true; const r = await fetch('data/' + datei); if (!r.ok) throw new Error(datei); return r.json();
}
alles();
try { live = await lade('live.json'); } catch (e) { console.error(e); }
alles();
try {
  const [a, b] = await Promise.all([lade('laender.json'), fetch('data/welt.geojson').then(r => r.json())]);
  emi = a.emittenten; welt = b; welt.features.forEach(f => namen.set(f.properties.iso, f.properties)); namen.get('CHN').de = namen.get('CHN').en = 'China'; alles();
  // Karte erst laden, wenn sie in die Nähe kommt
  new IntersectionObserver(async (e, o) => {
    if (!e.some(x => x.isIntersecting)) return; o.disconnect();
    const basis = 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl';
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: basis + '.css' }));
    const s = Object.assign(document.createElement('script'), { src: basis + '.js' }); s.onload = laenderKarte; document.head.append(s);
  }, { rootMargin: '600px' }).observe($('karte'));
} catch (e) { console.error(e); }
