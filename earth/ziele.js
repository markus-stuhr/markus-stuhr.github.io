// Von Hand gepflegt: Werte aus den Jahresberichten. Einmal im Jahr (Oktober/November) aktualisieren.
// ist/soll = heutiges Tempo / nötiges Tempo. Daraus rechnet app.js die Ampel:
//   >= 1 auf Kurs, >= 0.5 zu langsam, sonst gestört. ist 0 = falsche Richtung oder kein Fortschritt.

export const BUDGET = {            // Global Carbon Budget, 10.11.2026
  gt: 150, ab: Date.UTC(2027, 0, 1), proJahr: 43.3,
};

export const PFAD = {              // UNEP Emissions Gap Report 2026, Rückgang gegenüber 2025
  basis: 58.4,
  noetig: { 2030: 18, 2035: 45 },
  zugesagt: { 2030: [5, 8], 2035: [11, 15] },
};

const Q = {
  igcc: ['Indicators of Global Climate Change 2025', 'https://essd.copernicus.org/articles/18/3889/2026/'],
  gcb: ['Global Carbon Budget 2026', 'https://globalcarbonbudget.org/fossil-co2-emissions-decrease-in-2026/'],
  unep: ['UNEP Emissions Gap Report 2026 / Carbon Brief', 'https://www.carbonbrief.org/unep-opportunity-has-been-lost-to-meet-1-5c-warming-limit-without-overshoot'],
  irena: ['IRENA, September 2026 / Mercom', 'https://mercomindia.com/global-renewable-capacity-must-double-to-reach-11-2-tw-by-2030-report'],
  iea: ['IEA Global Methane Tracker 2026', 'https://www.iea.org/reports/global-methane-tracker-2026/key-findings'],
  wald: ['Forest Declaration Assessment 2026', 'https://forestdeclaration.org/press-release-2026/'],
  oecd: ['OECD, Mai 2026', 'https://www.oecd.org/en/publications/climate-finance-provided-and-mobilised-by-developed-countries-in-2013-2024_ab5eb9ad-en/full-report.html'],
};

