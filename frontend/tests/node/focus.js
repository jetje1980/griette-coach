// Eén focus per blok: ziet de app het conflict dat haar coach verbiedt?
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Het jaarplan dat ik voor haar schreef had deze fout zelf: een snelle
// 5 km en de Berenloop halve, beide in 2027, zonder dat ergens stond dat
// dat niet kan. Haar coach zei het wel. Dus moet de app het weigeren, en
// moet hier vastliggen wanneer precies — want een regel die te vaak
// afgaat (op elke checkpoint, op elke 10 km) wordt weggeklikt, en een
// regel die te weinig afgaat bestaat niet.
//
// De drie grenzen die deze suite vastlegt:
//
//   1. Alleen doelraces botsen. Een race die zij uitloopt zonder tijd
//      vraagt geen eigen blok, en dat is precies de uitweg die
//      Cathelijne zelf noemt.
//   2. De 10 km botst met geen van beide. Die valt er fysiologisch
//      tussenin en vraagt van allebei iets.
//   3. Twee doelen verder dan twaalf weken van elkaar zijn twee blokken
//      en geen conflict. Dat is "eerst de een, dan de ander".

import './_storage-stub.js';
import { focusConflict, huidigeFocus, soortVan, loadFocus, saveFocus,
  SOORT, BLOK_WEKEN } from '../../src/focus.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
const TODAY = '2026-12-20';
const race = (naam, km, datum, type = 'TARGET') => ({
  id: naam, name: naam, distanceKm: km, date: datum, type,
  enabled: true, priority: 1,
});

// ─────────────────────────────────────────────────────────────────
S('1 · Welke soort training vraagt welke afstand');

ok('5 km is een snelheidsrace', soortVan(5) === SOORT.SNELHEID.id);
ok('een trail van 6 km ook', soortVan(6) === SOORT.SNELHEID.id);
ok('een halve is duur', soortVan(21.1) === SOORT.DUUR.id);
ok('en 15 km ook al', soortVan(15) === SOORT.DUUR.id);
// De 10 km valt er fysiologisch tussenin: hij vraagt van beide iets en
// botst daarom met geen van de twee. Zonder deze regel zou haar Dam tot
// Dam elk jaar een conflict met zichzelf opleveren.
ok('de 10 km hoort bij geen van beide', soortVan(10) === null,
  String(soortVan(10)));
ok('en een afstand die er niet is, is niets', soortVan(undefined) === null);

// ─────────────────────────────────────────────────────────────────
S('2 · Het conflict van haar eigen 2027');

{
  // Precies wat er in mijn jaarplan stond: een snelle 5 km in september
  // en de Berenloop halve in november.
  const races = [
    race('Snelle 5 km', 5, '2027-09-11'),
    race('Berenloop halve', 21.1, '2027-11-13'),
  ];
  const c = focusConflict({ races, currentDate: TODAY });
  ok('de app ziet het', c.conflict === true, JSON.stringify(c));
  ok('en noemt beide races', /Snelle 5 km/.test(c.kop) && /Berenloop/.test(c.kop),
    c.kop);
  ok('met het aantal weken ertussen', c.weken === 9, String(c.weken));
  ok('de uitleg noemt waardoor elke afstand begrensd wordt',
    /VO2max/.test(c.waarom) && /lactaatdrempel/.test(c.waarom), c.waarom);
  ok('en waarom de twee elkaar in de weg zitten',
    /duurloop laat/.test(c.waarom), c.waarom);
  ok('de uitweg is kiezen, niet schrappen',
    /checkpoint/.test(c.uitweg) && /zonder tijd/.test(c.uitweg), c.uitweg);
}

{
  // Dezelfde twee races, maar de halve is uitlopen zonder tijd. Dat is
  // wat het jaarplan al zei, en dan is er geen conflict.
  const races = [
    race('Snelle 5 km', 5, '2027-09-11'),
    race('Berenloop halve', 21.1, '2027-11-13', 'CHECKPOINT'),
  ];
  ok('een halve als checkpoint botst niet',
    focusConflict({ races, currentDate: TODAY }).conflict === false,
    JSON.stringify(focusConflict({ races, currentDate: TODAY })));
}

