// Mengen und Ablauf. Teig, Sauce und Backzeiten: "Der beste Pizzateig" aus der Rezepte-App.
// Alle Mengen gelten pro Pizza, das Rezept ergibt 4 Pizzen aus 500 g Mehl.
const SORTEN = {
  margherita: { name: 'Margherita', belag: 'Mozzarella und Basilikum' },
  salami: { name: 'Salami', belag: 'Mozzarella und Salami' },
  schinken: { name: 'Schinken & Pilze', belag: 'Mozzarella, Schinken und Champignons' },
  thunfisch: { name: 'Thunfisch', belag: 'Mozzarella, Thunfisch und Zwiebelringe' },
  gemuese: { name: 'Gemüse', belag: 'Mozzarella, Paprika, Champignons und Zwiebeln' },
  hawaii: { name: 'Hawaii', belag: 'Mozzarella, Schinken und Ananas' },
};

const BRUCH = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
function zahl(v) {
  v = Math.round(v * 4) / 4;
  const g = Math.floor(v), b = BRUCH[v - g] || '';
  return (g || !b ? g : '') + b;
}
const komma = v => String(Math.round(v * 10) / 10).replace('.', ',');
const mz = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

// Wie oft jede Sorte gebacken wird; der Rest ist Margherita.
function verteilung(z) {
  const v = {}; let rest = z.anzahl;
  for (const k in SORTEN) if (k !== 'margherita' && z.sorten[k]) { v[k] = z.sorten[k]; rest -= v[k]; }
  return rest > 0 ? { margherita: rest, ...v } : v;
}

function mengen(z) {
  const n = z.anzahl, s = k => z.sorten[k] || 0, dip = z.oel ? n : 0;
  return {
    n, mehl: 125 * n, wasser: 75 * n, salz: n / 2, hefe: 1.25 * n, tomaten: 100 * n,
    knoblauch: Math.max(1, Math.ceil(n / 2)), basilikum: Math.ceil(1.5 * n), oregano: 0.75 * n, mozzarella: n,
    salami: 50 * s('salami'), schinken: 50 * (s('schinken') + s('hawaii')),
    pilze: 50 * (s('schinken') + s('gemuese')), thunfisch: Math.ceil(s('thunfisch') / 2),
    zwiebeln: Math.ceil(s('thunfisch') / 2 + s('gemuese') / 4), paprika: Math.ceil(s('gemuese') / 2),
    ananas: Math.ceil(s('hawaii') / 4),
    oel: 25 * dip, oelZehen: dip, oelSalz: dip / 8, petersilie: dip / 2, // Knoblauchöl
  };
}

// [id, Name, was in den Wagen kommt, Hinweis]
function einkauf(z) {
  const m = mengen(z);
  const g = [
    ['Obst & Gemüse', [
      ['basilikum', 'Basilikum', '1 Topf'],
      ['knoblauch', 'Knoblauch', mz(Math.ceil((m.knoblauch + m.oelZehen) / 10), 'Knolle', 'Knollen'), mz(m.knoblauch + m.oelZehen, 'Zehe', 'Zehen') + ' gebraucht'],
      m.oel && ['petersilie', 'Glatte Petersilie', '1 Bund', 'für das Knoblauchöl'],
      m.pilze && ['pilze', 'Champignons', m.pilze + ' g'],
      m.paprika && ['paprika', 'Paprika', String(m.paprika)],
      m.zwiebeln && ['zwiebeln', 'Rote Zwiebeln', String(m.zwiebeln)],
    ]],
    ['Kühlregal', [
      ['mozzarella', 'Mozzarella', mz(m.mozzarella, 'Kugel', 'Kugeln'), 'à 125 g, eine pro Pizza'],
      ['hefe', 'Frische Hefe', '1 Würfel', `${komma(m.hefe)} g gebraucht. Oder 1 Päckchen Trockenhefe`],
      m.salami && ['salami', 'Salami in Scheiben', m.salami + ' g'],
      m.schinken && ['schinken', 'Gekochter Schinken', m.schinken + ' g'],
    ]],
    ['Konserven & Backen', [
      ['mehl', 'Weizenmehl Type 405', mz(Math.ceil((m.mehl + 50) / 1000), 'Packung', 'Packungen'), `à 1 kg, ${m.mehl} g für den Teig plus etwas zum Ausrollen`],
      ['tomaten', 'Pizzatomaten', mz(Math.ceil(m.n / 4), 'Dose', 'Dosen'), 'à 400 g, oder geschälte Tomaten'],
      m.thunfisch && ['thunfisch', 'Thunfisch', mz(m.thunfisch, 'Dose', 'Dosen')],
      m.ananas && ['ananas', 'Ananas in Stücken', mz(m.ananas, 'kleine Dose', 'kleine Dosen')],
    ]],
    ['Zu Hause nachsehen', [
      ['salz', 'Salz', zahl(m.salz + m.oelSalz) + ' TL'],
      m.oel && ['olivenoel', 'Olivenöl', m.oel + ' ml', 'für das Knoblauchöl'],
      ['zucker', 'Zucker', '1 Prise'],
      ['pfeffer', 'Pfeffer', 'etwas'],
      ['oregano', 'Oregano, getrocknet', zahl(m.oregano) + ' TL'],
      ['backpapier', 'Backpapier', mz(m.n, 'Bogen', 'Bögen'), 'möglichst hitzefest bis 250 °C'],
    ]],
    ['Selbst ergänzt', z.eigene.map(e => [e.id, e.name, '', '', true])],
  ];
  return g.map(([titel, ps]) => ({ titel, posten: ps.filter(Boolean).map(([id, name, menge, info, eigen]) => ({ id, name, menge, info, eigen })) })).filter(x => x.posten.length);
}