export const ZIELE = [
  { id: 'waerme', ist: 0, soll: 1, quelle: Q.igcc,
    de: { name: 'Erwärmung auf 1,5 °C begrenzen', kurz: 'Paris 2015', warum: 'Die Temperatur steigt weiter',
      text: 'Die vom Menschen verursachte Erwärmung lag 2025 bei 1,37 °C und wächst um 0,27 °C pro Jahrzehnt. So wird 1,5 °C um 2030 erreicht. Laut UNEP lässt sich ein Überschreiten nicht mehr vermeiden, eine Rückkehr bis 2100 wäre noch möglich.',
      fakten: [['Stand 2025', '1,37 °C'], ['Anstieg', '0,27 °C je Jahrzehnt'], ['1,5 °C erreicht', 'um 2030'], ['Mit heutiger Politik', '2,8 °C in diesem Jahrhundert']] },
    en: { name: 'Limit warming to 1.5 °C', kurz: 'Paris 2015', warum: 'Temperature keeps rising',
      text: 'Human-induced warming stood at 1.37 °C in 2025 and is growing by 0.27 °C per decade. At that rate 1.5 °C is reached around 2030. According to UNEP an overshoot can no longer be avoided; returning below it by 2100 would still be possible.',
      fakten: [['2025 level', '1.37 °C'], ['Rate', '0.27 °C per decade'], ['1.5 °C reached', 'around 2030'], ['Under current policies', '2.8 °C this century']] } },
  { id: 'netto', ist: 0, soll: 1, quelle: Q.gcb,
    de: { name: 'CO₂-Ausstoß auf netto null senken', kurz: 'Um 2050', warum: 'Der Ausstoß steigt noch',
      text: 'Aus Kohle, Öl und Gas kommt 2026 voraussichtlich etwas weniger CO₂ als 2025. Weil aber mehr Wald und Land verloren geht, erreicht die Summe trotzdem einen Rekord.',
      fakten: [['CO₂ gesamt 2026', '43,3 Mrd. t (Prognose)'], ['2025', '42,8 Mrd. t'], ['Davon fossil 2026', '38,2 Mrd. t (−0,4 %)']] },
    en: { name: 'Cut CO₂ emissions to net zero', kurz: 'Around 2050', warum: 'Emissions still rising',
      text: 'CO₂ from coal, oil and gas is expected to dip slightly in 2026. But because more forest and land is being lost, the total still reaches a record.',
      fakten: [['Total CO₂ 2026', '43.3 bn t (projected)'], ['2025', '42.8 bn t'], ['Of which fossil 2026', '38.2 bn t (−0.4%)']] } },
  { id: 'zusagen', ist: 13, soll: 45, quelle: Q.unep,
    de: { name: 'Treibhausgase bis 2035 um 45 % senken', kurz: 'Gegenüber 2025, Pfad zurück zu 1,5 °C',
      text: 'Selbst wenn alle Staaten ihre Zusagen einhalten, sinkt der Ausstoß bis 2035 nur um 11 bis 15 %. Die Anzeige rechnet mit der Mitte, 13 %. Sie misst hier Versprechen, nicht Taten.',
      fakten: [['Nötig bis 2035', '−45 %'], ['Zugesagt bis 2035', '−11 bis −15 %'], ['Nötig bis 2030', '−18 %'], ['Zugesagt bis 2030', '−5 bis −8 %']] },
    en: { name: 'Cut greenhouse gases 45% by 2035', kurz: 'Versus 2025, the path back to 1.5 °C',
      text: 'Even if every country keeps its pledges, emissions fall only 11 to 15% by 2035. The meter uses the midpoint, 13%. Here it measures promises, not action.',
      fakten: [['Needed by 2035', '−45%'], ['Pledged by 2035', '−11 to −15%'], ['Needed by 2030', '−18%'], ['Pledged by 2030', '−5 to −8%']] } },
  { id: 'erneuerbare', ist: 693, soll: 1200, quelle: Q.irena,
    de: { name: 'Erneuerbare Energien verdreifachen', kurz: '11,2 Terawatt bis 2030, COP28',
      text: '2025 gingen so viele Anlagen ans Netz wie nie zuvor. Für das Ziel müsste der Zubau bis 2030 trotzdem im Schnitt auf 1.200 Gigawatt pro Jahr steigen.',
      fakten: [['Installiert Ende 2025', '5.155 GW'], ['Zubau 2025', '693 GW'], ['Nötig pro Jahr', '1.200 GW']] },
    en: { name: 'Triple renewable energy', kurz: '11.2 terawatts by 2030, COP28',
      text: 'More capacity came online in 2025 than ever before. To meet the goal, additions would still have to average 1,200 gigawatts a year until 2030.',
      fakten: [['Installed, end of 2025', '5,155 GW'], ['Added in 2025', '693 GW'], ['Needed per year', '1,200 GW']] } },
  { id: 'effizienz', ist: 1.7, soll: 5.6, quelle: Q.irena,
    de: { name: 'Tempo bei der Energieeffizienz verdoppeln', kurz: '4 % pro Jahr bis 2030, COP28',
      text: 'Die Welt soll jedes Jahr 4 % weniger Energie pro Wirtschaftsleistung brauchen. Weil sie seit Jahren darunter liegt, wären jetzt 5,6 % pro Jahr nötig. Andere Berichte nennen für 2025 rund 2 %, an der Einstufung ändert das nichts.',
      fakten: [['Verbesserung 2025', '1,7 %'], ['Vereinbart', '4 % pro Jahr'], ['Jetzt nötig', '5,6 % pro Jahr']] },
    en: { name: 'Double the pace of energy efficiency', kurz: '4% a year by 2030, COP28',
      text: 'The world is meant to use 4% less energy per unit of GDP every year. After years of falling short, it would now take 5.6% a year. Other reports put 2025 at around 2%, which does not change the rating.',
      fakten: [['Improvement in 2025', '1.7%'], ['Agreed', '4% a year'], ['Needed now', '5.6% a year']] } },
  { id: 'methan', ist: 0, soll: 1, quelle: Q.iea,
    de: { name: 'Methan um 30 % senken', kurz: 'Bis 2030 gegenüber 2020, Global Methane Pledge', warum: 'Kein Rückgang erkennbar',
      text: '159 Staaten und die EU machen mit. Die Internationale Energieagentur sieht bei Öl, Gas und Kohle aber kein Zeichen für einen Rückgang, und in der Luft steigt der Methangehalt weiter.',
      fakten: [['Öl, Gas und Kohle', '124 Mio. t pro Jahr'], ['Teilnehmer', '159 Staaten und die EU']] },
    en: { name: 'Cut methane by 30%', kurz: 'By 2030 versus 2020, Global Methane Pledge', warum: 'No decline visible',
      text: '159 countries plus the EU take part. But the International Energy Agency sees no sign of a decline from oil, gas and coal, and methane in the air keeps rising.',
      fakten: [['Oil, gas and coal', '124 m t a year'], ['Participants', '159 countries plus the EU']] } },
  { id: 'wald', ist: 1.24, soll: 1.4, quelle: Q.wald,
    de: { name: 'Entwaldung stoppen', kurz: 'Null bis 2030, Glasgow 2021',
      text: '2025 ging 15 % weniger Wald verloren als im Jahr davor. Wiederholt sich das jedes Jahr, wird das Ziel nur knapp verfehlt. Ein einzelnes gutes Jahr ist aber noch kein Trend: Nach Plan hätten es 2025 nur 4,2 Mio. Hektar sein dürfen.',
      fakten: [['Verlust 2025', '7,0 Mio. ha'], ['Nach Plan', '4,2 Mio. ha'], ['Rückgang zum Vorjahr', 'rund 1,2 Mio. ha'], ['Nötig pro Jahr', '1,4 Mio. ha']] },
    en: { name: 'Halt deforestation', kurz: 'Zero by 2030, Glasgow 2021',
      text: '15% less forest was lost in 2025 than the year before. Repeated every year, that would only narrowly miss the goal. But one good year is not a trend: the plan allowed just 4.2 m hectares in 2025.',
      fakten: [['Lost in 2025', '7.0 m ha'], ['On-track level', '4.2 m ha'], ['Drop from 2024', 'about 1.2 m ha'], ['Needed per year', '1.4 m ha']] } },
  { id: 'geld', ist: 3.9, soll: 14.8, quelle: Q.oecd,
    de: { name: 'Klimahilfe auf 300 Mrd. Dollar ausbauen', kurz: 'Pro Jahr bis 2035, COP29',
      text: 'Das alte Ziel von 100 Mrd. Dollar wird seit 2022 erfüllt. Für das neue müsste die Summe jedes Jahr um knapp 15 Mrd. wachsen, 2024 waren es knapp 4 Mrd. Im Jahr davor war der Zuwachs mit 17 Mrd. allerdings groß genug.',
      fakten: [['2024', '136,7 Mrd. $'], ['2023', '132,8 Mrd. $'], ['2022', '115,9 Mrd. $'], ['Nötiger Zuwachs', '14,8 Mrd. $ pro Jahr']] },
    en: { name: 'Raise climate finance to $300 billion', kurz: 'Per year by 2035, COP29',
      text: 'The old $100 bn goal has been met since 2022. For the new one, the total would have to grow by almost $15 bn every year; in 2024 it grew by just under $4 bn. The year before, however, growth of $17 bn was enough.',
      fakten: [['2024', '$136.7 bn'], ['2023', '$132.8 bn'], ['2022', '$115.9 bn'], ['Growth needed', '$14.8 bn a year']] } },
];

