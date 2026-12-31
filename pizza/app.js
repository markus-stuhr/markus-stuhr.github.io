const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = 'pizza-v1';
const zwei = n => String(n).padStart(2, '0');
const tagStr = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;

function neu() {
  const d = new Date();
  d.setDate(d.getDate() + (tagStr(d) === '2026-12-30' ? 1 : 2)); // Pizzaabend am 31.12.2026
  return { seite: 'plan', anzahl: 4, sorten: {}, tag: tagStr(d), uhr: '18:30', teig: 'nacht', oel: true, korb: {}, eigene: [], eingekauft: false, fertig: {}, timer: {}, ansicht: null };
}
let z = neu();
try { z = { ...z, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
if (z.fertig.backen) z.fertig.oel = true; // Abende von vor dem Knoblauchöl bleiben abgeschlossen
const sichern = () => { try { localStorage.setItem(KEY, JSON.stringify(z)); } catch {} };

/* Zeitangaben */
const uhrzeit = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function tagName(t) {
  const a = new Date(t), b = new Date(); a.setHours(12, 0, 0, 0); b.setHours(12, 0, 0, 0);
  const d = Math.round((a - b) / 864e5);
  return ['Heute', 'Morgen', 'Übermorgen'][d] || new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}
const wann = t => `${tagName(t)}, ${uhrzeit(t)} Uhr`;
function rest(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600);
  return (h ? h + ':' + zwei(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + zwei(s % 60);
}
const dauer = m => m < 60 ? `${m} Min.` : `${zahl(m / 60)} Std.`;

/* Einkauf: ein Haken gilt nur, solange sich die Menge nicht ändert */
const posten = () => einkauf(z).flatMap(g => g.posten);
const marke = p => p.menge || 'ja';
const imKorb = p => z.korb[p.id] === marke(p);

/* Seiten */
function plan() {
  const v = verteilung(z), s = ablauf(z), belegt = z.anzahl - (v.margherita || 0);
  const minis = Object.entries(v).flatMap(([k, n]) => Array(n).fill(k));
  const begonnen = Object.keys(z.fertig).length > 0, zuSpaet = !begonnen && s[0].wann < Date.now();
  return `<header class="kopf"><h1>Wie viele Pizzen?</h1></header>
  <div class="anzahl"><button data-a="anzahl" data-d="-1" aria-label="Eine Pizza weniger" ${z.anzahl <= 1 ? 'disabled' : ''}>−</button><output>${z.anzahl}</output><button data-a="anzahl" data-d="1" aria-label="Eine Pizza mehr" ${z.anzahl >= 16 ? 'disabled' : ''}>+</button></div>
  <div class="minis n${minis.length > 8 ? 'viele' : ''}">${minis.map(k => pizzaSVG(k)).join('')}</div>
  <section class="karte"><h2>Welche Sorten?</h2>
  ${Object.entries(SORTEN).map(([k, o]) => k === 'margherita'
    ? `<div class="sorte"><div><b>${o.name}</b><small>Alle übrigen Pizzen</small></div><span class="zahl fest">${v.margherita || 0}</span></div>`
    : `<div class="sorte"><div><b>${o.name}</b></div><div class="klein"><button data-a="sorte" data-k="${k}" data-d="-1" aria-label="${o.name} weniger" ${z.sorten[k] ? '' : 'disabled'}>−</button><span class="zahl">${z.sorten[k] || 0}</span><button data-a="sorte" data-k="${k}" data-d="1" aria-label="${o.name} mehr" ${belegt >= z.anzahl ? 'disabled' : ''}>+</button></div></div>`).join('')}
  </section>
  <section class="karte"><h2>Etwas dazu?</h2>
    <div class="wahl" role="radiogroup" aria-label="Knoblauchöl">
      <button role="radio" aria-checked="${z.oel}" data-a="oel" data-k="ja"><b>Mit Knoblauchöl</b><small>Zum Bestreichen und Dippen</small></button>
      <button role="radio" aria-checked="${!z.oel}" data-a="oel" data-k="nein"><b>Ohne</b><small>Nur die Pizza</small></button>
    </div>
  </section>
  <section class="karte"><h2>Wann wollt ihr essen?</h2>
    <div class="zeit"><label>Tag<input type="date" data-f="tag" value="${z.tag}"></label><label>Uhrzeit<input type="time" data-f="uhr" value="${z.uhr}"></label></div>
    <div class="wahl" role="radiogroup" aria-label="Teigruhe">
      <button role="radio" aria-checked="${z.teig === 'nacht'}" data-a="teig" data-k="nacht"><b>Teig am Vortag</b><small>Reift über Nacht im Kühlschrank</small></button>
      <button role="radio" aria-checked="${z.teig === 'tag'}" data-a="teig" data-k="tag"><b>Teig am selben Tag</b><small>Geht gut 8 Stunden</small></button>
    </div>
    <p class="${zuSpaet ? 'warn' : 'info'}">${zuSpaet ? `Dafür müsste der Teig schon angesetzt sein (${wann(s[0].wann)}). Wähle eine spätere Zeit${z.teig === 'nacht' ? ' oder Teig am selben Tag' : ''}.` : `Teig ansetzen: <b>${wann(s[0].wann)}</b>. Das dauert etwa 30 Minuten. Um ${uhrzeit(s.find(q => q.id === 'kugeln').wann)} Uhr formst du dann die Kugeln.`}</p>
  </section>
  <button class="haupt" data-a="seite" data-k="einkauf">Zur Einkaufsliste</button>`;
}

function laden() {
  const alle = posten(), da = alle.filter(imKorb).length, voll = da === alle.length;
  const lieblings = Object.keys(verteilung(z)).pop();
  return `<header class="kopf einkaufkopf">${pizzaSVG(lieblings, voll ? 4 : Math.floor(da / alle.length * 4))}<div><h1>Einkaufen</h1><p>${voll ? 'Alles da.' : `Noch ${alle.length - da} von ${alle.length}`}, für ${mz(z.anzahl, 'Pizza', 'Pizzen')}</p></div></header>
  ${einkauf(z).map(g => `<section class="karte liste"><h2>${g.titel}</h2>${g.posten.map(p => `<div class="reihe"><button class="posten" role="checkbox" aria-checked="${imKorb(p)}" data-a="haken" data-k="${p.id}"><i></i><span><b>${esc(p.name)}</b>${p.info ? `<small>${p.info}</small>` : ''}</span><em>${p.menge}</em></button>${p.eigen ? `<button class="weg" data-a="weg" data-k="${p.id}" aria-label="${esc(p.name)} entfernen">×</button>` : ''}</div>`).join('')}</section>`).join('')}
  <form id="mehr"><input name="n" placeholder="Noch etwas, z. B. Getränke" aria-label="Eigener Eintrag" autocomplete="off" maxlength="60"><button>Hinzufügen</button></form>
  <button class="haupt" data-a="kochen" ${voll || z.eingekauft ? '' : 'disabled'}>${voll || z.eingekauft ? 'Weiter zur Zubereitung' : 'Erst alles abhaken'}</button>`;
}

function kochen() {
  const s = ablauf(z), offen = s.findIndex(q => !z.fertig[q.id]);
  if (offen < 0 && !z.ansicht) return `<header class="kopf fertig"><div class="minis">${Object.keys(verteilung(z)).map(k => pizzaSVG(k)).join('')}</div><h1>Guten Appetit!</h1><p>Basilikum drauf und heiß servieren.</p></header>${zeitplan(s, -1)}<button class="haupt" data-a="neu">Neuen Pizzaabend planen</button>`;
  let i = s.findIndex(q => q.id === z.ansicht); if (i < 0) i = Math.max(0, offen);
  const q = s[i], ende = z.timer[q.id], warten = q.wann - Date.now(), ist = z.fertig[q.id];
  const laufend = s.filter(o => o.id !== q.id && z.timer[o.id]);
  return `<header class="kopf"><p class="nr">Schritt ${i + 1} von ${s.length}</p><h1>${q.t}</h1><p>${wann(q.wann)}</p></header>
  ${laufend.map(o => `<button class="nebenbei" data-a="zeige" data-k="${o.id}"><span>${o.t}</span><b data-ende="${z.timer[o.id]}">${rest(z.timer[o.id] - Date.now())}</b></button>`).join('')}
  ${!ist && warten > 45 * 60000 ? `<p class="spaeter">Noch nicht dran. Du kannst aber schon nachlesen, was kommt.</p>` : ''}
  <section class="karte schritt">
    ${q.braucht ? `<ul class="braucht">${q.braucht.map(b => `<li>${b}</li>`).join('')}</ul>` : ''}
    ${q.x.map(p => `<p>${p}</p>`).join('')}
    ${q.sorten ? `<div class="belege">${Object.entries(q.sorten).map(([k, n]) => `<div>${pizzaSVG(k)}<span><b>${n} × ${SORTEN[k].name}</b><small>${SORTEN[k].belag}</small></span></div>`).join('')}</div>` : ''}
    ${q.timer ? `<div class="timer">${ende ? `<strong data-ende="${ende}">${rest(ende - Date.now())}</strong><button data-a="stopp" data-k="${q.id}">Timer beenden</button>` : `<button data-a="timer" data-k="${q.id}">Timer starten, ${dauer(q.timer)}</button>`}</div>` : ''}
    ${q.tipp ? `<p class="tipp">${q.tipp}</p>` : ''}
  </section>
  <button class="haupt" data-a="${ist ? 'aktuell' : 'fertig'}" data-k="${q.id}">${ist ? 'Zum aktuellen Schritt' : q.knopf || (q.parallel ? 'Weiter, läuft nebenbei' : 'Erledigt, weiter')}</button>
  ${zeitplan(s, i)}`;
}

function zeitplan(s, i) {
  let tag = '';
  return `<section class="karte plan"><h2>Zeitplan</h2>${s.map((q, j) => {
    const t = tagName(q.wann), kopf = t !== tag ? `<h3>${tag = t}</h3>` : '';
    return `${kopf}<div class="zeile${j === i ? ' jetzt' : ''}${z.fertig[q.id] ? ' ok' : ''}"><button class="kreis" role="checkbox" aria-checked="${!!z.fertig[q.id]}" aria-label="${q.t} erledigt" data-a="umschalten" data-k="${q.id}"></button><button class="name" data-a="zeige" data-k="${q.id}"><time>${uhrzeit(q.wann)}</time><span>${q.t}</span></button></div>`;
  }).join('')}<div class="zeile essen"><i></i><span class="name"><time>${z.uhr}</time><span>Die erste Pizza ist fertig</span></span></div></section>`;
}

const SEITEN = { plan: ['Planen', plan], einkauf: ['Einkaufen', laden], kochen: ['Zubereiten', kochen] };
function zeige(hoch) {
  sichern();
  $('#app').innerHTML = SEITEN[z.seite][1]();
  $('#tabs').innerHTML = Object.entries(SEITEN).map(([k, [n]]) => `<button data-a="seite" data-k="${k}" ${z.seite === k ? 'aria-current="page"' : ''} ${k === 'kochen' && !z.eingekauft ? 'disabled' : ''}>${n}</button>`).join('');
  if (hoch) scrollTo(0, 0);
}

/* Timer: Endzeit wird gespeichert, läuft also auch nach dem Schließen weiter */
let ton, wach; const gemeldet = new Set();
function klingeln() {
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  if (!ton) return;
  for (let i = 0; i < 6; i++) {
    const o = ton.createOscillator(), g = ton.createGain(), t = ton.currentTime + i * 0.35;
    o.frequency.value = i % 2 ? 1175 : 880; o.connect(g).connect(ton.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.start(t); o.stop(t + 0.33);
  }
}
async function wachbleiben() { // Bildschirm nur bei kurzen Timern anlassen
  const kurz = Object.values(z.timer).some(e => e > Date.now() && e - Date.now() < 36 * 60000);
  try {
    if (kurz && !wach && !document.hidden) { wach = await navigator.wakeLock.request('screen'); wach.onrelease = () => wach = null; }
    else if (!kurz && wach) wach.release();
  } catch {}
}
function tick() {
  document.querySelectorAll('[data-ende]').forEach(e => {
    const r = e.dataset.ende - Date.now();
    e.textContent = r > 0 ? rest(r) : 'Fertig!'; e.classList.toggle('um', r <= 0);
  });
  for (const e of Object.values(z.timer)) if (e <= Date.now() && !gemeldet.has(e)) { gemeldet.add(e); klingeln(); wachbleiben(); }
}

const TUN = {
  seite(b) { z.seite = b.dataset.k; z.ansicht = null; return true; },
  anzahl(b) {
    z.anzahl = Math.min(16, Math.max(1, z.anzahl + +b.dataset.d));
    let zuviel = Object.values(z.sorten).reduce((a, n) => a + n, 0) - z.anzahl;
    for (const k of Object.keys(z.sorten).reverse()) while (zuviel > 0 && z.sorten[k]) { z.sorten[k]--; zuviel--; }
  },
  sorte(b) { z.sorten[b.dataset.k] = Math.max(0, (z.sorten[b.dataset.k] || 0) + +b.dataset.d); },
  oel(b) { z.oel = b.dataset.k === 'ja'; },
  teig(b) { z.teig = b.dataset.k; },
  haken(b) { const p = posten().find(p => p.id === b.dataset.k); if (imKorb(p)) delete z.korb[p.id]; else z.korb[p.id] = marke(p); },
  weg(b) { z.eigene = z.eigene.filter(e => e.id !== b.dataset.k); delete z.korb[b.dataset.k]; },
  kochen() { z.eingekauft = true; z.seite = 'kochen'; return true; },
  timer(b) { ton = ton || new (window.AudioContext || window.webkitAudioContext)(); ton.resume(); z.timer[b.dataset.k] = Date.now() + ablauf(z).find(q => q.id === b.dataset.k).timer * 60000; wachbleiben(); },
  stopp(b) { delete z.timer[b.dataset.k]; wachbleiben(); },
  fertig(b) {
    const q = ablauf(z).find(q => q.id === b.dataset.k);
    z.fertig[q.id] = true; z.ansicht = null; if (!q.parallel) delete z.timer[q.id];
    if (q.id === 'backen') z.timer = {}; wachbleiben(); return true;
  },
  umschalten(b) { const k = b.dataset.k; if (z.fertig[k]) delete z.fertig[k]; else z.fertig[k] = true; },
  zeige(b) { z.ansicht = b.dataset.k; return true; },
  aktuell() { z.ansicht = null; return true; },
  neu() { if (!confirm('Einkaufsliste und Schritte zurücksetzen?')) return; const a = z; z = { ...neu(), anzahl: a.anzahl, sorten: a.sorten }; return true; },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const { a, k, d } = b.dataset, hoch = TUN[a](b);
  zeige(hoch);
  if (!hoch) [...document.querySelectorAll(`[data-a="${a}"]`)].find(x => x.dataset.k === k && x.dataset.d === d)?.focus({ preventScroll: true });
});
document.addEventListener('change', e => {
  const f = e.target.dataset.f; if (!f) return;
  if (e.target.value) z[f] = e.target.value;
  zeige();
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const n = e.target.n.value.trim(); if (!n) return;
  z.eigene.push({ id: 'e' + Date.now(), name: n }); zeige(); $('#mehr input').focus({ preventScroll: true });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!document.activeElement?.matches('input')) zeige(); tick(); wachbleiben(); } });
setInterval(tick, 1000);
zeige(); tick();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');
