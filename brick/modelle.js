// Modelle merken: überall als Entwurf im Browser, auf brick.illstyles.de zusätzlich in der Familien-Datenbank.
// Eigene Modelle speichern sich nach dem ersten Mal von selbst, Modelle von anderen werden nur als Kopie gespeichert.
const FAMILIE = /^brick\.illstyles\.de$/.test(location.hostname) || (location.port === '4262' && location.pathname.startsWith('/brick/'));
const ENTWURF = 'brick-entwurf', NAME = 'brick-name';
// Mitgelieferte Modelle, auch direkt über ?modell=f40, ?modell=delorean, ?modell=delorean-flug
const VORLAGEN = { f40: { name: 'Ferrari F40', teile: 308 }, delorean: { name: 'DeLorean', teile: 323 }, 'delorean-flug': { name: 'DeLorean, Flugmodus', teile: 340 } };
const el = (h, p) => { const t = document.createElement('template'); t.innerHTML = h.trim(); const n = t.content.firstChild; p?.append(n); return n; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const neueId = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const speicher = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const svg = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ORDNER = svg('<rect x="3.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="3.500" y="13.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="13.500" width="7" height="7" rx="1.500"/>');
const STIFT = svg('<path d="m4 20 1-4.500L16.500 4 20 7.500 8.500 19z"/>'), TONNE = svg('<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>'), PLUS = svg('<path d="M12 5v14M5 12h14"/>');

const STIL = `
  #more-menu #m-save.los { background: #ffcf33; }
  #m-save { display: none; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.1); color: #fff; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; }
  #m-open { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  #m-open span { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
  #m-save.da { display: flex; } #m-save.los { background: #ffcf33; border-color: #ffcf33; color: #1a1a1a; }
  #m-save:disabled { opacity: .75; cursor: default; }
  .m-dlg { margin: auto; border: 0; padding: 0; color: #f2f2f3; background: #202125; border-radius: 20px; box-shadow: 0 30px 90px rgba(0,0,0,.55); max-width: none; max-height: none; font-size: 16px; }
  .m-dlg::backdrop { background: rgba(10,10,12,.55); backdrop-filter: blur(5px); }
  .m-dlg h2 { margin: 0; font-size: 21px; } .m-dlg p { margin: 8px 0 0; color: #b8bac0; line-height: 1.45; }
  .m-dlg button { font: inherit; font-weight: 600; min-height: 46px; padding: 0 18px; border-radius: 12px; border: 0; background: rgba(255,255,255,.12); color: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
  .m-dlg button.ja { background: #ffcf33; color: #1a1a1a; } .m-dlg button.rot { background: #c62828; }
  .m-klein { width: min(420px, calc(100vw - 32px)); padding: 24px; }
  .m-klein label { display: block; margin: 18px 0 6px; font-size: 14px; color: #b8bac0; }
  .m-klein input { width: 100%; box-sizing: border-box; font: inherit; font-size: 18px; padding: 12px 14px; border-radius: 12px; border: 2px solid #4a4c54; background: #16171a; color: #fff; }
  .m-klein input:focus { outline: none; border-color: #ffcf33; }
  .m-reihe { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; margin-top: 22px; }
  #m-galerie { width: min(1040px, calc(100vw - 32px)); height: min(760px, calc(100dvh - 32px)); }
  #m-galerie[open] { display: flex; flex-direction: column; }
  .m-kopf { display: flex; align-items: center; gap: 12px; padding: 18px 20px 12px; flex-wrap: wrap; } .m-kopf h2 { flex: 1; min-width: 120px; }
  .m-kopf button.zu { width: 46px; padding: 0; }
  .m-wer { display: flex; gap: 8px; padding: 0 20px 12px; overflow-x: auto; flex: none; } .m-wer button { min-height: 44px; border-radius: 22px; white-space: nowrap; font-size: 15px; } .m-wer button.an { background: #fff; color: #1a1a1a; }
  .m-gitter { flex: 1; overflow-y: auto; padding: 4px 20px 24px; display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 16px; align-content: start; }
  .m-karte { background: #2b2d33; border-radius: 16px; overflow: hidden; position: relative; }
  .m-karte.hier { box-shadow: 0 0 0 3px #ffcf33; }
  .m-karte .auf { all: unset; box-sizing: border-box; display: block; width: 100%; cursor: pointer; } .m-karte .auf:focus-visible { outline: 3px solid #ffcf33; outline-offset: -3px; }
  .m-karte img, .m-karte .leer { display: block; width: 100%; aspect-ratio: 4/3; object-fit: cover; background: #3a3d45; }
  .m-karte .txt { padding: 10px 14px 12px; } .m-karte b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .m-karte small { color: #b8bac0; font-size: 13.5px; }
  .m-karte .werk { display: flex; gap: 6px; position: absolute; right: 8px; top: 8px; } .m-karte .werk button { width: 44px; min-height: 44px; padding: 0; background: rgba(20,20,24,.72); }
  .m-leer { grid-column: 1/-1; text-align: center; padding: 60px 20px; color: #b8bac0; line-height: 1.5; }
  #m-toast { position: fixed; left: 50%; top: calc(96px + env(safe-area-inset-top)); transform: translateX(-50%); z-index: 500; background: #45484f; color: #fff; border-radius: 14px; padding: 12px 18px; display: none; gap: 14px; align-items: center; box-shadow: 0 10px 40px rgba(0,0,0,.4); max-width: calc(100vw - 32px); }
  #m-toast.da { display: flex; } #m-toast button { all: unset; color: #ffcf33; font-weight: 700; cursor: pointer; padding: 10px 4px; white-space: nowrap; }
  @media (max-width: 700px) { #m-open span { display: none; } #m-open { padding: 0 11px !important; } #m-save { padding: 0 10px; font-size: 13px; } .m-gitter { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; } }
`;

export function dialog(html, klasse = 'm-klein') {
  const d = el(`<dialog class="m-dlg ${klasse}">${html}</dialog>`, document.body);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('keydown', e => e.stopPropagation());      // Tasten steuern nicht nebenbei die Kamera
  d.showModal(); return d;
}

// app: { daten(), laden(daten), leeren(), bild(), anzahl(), demo() }
export function initModelle(app) {
  let doc = null;            // gespeichertes Modell { id, name, von, stand }
  let ich = speicher.get(NAME) || '';
  let offen = false, still = false, laeuft = null, uhr = 0, uhr2 = 0, fehlt = '';
  const mein = () => doc && doc.von.toLowerCase() === ich.toLowerCase();

  document.head.append(el(`<style>${STIL}</style>`));
  const toast = el('<div id="m-toast" role="status"></div>', document.body); let tUhr = 0;
  const sag = (t, knopf, fn, ms = 6000) => { toast.replaceChildren(document.createTextNode(t)); if (knopf) { const b = el(`<button>${knopf}</button>`, toast); b.onclick = () => { toast.classList.remove('da'); fn(); }; } toast.classList.add('da'); clearTimeout(tUhr); tUhr = setTimeout(() => toast.classList.remove('da'), ms); };

  const frage = (titel, text, knoepfe) => new Promise(ok => {
    const d = dialog(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="m-reihe">${knoepfe.map(([t, k], i) => `<button data-i="${i}" class="${k || ''}">${t}</button>`).join('')}</div>`);
    let wahl = -1; d.querySelectorAll('button').forEach(b => b.onclick = () => { wahl = +b.dataset.i; d.close(); });
    d.addEventListener('close', () => ok(wahl));
  });

  // ── Entwurf im Browser ──
  const merken = () => speicher.set(ENTWURF, JSON.stringify({ doc, offen, daten: app.daten() }));
  async function start() {
    let e = null; try { e = JSON.parse(speicher.get(ENTWURF)); } catch {}
    still = true;
    if (e && e.daten?.s?.length) { doc = FAMILIE ? e.doc : null; offen = !!e.offen; await app.laden(e.daten); } else await app.demo();
    still = false; zeig();
    const v = new URLSearchParams(location.search).get('modell');
    if (VORLAGEN[v]) { history.replaceState(null, '', location.pathname); await vorlage(v, !!(e && e.offen)); return; }
    if (FAMILIE && offen && mein()) sichern();
  }

  async function vorlage(id, fragen) {
    if (FAMILIE ? !await frei() : fragen && await frage('Entwurf ersetzen?', `Statt deines Entwurfs wird der ${VORLAGEN[id].name} geladen. Dein Entwurf geht dabei verloren.`, [['Abbrechen'], ['Ersetzen', 'ja']]) !== 1) return false;
    const r = await fetch(`data/${id}.json?v=5`); if (!r.ok) throw new Error('Das Modell konnte nicht geladen werden.');
    const daten = await r.json();
    still = true; try { await app.laden(daten); } finally { still = false; }
    doc = null; offen = false; fehlt = ''; merken(); zeig();
    return true;
  }

  // Wird bei jeder Änderung am Modell gerufen
  function geaendert() {
    if (still) return;
    offen = true; fehlt = '';
    clearTimeout(uhr); uhr = setTimeout(merken, 400);
    if (FAMILIE && mein()) { clearTimeout(uhr2); uhr2 = setTimeout(sichern, 2500); }
    zeig();
  }
  addEventListener('pagehide', () => { if (offen) merken(); });
  if (!FAMILIE) return { start, geaendert, vorlage };

  // ── Datenbank ──
  async function api(pfad, methode = 'GET', body) {
    let r;
    try { r = await fetch('api/' + pfad, { method: methode, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }); }
    catch { throw Object.assign(new Error('Keine Verbindung. Dein Modell bleibt auf diesem Gerät gemerkt.'), { netz: true }); }
    if (r.status === 401) { merken(); throw new Error('Bitte die Seite neu laden und noch einmal anmelden.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.fehler || 'Das hat nicht geklappt.'), { status: r.status });
    return d;
  }
  async function sichern() {
    if (laeuft) { await laeuft; if (!offen) return true; }
    if (!doc || !app.anzahl()) return true;          // leere Platte überschreibt kein Modell
    clearTimeout(uhr2);
    const ziel = doc; offen = false;
    laeuft = (async () => {
      try {
        const r = await api('modelle/' + ziel.id, 'PUT', { name: ziel.name, von: ziel.von, stand: ziel.stand, daten: app.daten(), bild: await app.bild() });
        ziel.stand = r.stand; fehlt = ''; merken(); return true;
      } catch (e) {
        offen = true;
        if (e.status === 409) {                      // auf einem anderen Gerät weitergebaut: nichts überschreiben
          doc = { id: neueId(), name: (ziel.name + ' (Kopie)').slice(0, 60), von: ich, stand: 0 };
          sag('Das Modell wurde woanders geändert. Dein Stand wird als Kopie gespeichert.');
          setTimeout(sichern, 0); return false;
        }
        fehlt = e.message; merken(); sag(e.message, 'Nochmal', sichern); return false;
      }
    })();
    zeig();
    const ok = await laeuft; laeuft = null; zeig();
    return ok;
  }
  addEventListener('online', () => { if (offen && mein()) sichern(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && offen && mein() && !laeuft) sichern(); });

  // ── Leiste ──
  const bar = document.getElementById('toolbar');
  const auf = el(`<button class="tool-btn" id="m-open" aria-label="Modelle">${ORDNER}<span>Modelle</span></button>`);
  const save = el('<button id="m-save"></button>');
  bar.prepend(auf, save, el('<div class="separator"></div>'));
  auf.onclick = galerie; save.onclick = () => mein() ? sichern() : speichernUnter();
  function zeig() {
    if (!FAMILIE) return;
    auf.querySelector('span').textContent = doc ? doc.name : 'Modelle';
    const [text, los, aus] = laeuft ? ['Speichert …', 0, 1] : fehlt ? ['Nicht gespeichert', 1, 0] : doc && !offen ? ['Gespeichert', 0, 1]
      : !doc ? ['Speichern', offen, 0] : mein() ? ['Speichert gleich', 0, 1] : ['Als Kopie speichern', 1, 0];
    save.textContent = text; save.className = 'da' + (los ? ' los' : ''); save.disabled = !!aus;
    document.body.classList.toggle('ungesichert', !!los);
  }

  // ── Dialoge ──
  const eingabe = (titel, felder, knopf) => new Promise(ok => {
    const d = dialog(`<form method="dialog"><h2>${esc(titel)}</h2>${felder.map(f => `<label>${esc(f.label)}<input name="${f.name}" value="${esc(f.wert || '')}" maxlength="${f.max}" placeholder="${esc(f.bsp || '')}" autocomplete="off" required></label>`).join('')}
      <div class="m-reihe"><button type="button" class="ab">Abbrechen</button><button class="ja">${knopf}</button></div></form>`);
    let r = null;
    d.querySelector('.ab').onclick = () => d.close();
    d.querySelector('form').onsubmit = () => { const w = Object.fromEntries([...new FormData(d.querySelector('form'))].map(([k, v]) => [k, v.trim()])); if (Object.values(w).every(Boolean)) r = w; };
    d.addEventListener('close', () => ok(r));
    const erst = [...d.querySelectorAll('input')].find(i => !i.value) || d.querySelector('input'); erst.focus(); erst.select();
  });
  async function speichernUnter() {
    if (!app.anzahl()) { sag('Auf der Platte liegt noch nichts zum Speichern.'); return false; }
    const kopie = doc && !mein();
    const r = await eingabe(kopie ? 'Als eigene Kopie speichern' : 'Modell speichern', [
      { name: 'name', label: 'Wie heißt das Modell?', wert: kopie ? doc.name : '', bsp: 'Rennauto', max: 60 },
      { name: 'von', label: 'Wer hat es gebaut?', wert: ich, bsp: 'Dein Name', max: 30 }], 'Speichern');
    if (!r) return false;
    ich = r.von; speicher.set(NAME, ich);
    doc = { id: neueId(), name: r.name, von: ich, stand: 0 }; offen = true;
    return sichern();
  }
  // Vor dem Wechsel: nichts Ungespeichertes verlieren
  async function frei() {
    if (laeuft) await laeuft;
    if (!offen || !app.anzahl()) return true;
    if (mein()) return await sichern() || (await frage('Nicht gespeichert', 'Die letzten Änderungen konnten nicht gespeichert werden.', [['Hier bleiben'], ['Trotzdem weiter', 'rot']])) === 1;
    const w = await frage('Erst speichern?', 'Dein Bau ist noch nicht gespeichert.', [['Verwerfen', 'rot'], ['Speichern', 'ja']]);
    return w === 0 ? true : w === 1 ? speichernUnter() : false;
  }
  async function oeffne(id) {
    const m = await api('modelle/' + id);
    still = true;
    try { await app.laden(m.daten); } finally { still = false; }
    doc = { id: m.id, name: m.name, von: m.von, stand: m.stand }; offen = false; fehlt = ''; merken(); zeig();
  }
  function neu() { still = true; app.leeren(); still = false; doc = null; offen = false; fehlt = ''; merken(); zeig(); }

  const datum = t => { const d = new Date(t), h = new Date(); return d.toDateString() === h.toDateString() ? 'heute' : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', ...(d.getFullYear() !== h.getFullYear() ? { year: 'numeric' } : {}) }); };
  async function galerie() {
    if (offen && mein()) await sichern();
    const d = dialog(`<div class="m-kopf"><h2>Modelle</h2><button class="ja neu">${PLUS}Neues Modell</button><button class="zu" aria-label="Schließen">✕</button></div><div class="m-wer"></div><div class="m-gitter"><div class="m-leer">Lade …</div></div>`, '');
    d.id = 'm-galerie';
    const g = d.querySelector('.m-gitter'), wer = d.querySelector('.m-wer'); let liste = [], nur = '';
    d.querySelector('.zu').onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.querySelector('.neu').onclick = async () => { if (await frei()) { neu(); d.close(); } };
    const mal = () => {
      const leute = [...new Set(liste.map(m => m.von))].sort((a, b) => a.localeCompare(b, 'de'));
      if (!leute.includes(nur)) nur = '';
      wer.hidden = leute.length < 2; wer.replaceChildren();
      if (leute.length > 1) for (const n of ['', ...leute]) { const b = el(`<button class="${n === nur ? 'an' : ''}">${esc(n || 'Alle')}</button>`, wer); b.onclick = () => { nur = n; mal(); }; }
      g.replaceChildren();
      if (!liste.length) g.append(el('<div class="m-leer">Noch keine Modelle gespeichert.<br>Bau etwas und tipp oben auf „Speichern“.</div>'));
      for (const m of liste.filter(m => !nur || m.von === nur)) {
        const eigen = m.von.toLowerCase() === ich.toLowerCase();
        const k = el(`<div class="m-karte${doc && doc.id === m.id ? ' hier' : ''}"><button class="auf" aria-label="${esc(m.name)} öffnen">${m.bild ? `<img src="api/bild/${m.id}?s=${m.stand}" alt="" loading="lazy">` : '<div class="leer"></div>'}
          <div class="txt"><b>${esc(m.name)}</b><small>${esc(m.von)} · ${m.steine} Teile · ${datum(m.zeit)}</small></div></button>${eigen ? `<div class="werk"><button class="um" aria-label="Umbenennen">${STIFT}</button><button class="weg" aria-label="Löschen">${TONNE}</button></div>` : ''}</div>`, g);
        k.querySelector('.auf').onclick = async () => { try { if (await frei()) { await oeffne(m.id); d.close(); } } catch (e) { sag(e.message); } };
        if (!eigen) continue;
        k.querySelector('.um').onclick = async () => {
          const r = await eingabe('Umbenennen', [{ name: 'name', label: 'Neuer Name', wert: m.name, max: 60 }], 'Fertig');
          if (r) try { await api('modelle/' + m.id, 'PUT', { name: r.name }); m.name = r.name; if (doc && doc.id === m.id) { doc.name = r.name; merken(); zeig(); } mal(); } catch (e) { sag(e.message); }
        };
        k.querySelector('.weg').onclick = async () => {
          if (await frage('Modell löschen?', `„${m.name}“ verschwindet für alle aus der Liste.`, [['Abbrechen'], ['Löschen', 'rot']]) !== 1) return;
          try {
            await api('modelle/' + m.id, 'DELETE'); liste = liste.filter(x => x !== m);
            if (doc && doc.id === m.id) { doc = null; offen = true; merken(); zeig(); }
            mal(); d.append(toast);
            sag(`„${m.name}“ gelöscht.`, 'Rückgängig', async () => { try { await api('modelle/' + m.id, 'PUT', { zurueck: true }); liste = await api('modelle'); mal(); } catch (e) { sag(e.message); } }, 9000);
          } catch (e) { sag(e.message); }
        };
      }
      if (!nur) for (const [id, v] of Object.entries(VORLAGEN)) {
        const k = el(`<div class="m-karte"><button class="auf" aria-label="${v.name} öffnen"><img src="data/${id}.jpg?v=4" alt="" loading="lazy"><div class="txt"><b>${v.name}</b><small>Vorlage · ${v.teile} Teile</small></div></button></div>`, g);
        k.querySelector('.auf').onclick = async () => { try { if (await vorlage(id)) d.close(); } catch (e) { sag(e.message); } };
      }
    };
    d.addEventListener('close', () => document.body.append(toast));
    d.append(toast);                                    // Meldungen auch über dem Dialog zeigen
    try { liste = await api('modelle'); mal(); } catch (e) { g.innerHTML = `<div class="m-leer">${esc(e.message)}</div>`; }
  }
  return { start, geaendert };
}