export const PROTOKOLL = [
  { d: '2026-11-10', quelle: Q.gcb, de: ['CO₂-Ausstoß erreicht neuen Rekord', 'Für 2026 werden 43,3 Mrd. Tonnen erwartet, obwohl der fossile Anteil leicht sinkt.'], en: ['CO₂ emissions hit a new record', '43.3 bn tonnes are expected for 2026, although the fossil share dips slightly.'] },
  { d: '2026-10-21', quelle: Q.unep, de: ['1,5 °C ohne Überschreiten nicht mehr machbar', 'UNEP beschreibt jetzt den Rückweg: Höhepunkt bei 1,7 bis 1,8 °C, danach bis 2100 zurück auf 1,5 °C.'], en: ['1.5 °C without overshoot no longer feasible', 'UNEP now describes the way back: a peak at 1.7 to 1.8 °C, then a return to 1.5 °C by 2100.'] },
  { d: '2026-05-21', quelle: Q.oecd, de: ['Behoben: 100-Mrd.-Dollar-Ziel zum dritten Mal erfüllt', 'Mit zwei Jahren Verspätung: Zugesagt war die Summe ursprünglich für 2020.'], en: ['Resolved: $100 bn goal met for the third time', 'Two years late: the sum was originally promised for 2020.'] },
  { d: '2026-01-27', quelle: null, de: ['USA verlassen das Pariser Abkommen', 'Der Austritt wird ein Jahr nach der Kündigung wirksam.'], en: ['United States leaves the Paris Agreement', 'The withdrawal takes effect one year after notice was given.'] },
  { d: '2024', quelle: Q.igcc, de: ['Erstes Jahr über 1,5 °C', '2024 lag 1,51 °C über dem vorindustriellen Niveau. Das Ziel gilt für den langjährigen Wert und ist damit formal noch nicht gerissen.'], en: ['First year above 1.5 °C', '2024 was 1.51 °C above pre-industrial levels. The goal refers to the long-term value, so it is not formally breached yet.'] },
  { d: '2023-12-13', quelle: null, de: ['COP28 beschließt die Energieziele', 'Erneuerbare verdreifachen, Effizienztempo verdoppeln, weg von fossilen Energien.'], en: ['COP28 agrees the energy goals', 'Triple renewables, double the pace of efficiency, transition away from fossil fuels.'] },
  { d: '2015-12-12', quelle: null, de: ['Pariser Abkommen beschlossen', 'Deutlich unter 2 °C bleiben, möglichst bei 1,5 °C.'], en: ['Paris Agreement adopted', 'Stay well below 2 °C, ideally at 1.5 °C.'] },
];
