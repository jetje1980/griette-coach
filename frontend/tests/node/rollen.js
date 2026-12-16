// De rollenlaag: één vraag, één rol, één antwoord.
//
// Dit bestand bewaakt niet de rekensommen — die staan in de tests van de
// modules eronder. Het bewaakt de áfspraak, want die is vandaag tien keer
// geschonden en elke keer klopte de losse berekening:
//
//   Op één scherm stonden 33:44, 35:00, 40:18, 40:35, 41:52, 43:10,
//   43:36, 44:03, 44:33 en 45:00 voor dezelfde race. Niemand had ongelijk;
//   er was alleen geen plek waar het ene antwoord stond.
//
// Een rol die de vraag van een andere rol beantwoordt, is een bug — ook
// als het antwoord klopt. Dat is wat hier getoetst wordt.

import './_storage-stub.js';
import { coachVandaag, meter, poortwachter, bouwer, rekenmeester, aanjager,
  MENU, REGEL } from '../../src/coachRollen.js';
import { VELDEN } from '../../src/fase0.js';
import { DOEL_KEY, STANDAARD_DOEL } from '../../src/lichaamsdoel.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 220)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const TODAY = '2026-12-09';
const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

const run = (datum, km = 4, min = 30) => ({
  id: `w_${datum}`, date: datum, activityType: 'run', distance: km, duration: min,
  averageHR: 145, laps: [{ movingTime: min * 60, distance: km * 1000, avgHr: 145 }],
});

function wereld({ runs = [], logs = {}, doel = null } = {}) {
  globalThis.__testStorage.reset();
  localStorage.setItem('gc_workouts', JSON.stringify(runs));
  localStorage.setItem('gc_hr_settings', JSON.stringify({
    easyLow: 106, easyHigh: 150, walkTrigger: 150, resumeBelow: 105 }));
  if (doel) localStorage.setItem(DOEL_KEY, JSON.stringify(doel));
  for (const [d, l] of Object.entries(logs)) {
    localStorage.setItem(`gc_log_${d}`, JSON.stringify({ date: d, ...l }));
  }
  return logs;
}

console.log('\n████ De rollenlaag ████');

S('1 · De Poortwachter weet niets van haar doelen');
{
  // Een poort die meeweegt hoe graag je iets wilt, is geen poort. Dus mag
  // het doel niets uitmaken voor wat hij zegt.
  const logs = wereld({ runs: [run(addDays(TODAY, -1))] });
  const a = poortwachter({ currentDate: TODAY, logs });
  wereld({ runs: [run(addDays(TODAY, -1))], doel: { ...STANDAARD_DOEL, doelKg: 50 } });
  const b = poortwachter({ currentDate: TODAY, logs });
  ok('hetzelfde antwoord bij een ander gewichtsdoel',
    a.open === b.open && a.redenen.join('|') === b.redenen.join('|'),
    `${a.open} / ${b.open}`);
}

S('2 · De Bouwer komt pas na de Poortwachter');
{
  // Dit ging op 10 december mis: er stond een ijkingssessie op een dag die
  // de poort al op rust had gezet.
  const logs = wereld({ runs: [run(addDays(TODAY, -1))] });
  const m = meter({ currentDate: TODAY, logs });
  const dicht = bouwer({ m, poort: { open: false, kop: 'dicht', teOpenen: null },
    rekening: { krachtTekort: false } });
  ok('bij een dichte poort stelt hij nooit een loop voor',
    dicht.soort !== 'loop', `${dicht.id} (${dicht.soort})`);
  const open = bouwer({ m, poort: { open: true, kop: 'open', teOpenen: null },
    rekening: { krachtTekort: false } });
  ok('bij een open poort mag het wel', open.soort === 'loop' || open.soort === 'kracht',
    `${open.id}`);
}

S('3 · Op een dag met mensen staat er expliciet nul');
{
  // Zodra er iemand is stopt zelfzorg — bij iedereen, ook bij mensen die
  // niets vragen. Een nul die je haalt is een groene dag; een één die je
  // mist is schuld, en schuld laat haar verzanden.
  const logs = wereld({ runs: [] });
  const m = meter({ currentDate: TODAY, logs });
  const v = bouwer({ m, poort: { open: true, kop: 'open', teOpenen: null },
    rekening: { krachtTekort: true }, alleen: 'nee' });
  ok('ook met een openstaande rekening blijft het nul',
    v.soort === 'rust' && v.minuten === 0, `${v.id} ${v.minuten} min`);
  ok('en het heet geen uitstel maar het plan',
    /het plan/.test(v.reden), v.reden);
}

