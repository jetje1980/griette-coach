// Twee beweringen uit de UX-doorloop van 16 december, elk met een eigen
// controle.
//
//   1. Vandaag zei "je staat op 0 krachtsessies per week" terwijl er twee
//      in de krachtmodule stonden. coachRollen telde alleen het
//      dagboekvinkje en Strava; krachtBronnen kende de module en het
//      circuit maar niet Strava. Nu leest coachRollen uit alleKracht(), en
//      alleKracht kent alle vier.
//   2. Lijn toonde "90 dagen op rij" bij de groene dagen. Een reeks die
//      kan breken is precies wat deze app niet toont; de teller loopt nu
//      cumulatief.
//
// De datums staan vast, zodat de toets niet afhangt van de dag waarop hij
// draait.
import './_storage-stub.js';
import { meter } from '../../src/coachRollen.js';
import { alleKracht } from '../../src/krachtBronnen.js';
import { streefbeeld } from '../../src/streefbeeld.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);
const VANDAAG = '2027-03-10';

S('1 · Kracht uit de krachtmodule telt mee op Vandaag');
localStorage.clear();
localStorage.setItem('gc_strength_sessions', JSON.stringify([
  { id: 'a', date: '2027-03-07', duration: 20, exercises: [{ id: 'x', sets: 3, reps: 10 }] },
  { id: 'b', date: '2027-03-03', duration: 20, exercises: [{ id: 'x', sets: 3, reps: 10 }] },
]));
localStorage.setItem('gc_workouts', JSON.stringify([]));
const m1 = meter({ currentDate: VANDAAG, logs: {} });
ok('twee sessies in de module geven 1 per week, niet 0', m1.krachtPerWeek === 1,
  `krachtPerWeek = ${m1.krachtPerWeek}, krachtLaatste14 = ${m1.krachtLaatste14}`);

S('2 · Een sessie uit de module én een vinkje op dezelfde dag is één dag');
const m2 = meter({ currentDate: VANDAAG,
  logs: { '2027-03-07': { date: '2027-03-07', strength_done: true } } });
ok('dezelfde dag uit twee bronnen telt één keer', m2.krachtLaatste14 === 2,
  `krachtLaatste14 = ${m2.krachtLaatste14}, verwacht 2`);

S('3 · Strava-kracht staat nu ook in alleKracht');
localStorage.setItem('gc_strength_sessions', JSON.stringify([]));
localStorage.setItem('gc_workouts', JSON.stringify([
  { id: 'w1', date: '2027-03-05', activityType: 'WeightTraining', duration: 30 },
  { id: 'r1', date: '2027-03-06', activityType: 'run', duration: 30 },
]));
const ak = alleKracht({ currentDate: VANDAAG, logs: {}, venster: 13 });
ok('de krachttraining uit Strava telt', ak.dagen.includes('2027-03-05'),
  `dagen: ${JSON.stringify(ak.dagen)}`);
ok('een hardloopsessie telt niet als kracht', !ak.dagen.includes('2027-03-06'),
  `dagen: ${JSON.stringify(ak.dagen)}`);

S('4 · Groene dagen tellen op en gaan niet terug');
localStorage.clear();
const logs = {};
// Tien groene dagen, dan een gat van een week, dan drie groene dagen.
// Een reeks zou hier 3 zeggen; de teller hoort 13 te zeggen.
const dag = (n) => { const x = new Date('2027-03-10T12:00:00'); x.setDate(x.getDate() - n);
  return x.toISOString().slice(0, 10); };
for (const n of [0, 1, 2, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]) {
  logs[dag(n)] = { date: dag(n), weight: 70 };
}
const z = streefbeeld({ currentDate: VANDAAG, logs }).regels.find(r => r.id === 'zelfzorg');
ok('de zelfzorgregel bestaat', !!z, 'geen regel met id zelfzorg');
ok('de teller telt alle groene dagen, ook vóór het gat', /\b13 groene dagen\b/.test(z?.nu || ''),
  `nu = ${JSON.stringify(z?.nu)}`);
ok('nergens "op rij"', !/op rij/i.test(`${z?.nu} ${z?.onderweg}`),
  `${z?.nu} · ${z?.onderweg}`);

console.log(`\n${pass} geslaagd, ${fail} mislukt`);
process.exit(fail ? 1 : 0);