// Alle Schritte, vom Essen aus rückwärts geplant. ab = Minuten vor dem Essen.
function ablauf(z) {
  const m = mengen(z), n = m.n, nacht = z.teig === 'nacht', start = nacht ? 1440 : 555;
  const v = verteilung(z);
  const belag = [
    `${mz(m.mozzarella, 'Kugel', 'Kugeln')} Mozzarella`, m.salami && `${m.salami} g Salami`, m.schinken && `${m.schinken} g Schinken`,
    m.pilze && `${m.pilze} g Champignons`, m.paprika && `${m.paprika} Paprika`,
    m.zwiebeln && mz(m.zwiebeln, 'rote Zwiebel', 'rote Zwiebeln'), m.thunfisch && `${mz(m.thunfisch, 'Dose', 'Dosen')} Thunfisch`,
    m.ananas && `${mz(m.ananas, 'kleine Dose', 'kleine Dosen')} Ananas`,
  ].filter(Boolean);
  const schneiden = [
    'Mozzarella in Stücke zupfen und in einem Sieb abtropfen lassen, sonst weicht der Boden durch.',
    m.schinken && 'Schinken in Streifen schneiden.', m.pilze && 'Champignons putzen und in dünne Scheiben schneiden.',
    m.paprika && 'Paprika entkernen und in schmale Streifen schneiden.', m.zwiebeln && 'Zwiebeln schälen und in feine Ringe schneiden.',
    (m.thunfisch || m.ananas) && [m.thunfisch && 'Thunfisch', m.ananas && 'Ananas'].filter(Boolean).join(' und ') + ' gut abtropfen lassen.',
  ].filter(Boolean);
  const s = [
    { id: 'wiegen', ab: start, t: 'Teigzutaten abwiegen', braucht: [`${m.mehl} g Mehl`, `${m.wasser} ml lauwarmes Wasser`, `${zahl(m.salz)} TL Salz`, `${komma(m.hefe)} g frische Hefe (oder ${komma(m.hefe * 0.35)} g Trockenhefe)`],
      x: ['Mehl und Salz in die Rührschüssel sieben.', 'Das Wasser soll sich lauwarm anfühlen, 30 bis 37 °C.'], tipp: 'So wenig Hefe ist richtig. Der Teig hat viel Zeit zum Gehen.' },
    { id: 'mischen', ab: start - 5, t: 'Hefe auflösen', x: ['Die Hefe in das lauwarme Wasser bröseln und rühren, bis sie sich aufgelöst hat.', 'Das Hefewasser zum Mehl gießen.'], tipp: 'Trockenhefe direkt unter das Mehl mischen.' },
    { id: 'kneten', ab: start - 10, t: 'Teig kneten', timer: 20, x: ['Mit Küchenmaschine oder Knethaken kneten, bis der Teig glatt und elastisch ist.', 'Die vollen 20 Minuten durchhalten, das macht den Boden knusprig.'], tipp: n > 8 ? 'Bei so viel Teig besser in zwei Portionen kneten.' : 'Ein Handrührgerät kann dabei heiß werden. Dann eine Pause machen.' },
    { id: 'gehen', ab: start - 30, t: 'Teig gehen lassen', timer: 120, x: ['Die Schüssel mit einem feuchten Tuch abdecken und bei Raumtemperatur stehen lassen.'] },
    { id: 'kugeln', ab: start - 150, t: n === 1 ? 'Eine Kugel formen' : `${n} Kugeln formen`, x: [n === 1 ? 'Den Teig zu einer glatten Kugel formen.' : `Den Teig in ${n} Stücke zu je etwa 200 g teilen und zu glatten Kugeln formen.`, 'Mit Abstand in eine bemehlte Form legen und abdecken.'], tipp: 'Übrige Kugeln kannst du einfrieren, sie halten einen Monat.' },
    ...(nacht ? [
      { id: 'kuehlen', ab: start - 165, t: 'Über Nacht in den Kühlschrank', x: ['Die Form gut abgedeckt in den Kühlschrank stellen.', 'Dort reift der Teig 12 bis 24 Stunden. Für heute bist du fertig.'], knopf: 'Steht im Kühlschrank' },
      { id: 'raus', ab: 120, t: 'Teig aus dem Kühlschrank holen', x: ['Die Kugeln abgedeckt bei Raumtemperatur stehen lassen. Kalter Teig zieht sich beim Ausrollen zusammen.', 'Du kannst inzwischen weitermachen.'], timer: 90, parallel: true },
    ] : [
      { id: 'ruhen', ab: start - 165, t: 'Kugeln ruhen lassen', timer: 360, parallel: true, x: ['Abgedeckt bei Raumtemperatur stehen lassen, bis sie deutlich größer sind.', 'Sauce und Belag kannst du in dieser Zeit vorbereiten.'] },
    ]),
    { id: 'sauce', ab: 90, t: 'Tomatensauce pürieren', braucht: [`${m.tomaten} g Tomaten`, mz(m.knoblauch, 'Knoblauchzehe', 'Knoblauchzehen'), `${m.basilikum} Blätter Basilikum`, `${zahl(m.oregano)} TL Oregano`, '1 Prise Zucker', 'Salz und Pfeffer'], x: ['Alles zusammen kalt pürieren und abschmecken. Kochen ist nicht nötig.'] },
    { id: 'belag', ab: 75, t: 'Belag vorbereiten', braucht: belag, x: schneiden },
    m.oel && { id: 'oel', ab: 65, t: 'Knoblauchöl ansetzen', braucht: [`${m.oel} ml Olivenöl`, mz(m.oelZehen, 'Knoblauchzehe', 'Knoblauchzehen'), `${zahl(m.petersilie)} EL gehackte Petersilie`, `${zahl(m.oelSalz)} TL Salz`],
      x: ['Den Knoblauch sehr fein hacken, mit dem Salz bestreuen und mit der flachen Messerklinge zu einer Paste zerreiben.', 'Mit dem Öl verrühren und ziehen lassen, bis die Pizza fertig ist.', 'Die Petersilie hacken und beiseitestellen. Sie kommt erst kurz vor dem Essen dazu, dann bleibt sie grün.'], tipp: 'Frisch verbrauchen. Reste sofort in den Kühlschrank stellen und in 2 bis 3 Tagen aufessen, nie bei Raumtemperatur aufheben.' },
    { id: 'ofen', ab: 60, t: 'Ofen vorheizen', x: ['Den Ofen auf die höchste Stufe stellen, etwa 250 bis 270 °C.', 'Backblech oder Pizzastein gleich mit aufheizen.'], tipp: 'Viele Backpapiere vertragen nur 220 bis 250 °C, das steht auf der Packung. Wird dein Ofen heißer, backe ohne Papier: Pizza auf einem bemehlten Brett belegen und auf das heiße Blech gleiten lassen.', timer: 35, parallel: true },
    { id: 'belegen', ab: 25, t: 'Ausrollen und belegen', sorten: v, x: ['Eine Kugel auf Backpapier oder einem bemehlten Brett etwa 4 mm dünn ausrollen oder ziehen.', 'Sauce dünn verteilen, einen Rand frei lassen, dann belegen.'], tipp: 'Basilikum erst nach dem Backen auflegen, sonst verbrennt es.' },
    { id: 'backen', ab: 12, t: 'Backen', timer: 10, x: ['Die Pizza auf das heiße Blech ziehen. Sie braucht 7 bis 12 Minuten, bis der Rand goldbraun ist.', 'Schau ab Minute 7 regelmäßig nach.', n > 1 && 'Während eine Pizza backt, die nächste belegen. Den Timer kannst du für jede neu starten.', m.oel && 'Petersilie ins Knoblauchöl rühren. Die fertige Pizza am Rand damit bestreichen, eine Calzone ringsum. Den Rest zum Dippen hinstellen.'].filter(Boolean), tipp: n > 1 ? `Nacheinander gebacken dauern ${n} Pizzen etwa ${n * 10} Minuten.` : '', knopf: n > 1 ? 'Alle Pizzen sind fertig' : 'Pizza ist fertig' },
  ].filter(Boolean);
  const essen = new Date(`${z.tag}T${z.uhr}`).getTime();
  return s.map(q => ({ ...q, wann: essen - q.ab * 60000 }));
}
