// Geen kracht op een spiergroep die nog pijn doet.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// De regel van Cathelijne is eenvoudig, maar hij heeft één moeilijk
// stuk: de app weet dát er spierpijn is en niet wáár. Die plek wordt
// afgeleid, en een gevolgtrekking die zich voordoet als een meting is
// erger dan geen gevolgtrekking.
//
// Dus staat hier bij elke uitkomst ook het geval waarin de afleiding
// niet kan: geen krachtsessie, geen loop, niets om op te leunen. Dan
// moet deze module zeggen dat zij het zelf beter weet — en niet een kant
// kiezen omdat er een kant in het veld paste.

import './_storage-stub.js';
import { spierpijnBeeld, krachtKeuze, DOMS_DAGEN } from '../../src/spierpijn.js';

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
const run = (datum) => ({ id: `w_${datum}`, date: datum, activityType: 'run',
  distance: 3, duration: 25 });

// ─────────────────────────────────────────────────────────────────
S('1 · Geen spierpijn: niets aan de hand');

{
  const b = spierpijnBeeld({ currentDate: TODAY, logs: { [TODAY]: { energy: 2 } },
    sessions: [], workouts: [] });
  ok('zonder spierpijn mogen beide kanten', b.pijn === false
    && b.mag.length === 2, JSON.stringify(b));
  ok('en er wordt niets vermeden', b.vermijd === null, String(b.vermijd));
  ok('de voorkeur blijft staan',
    krachtKeuze({ spierpijn: b, voorkeur: 'A' }).kant === 'A',
    JSON.stringify(krachtKeuze({ spierpijn: b, voorkeur: 'A' })));
}

// ─────────────────────────────────────────────────────────────────
S('2 · Spierpijn na een krachtsessie: de andere kant');

{
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const sessions = [{ id: 's1', date: addDays(TODAY, -1), program: 'A' }];
  const b = spierpijnBeeld({ currentDate: TODAY, logs, sessions, workouts: [] });
  ok('de pijn zit in de kant die zij gisteren deed', b.kant === 'A',
    JSON.stringify(b));
  ok('en dus mag alleen B', JSON.stringify(b.mag) === '["B"]', JSON.stringify(b.mag));
  ok('A wordt vermeden', b.vermijd === 'A', String(b.vermijd));
  ok('en de uitleg noemt dat het gisteren was',
    /gisteren/.test(b.waarom), b.waarom);
  ok('de keuze draait om naar B',
    krachtKeuze({ spierpijn: b, voorkeur: 'A' }).kant === 'B',
    JSON.stringify(krachtKeuze({ spierpijn: b, voorkeur: 'A' })));
  ok('maar een voorkeur voor B blijft gewoon B',
    krachtKeuze({ spierpijn: b, voorkeur: 'B' }).kant === 'B',
    JSON.stringify(krachtKeuze({ spierpijn: b, voorkeur: 'B' })));
}

{
  // Een 15-minutenversie van A is dezelfde kant als A. Zonder dat zou
  // afwisselen stilletjes stuk gaan zodra zij een kortere sessie koos.
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const sessions = [{ id: 's1', date: addDays(TODAY, -1), program: '15A' }];
  const b = spierpijnBeeld({ currentDate: TODAY, logs, sessions, workouts: [] });
  ok('15A telt als kant A', b.kant === 'A', JSON.stringify(b));
}

{
  // De snack heeft geen kant, dus zegt hij niets over waar de pijn zit.
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const sessions = [{ id: 's1', date: addDays(TODAY, -1), program: 'snack' }];
  const b = spierpijnBeeld({ currentDate: TODAY, logs, sessions, workouts: [] });
  ok('een sessie zonder kant wijst geen spiergroep aan', b.kant === null,
    JSON.stringify(b));
}

{
  // Ouder dan drie dagen: dat is geen spierpijn van die sessie meer.
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const sessions = [{ id: 's1', date: addDays(TODAY, -(DOMS_DAGEN + 1)), program: 'A' }];
  const b = spierpijnBeeld({ currentDate: TODAY, logs, sessions, workouts: [] });
  ok(`een sessie van ${DOMS_DAGEN + 1} dagen terug telt niet meer`,
    b.kant === null, JSON.stringify(b));
}

