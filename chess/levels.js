// Spielstufen für /chess und /grimvault, gemessen in Duellen Stufe gegen Stufe (siehe Vault, Schach).
// Der Computer rechnet immer ehrlich und wählt dann zwischen seinen besten Zügen: je schlechter ein Zug,
// desto seltener. cap ist der größte erlaubte Fehler in Hundertstelbauern, T die Streuung.
// Nicht UCI_Elo verwenden: "1350" spielte schwächer als eine Suche mit Tiefe 5.
export const STRENGTH = [
  { depth: 2, m: 8, T: 110, cap: 320 },
  { depth: 3, m: 7, T: 80, cap: 250 },
  { depth: 4, m: 7, T: 55, cap: 170 },
  { depth: 6, m: 6, T: 40, cap: 120 },
  { depth: 7, m: 5, T: 26, cap: 80 },
  { depth: 9, m: 4, T: 14, cap: 45 },
  { depth: 12, m: 3, T: 6, cap: 25 },
  { movetime: 1500 },
];
const val = (l) => (l.mate == null ? l.cp : l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10);
export async function think(engine, fen, level) {
  const L = STRENGTH[level], r = await engine.go(fen, { depth: L.depth, movetime: L.movetime || 2500, multipv: L.m || 1, options: { UCI_LimitStrength: false, 'Skill Level': 20 } });
  if (!L.T || !r.best || r.lines.length < 2) return r.best;
  const top = val(r.lines[0]), c = r.lines.filter((l) => top - val(l) <= L.cap), w = c.map((l) => Math.exp((val(l) - top) / L.T));
  let q = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < c.length; i++) if ((q -= w[i]) <= 0) return c[i].pv[0];
  return r.best;
}
