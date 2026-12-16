// Het parcours van de Adventurerun, gemeten door haarzelf.
//
// ─────────────────────────────────────────────────────────────────
// WAAR DIT VANDAAN KOMT
//
// Niet van de organisatie en niet van een kaart — die site is vanuit deze
// sessie niet te bereiken. Dit komt uit haar eigen Strava-segmenten van de
// Adventurerun halve van 16 december 2023, de race waarvan zij schreef
// "1e pr op de adventure run halve, zo genoten dat ik zelfs nog selfies
// kon maken".
//
// Dat maakt het beter dan een hoogteprofiel: het is niet alleen hoe het
// parcours eruitziet, maar wat het háár kostte. Tempo én hartslag per
// stuk, bij een raceinspanning op datzelfde eiland in dezelfde maand.
//
// ─────────────────────────────────────────────────────────────────
// WAT HET CORRIGEERDE
//
// Ik had haar verteld dat zand geen rustplek is: zacht zand kost ruim een
// minuut per kilometer, dus daar houd je je inspanning gelijk en accepteer
// je de klok. Dat klopt voor mul zand — en niet voor dit parcours.
//
// Strand 1 en 2 liep zij op 6:28 en 6:26 per kilometer bij hartslag 165 en
// 164, tegen een racegemiddelde van 6:26 op 167. Dus: op racetempo, bij
// een hartslag ónder haar gemiddelde. Dat is aangereden zand, geen mul.
// Haar instinct om daar terug te pakken was goed en mijn algemene regel
// was hier fout.
//
// De dure stukken zijn de klim uit het bos en High Chaparral: daar zat ze
// op 171 en 172 bij een trager tempo.
//
// ─────────────────────────────────────────────────────────────────
// WAARSCHUWING BIJ GEBRUIK
//
// Deze stukken komen van de HALVE. Welke ervan in de 5 km zitten weet ik
// niet; de start vrijwel zeker, de berg van Nes waarschijnlijk, een stuk
// strand vermoedelijk. Daarom staat hier per ondergrond wat die bij haar
// doet, en niet een kilometer-voor-kilometer plan voor een parcours dat
// ik niet ken. Een plan dat doet alsof het de route kent, stuurt haar bij
// de eerste afslag al verkeerd.

export const PARCOURS_BRON = {
  race: 'Adventurerun halve marathon',
  datum: '2023-12-16',
  gemiddeld: { paceMin: 6.44, hr: 167 },
  waarschuwing: 'Deze stukken zijn gemeten op de halve. Welke ervan in de 5 km '
    + 'liggen staat niet vast — de start en de berg vrijwel zeker, een strandstuk '
    + 'waarschijnlijk.',
};

// Per stuk: wat het was, en wat het háár kostte.
export const PARCOURS_STUKKEN = [
  {
    id: 'start', naam: 'AdventureRun Start', km: 1.00, klimM: 0,
    paceMin: 6.06, hr: 156, soort: 'verhard',
    wat: 'Je snelste stuk, op je laagste hartslag van de hele race. Hier laat '
      + 'iedereen zich meeslepen; jij niet.',
  },
  {
    id: 'strand1', naam: 'Strand 1', km: 1.47, klimM: 8,
    paceMin: 6.47, hr: 165, soort: 'strand',
    wat: 'Aangereden zand, geen mul. Je liep hier racetempo bij een hartslag '
      + 'onder je gemiddelde — dit is waar je terugpakt, niet waar je overleeft.',
  },
  {
    id: 'strand2', naam: 'Strand 2', km: 3.50, klimM: 15.5,
    paceMin: 6.44, hr: 164, soort: 'strand',
    wat: 'Hetzelfde beeld over drieënhalve kilometer: op tempo, hartslag laag. '
      + 'Het strand is op dit parcours je vriend.',
  },
  {
    id: 'bosheuvel', naam: 'Bos → Heuvel', km: 0.69, klimM: 16.2,
    paceMin: 6.58, hr: 171, soort: 'klim',
    wat: 'Zestien hoogtemeters in zevenhonderd meter. Hier gaat je hartslag '
      + 'omhoog en je tempo omlaag, hoe je ook loopt. Kijk niet op je horloge.',
  },
  {
    id: 'afenop', naam: 'Af en op', km: 1.32, klimM: 14.8,
    paceMin: 6.76, hr: 169, soort: 'klim',
    wat: 'Je traagste stuk van de hele race. Inspanning gelijkhouden, tempo '
      + 'loslaten, en terugpakken op het vlakke erna.',
  },
  {
    id: 'chaparral', naam: 'High Chaparral Allee', km: 0.77, klimM: 0,
    paceMin: 6.79, hr: 172, soort: 'zwaar',
    wat: 'Vlak, en toch je hoogste hartslag buiten het slot. Mul of wind — wat '
      + 'het ook is, dit stuk kost meer dan het eruitziet.',
  },
  {
    id: 'slot', naam: 'Laatste kilometer', km: 1.02, klimM: 5,
    paceMin: 6.27, hr: 176, soort: 'verhard',
    wat: 'Je op een na snelste kilometer, op je hoogste hartslag. Dit is waar '
      + 'jij races wint van jezelf.',
  },
];

// Wat elke ondergrond bij háár doet, afgeleid uit de stukken hierboven.
// Dit is wat overeind blijft als het 5 km-parcours anders loopt dan de
// halve: het terrein verandert niet, alleen de volgorde.
export function terreinRegels(bron = PARCOURS_BRON, stukken = PARCOURS_STUKKEN) {
  const gem = bron.gemiddeld;
  const perSoort = new Map();
  for (const s of stukken) {
    if (!perSoort.has(s.soort)) perSoort.set(s.soort, []);
    perSoort.get(s.soort).push(s);
  }
  const uit = [];
  for (const [soort, lijst] of perSoort) {
    const km = lijst.reduce((a, s) => a + s.km, 0);
    const paceMin = lijst.reduce((a, s) => a + s.paceMin * s.km, 0) / km;
    const hr = Math.round(lijst.reduce((a, s) => a + s.hr * s.km, 0) / km);
    uit.push({
      soort, km: +km.toFixed(2), paceMin: +paceMin.toFixed(2), hr,
      tempoVerschil: +(paceMin - gem.paceMin).toFixed(2),
      hrVerschil: hr - gem.hr,
      stukken: lijst.map(s => s.naam),
    });
  }
  return uit.sort((a, b) => a.paceMin - b.paceMin);
}