S('4 · De rangschikker volgt zijn eigen regel, op volgorde');
{
  const basis = { poort: { open: true, kop: 'open', teOpenen: null } };
  const logs = wereld({ runs: [] });
  const m = meter({ currentDate: TODAY, logs });

  // Regel 2 (wat glijdt weg) wint van regel 3 (waar is de winst).
  const weg = bouwer({ ...basis, m: { ...m, runsLaatste7: 0, krachtPerWeek: 0 },
    rekening: { krachtTekort: true } });
  ok('een wegglijdende voorwaarde gaat vóór de grootste winst',
    weg.soort === 'kracht' && weg.regel === 2, `${weg.id} regel ${weg.regel}`);

  // Zonder dat tekort wint regel 3.
  const winst = bouwer({ ...basis, m: { ...m, runsLaatste7: 0, krachtPerWeek: 2 },
    rekening: { krachtTekort: false } });
  ok('zonder tekort wint de grootste winst', winst.regel === 3,
    `${winst.id} regel ${winst.regel}`);

  ok('en de regel staat op het scherm, geen zwarte doos',
    REGEL.length === 4 && REGEL.every(r => r.vraag && r.uitleg),
    JSON.stringify(REGEL.map(r => r.nr)));
}

S('5 · De Aanjager kijkt vooruit en belooft alleen wat de data draagt');
{
  const logs = wereld({ runs: [run(addDays(TODAY, -3))] });
  const m = meter({ currentDate: TODAY, logs });
  const loop = aanjager({ m, voorstel: { soort: 'loop' } });
  ok('de zin wijst naar morgen, niet naar gisteren',
    /^Doe je dit/.test(loop.zin), loop.zin);
  ok('en het is rekenen, geen voorspelling', loop.soort === 'rekenen' && loop.zeker,
    `${loop.soort} ${loop.zeker}`);
  // Dit ging eerder fout: ik schreef "twee loopjes en je rusthartslag zakt
  // een slag", en haar data laat dat verband niet zien (61,6 na een loopdag
  // tegen 60,9 na een rustdag).
  ok('hij belooft niets over hartslag of herstel',
    !/hartslag|herstel|rusthartslag/i.test(loop.zin || ''), loop.zin);
  ok('op een rustdag belooft hij helemaal niets',
    aanjager({ m, voorstel: { soort: 'rust' } }).zin === null, '');
}

S('6 · Nergens een achterstand');
{
  // Zij heeft chronisch schuldgevoel en verzandt daarin. Geen enkele rol
  // mag een tekort, een percentage of een inhaalopdracht uitspreken.
  const logs = wereld({ runs: [], logs: { [TODAY]: { weight: 62.2 } } });
  const d = coachVandaag({ currentDate: TODAY, logs });
  const alles = [
    d.poort.kop, d.voorstel.reden, d.vooruitblik.zin,
    d.rekenmeester.rekening, d.fase0.voortgang.kop,
  ].filter(Boolean).join(' ');
  ok('geen "x van de y"', !/\d+\s*(van de|\/)\s*\d+/.test(alles), alles.slice(0, 160));
  ok('geen inhaaltaal',
    !/inhalen|achterstand|achter(op)?\b|gemist/i.test(alles), alles.slice(0, 160));
  ok('geen percentage', !/%/.test(alles), alles.slice(0, 160));
}

S('7 · Eén voorstel per dag, met hoogstens twee keuzes');
{
  const logs = wereld({ runs: [], logs: { [TODAY]: { [VELDEN.ALLEEN]: 'ja' } } });
  const d = coachVandaag({ currentDate: TODAY, logs });
  ok('er is precies één voorstel', !!d.voorstel && !Array.isArray(d.voorstel),
    JSON.stringify(d.voorstel?.id));
  ok('met nul of twee keuzes, nooit meer',
    d.voorstel.keuzes.length === 0 || d.voorstel.keuzes.length === 2,
    JSON.stringify(d.voorstel.keuzes));
  ok('elk menu-item houdt zich daaraan',
    MENU.every(i => i.keuzes.length === 0 || i.keuzes.length === 2),
    JSON.stringify(MENU.map(i => [i.id, i.keuzes.length])));
}

S('8 · Nederlandse getallen en meervouden');
{
  const logs = wereld({ runs: [run(addDays(TODAY, -4))],
    logs: { [addDays(TODAY, -4)]: { strength_done: true } } });
  const m = meter({ currentDate: TODAY, logs });
  const r = rekenmeester({ m });
  const tekst = `${r.rekening || ''} ${aanjager({ m, voorstel: { soort: 'kracht' } }).zin || ''}`;
  ok('geen punt als decimaalteken', !/\d\.\d/.test(tekst), tekst.slice(0, 160));
  ok('geen "1 krachtsessies"', !/\b1 krachtsessies\b/.test(tekst), tekst.slice(0, 160));
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