// ─────────────────────────────────────────────────────────────────
S('3 · Spierpijn na een loop: dat zijn de benen');

{
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const b = spierpijnBeeld({ currentDate: TODAY, logs, sessions: [],
    workouts: [run(addDays(TODAY, -1))] });
  ok('spierpijn na een loop zit in de benen', b.kant === 'A', JSON.stringify(b));
  ok('dus romp vandaag', JSON.stringify(b.mag) === '["B"]', JSON.stringify(b.mag));
  ok('en de uitleg noemt de loop', /loop van/.test(b.waarom), b.waarom);
}

{
  // Een krachtsessie weegt zwaarder dan een loop: die is specifieker.
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const b = spierpijnBeeld({ currentDate: TODAY, logs,
    sessions: [{ id: 's1', date: addDays(TODAY, -1), program: 'B' }],
    workouts: [run(addDays(TODAY, -2))] });
  ok('de krachtsessie wijst de kant aan, niet de loop', b.kant === 'B',
    JSON.stringify(b));
  ok('en dan mag A juist wel', JSON.stringify(b.mag) === '["A"]',
    JSON.stringify(b.mag));
}

// ─────────────────────────────────────────────────────────────────
S('4 · Diffuus is geen spierpijn van een spiergroep');

{
  const logs = { [TODAY]: { muscle_type: 'diffuse' } };
  const b = spierpijnBeeld({ currentDate: TODAY, logs,
    sessions: [{ id: 's1', date: addDays(TODAY, -1), program: 'A' }], workouts: [] });
  ok('diffuus wijst geen kant aan', b.kant === null, JSON.stringify(b));
  ok('en geen van beide mag', b.mag.length === 0, JSON.stringify(b.mag));
  ok('de keuze wordt licht, niet de andere kant',
    krachtKeuze({ spierpijn: b, voorkeur: 'A' }).licht === true,
    JSON.stringify(krachtKeuze({ spierpijn: b, voorkeur: 'A' })));
  ok('met de uitleg erbij',
    /niet bij één spiergroep/.test(krachtKeuze({ spierpijn: b }).waarom || ''),
    krachtKeuze({ spierpijn: b }).waarom);
}

// ─────────────────────────────────────────────────────────────────
S('5 · Spierpijn zonder bron: zeg dat je het niet weet');

{
  const logs = { [TODAY]: { muscle_type: 'doms' } };
  const b = spierpijnBeeld({ currentDate: TODAY, logs, sessions: [], workouts: [] });
  ok('zonder sessie of loop blijft de kant onbekend', b.kant === null,
    JSON.stringify(b));
  ok('en dan mogen beide kanten nog', b.mag.length === 2, JSON.stringify(b.mag));
  ok('maar het zegt eerlijk dat het de spiergroep niet weet',
    /weet ik niet welke spiergroep/.test(b.waarom), b.waarom);
  ok('en laat de keuze aan haar', /kies zelf/i.test(b.waarom), b.waarom);
}

// ─────────────────────────────────────────────────────────────────
S('6 · Geen zware benen de dag voor een duurloop');

{
  const k = krachtKeuze({ spierpijn: null, morgenDuurloop: true, voorkeur: 'A' });
  ok('zware benen wijken voor de duurloop van morgen', k.kant === 'B',
    JSON.stringify(k));
  ok('met de reden erbij', /langste loop/.test(k.waarom || ''), k.waarom);
  const geen = krachtKeuze({ spierpijn: null, morgenDuurloop: false, voorkeur: 'A' });
  ok('zonder duurloop morgen blijft A staan', geen.kant === 'A',
    JSON.stringify(geen));
  const b = krachtKeuze({ spierpijn: null, morgenDuurloop: true, voorkeur: 'B' });
  ok('en romp mag wel de dag voor een duurloop', b.kant === 'B',
    JSON.stringify(b));
}

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