{
  // Een stretchdoel botst ook niet: dat schuift als het niet lukt, en de
  // opbouw richt zich er niet op.
  const races = [
    race('Snelle 5 km', 5, '2027-09-11'),
    race('Berenloop halve', 21.1, '2027-11-13', 'STRETCH'),
  ];
  ok('een stretchdoel botst niet',
    focusConflict({ races, currentDate: TODAY }).conflict === false);
}

{
  const races = [
    race('Snelle 5 km', 5, '2027-09-11'),
    race('Berenloop halve', 21.1, '2027-11-13'),
  ];
  races[1].enabled = false;
  ok('een uitgezette race botst niet',
    focusConflict({ races, currentDate: TODAY }).conflict === false);
}

// ─────────────────────────────────────────────────────────────────
S('3 · Verder dan een blok is geen conflict');

{
  const snel = '2027-04-10';
  const net = addDays(snel, BLOK_WEKEN * 7);
  const ruim = addDays(snel, BLOK_WEKEN * 7 + 1);
  ok(`${BLOK_WEKEN} weken ertussen botst nog`,
    focusConflict({ races: [race('5 km', 5, snel), race('halve', 21.1, net)],
      currentDate: TODAY }).conflict === true, net);
  ok('een dag verder niet meer',
    focusConflict({ races: [race('5 km', 5, snel), race('halve', 21.1, ruim)],
      currentDate: TODAY }).conflict === false, ruim);
}

{
  // Twee races van dezelfde soort botsen niet met deze regel. Dat twee
  // doelraces zes weken uit elkaar moeten liggen is een ándere regel van
  // haar coach, en die hoort niet hier.
  const races = [
    race('5 km Ameland', 5, '2027-03-01'),
    race('5 km baan', 5, '2027-04-01'),
  ];
  ok('twee keer 5 km botst niet met de focusregel',
    focusConflict({ races, currentDate: TODAY }).conflict === false);
}

{
  // Races in het verleden doen niet mee: daar is niets meer te kiezen.
  const races = [
    race('5 km', 5, addDays(TODAY, -30)),
    race('halve', 21.1, addDays(TODAY, -5)),
  ];
  ok('voorbije races botsen niet',
    focusConflict({ races, currentDate: TODAY }).conflict === false);
}

// ─────────────────────────────────────────────────────────────────
S('4 · Welke focus geldt nu');

{
  globalThis.__testStorage.reset({});
  const races = [
    race('Snelle 5 km', 5, '2027-09-11'),
    race('Berenloop halve', 21.1, '2027-11-13'),
  ];
  const f = huidigeFocus({ races, currentDate: TODAY });
  ok('zonder keuze volgt de focus uit de eerstvolgende doelrace',
    f.soort === SOORT.SNELHEID.id && f.bron === 'race', JSON.stringify(f));
  ok('en zegt dat ook', /eerstvolgende doelrace/.test(f.waarom), f.waarom);

  saveFocus(SOORT.DUUR.id);
  const g = huidigeFocus({ races, currentDate: TODAY });
  ok('haar keuze gaat voor de kalender',
    g.soort === SOORT.DUUR.id && g.bron === 'keuze', JSON.stringify(g));
  ok('de keuze wordt bewaard', loadFocus() === SOORT.DUUR.id, String(loadFocus()));

  saveFocus(null);
  ok('en is weer weg te halen', loadFocus() === null, String(loadFocus()));
  saveFocus('ONZIN');
  ok('onzin wordt niet bewaard', loadFocus() === null, String(loadFocus()));
}

{
  globalThis.__testStorage.reset({});
  const f = huidigeFocus({ races: [], currentDate: TODAY });
  ok('zonder doelrace is er geen focus', f.soort === null, JSON.stringify(f));
  // Dit is de belangrijkste zin van de hele module: haar fase A — alles
  // rustig onder 140 tot juni — is dezelfde training voor beide doelen.
  // Een app die hier om een keuze vraagt, vraagt iets wat nog niet hoeft.
  ok('en dat is expliciet goed', /basis is voor beide soorten dezelfde/
    .test(f.waarom), f.waarom);
}

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
