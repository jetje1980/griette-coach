// De racedag indelen op wat zij aantoonbaar heeft gelopen.
//
// ─────────────────────────────────────────────────────────────────
// WAT ZIJ VROEG
//
// "Ik laat hartslag los zaterdag en wil weten hoe ik moet indelen en welke
// hartslag om niet te verzuren, of op het laatst als ik verzuur hoe lang
// ik dat volhou in de laatste sprint."
//
// ─────────────────────────────────────────────────────────────────
// WAT DEZE SUITE BEWAAKT
//
// Twee fouten die het narekenen op haar echte data meteen liet zien, en
// die allebei een racedag hadden kunnen verpesten:
//
//   1. De sprintreserve nam álle blokken boven de drempel en koos het
//      lángste. Bij haar was dat een kilometer in 8:54 bij hartslag 163 —
//      een tempoblok halverwege, trager dan haar racetempo. Het plan zette
//      daardoor een slotsprint neer die langzamer was dan de kilometers
//      ervoor.
//   2. En "het langste" werd op tijd gekozen in plaats van op afstand. Een
//      traag stuk duurt vanzelf langer, dus won de langzaamste sprint.
//
// Verder: de drempel komt uit wat zij volhoudt en niet uit de CPET, maar
// dat mag geen vrijbrief worden om elk piekje tot drempel te verklaren.
import './_storage-stub.js';
import { werkdrempel, sprintReserve, raceIndeling, DREMPEL_MIN_SEC, SPRINT_MIN_SEC }
  from '../../src/raceDag.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 260) : ''}`); }
};
const S = (t) => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 48 - t.length))}`);

const TODAY = '2026-12-08';
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10); };

const lap = (sec, meter, hr) => ({ movingTime: sec, distance: meter, avgHr: hr });
const sessie = (date, laps) => ({
  id: date, date, activityType: 'run',
  duration: laps.reduce((a, l) => a + l.movingTime, 0) / 60,
  distance: laps.reduce((a, l) => a + l.distance, 0) / 1000,
  averageHR: Math.round(laps.reduce((a, l) => a + l.avgHr * l.movingTime, 0)
    / laps.reduce((a, l) => a + l.movingTime, 0)),
  laps,
});

function wereld(ws) {
  globalThis.__testStorage.reset();
  localStorage.setItem('gc_hr_settings', JSON.stringify({ easyLow: 106, easyHigh: 150,
    resumeBelow: 105, walkTrigger: 150 }));
  localStorage.setItem('gc_workouts', JSON.stringify(ws));
}

// Haar werkelijke reeks, ingekort tot wat ertoe doet.
const HAAR = [
  sessie('2026-11-26', [lap(478, 1000, 141), lap(477, 1000, 132), lap(472, 1000, 144),
    lap(128, 288, 164)]),
  sessie('2026-11-29', [lap(475, 1000, 165), lap(534, 1000, 163), lap(395, 1000, 165),
    lap(205, 480, 190)]),
  sessie('2026-11-30', [lap(449, 1000, 165), lap(491, 1000, 146), lap(433, 1000, 161),
    lap(167, 450, 175)]),
  sessie('2026-12-04', [lap(560, 1000, 147), lap(506, 1000, 158), lap(552, 1000, 156),
    lap(503, 1000, 161), lap(399, 816, 161), lap(211, 452, 164)]),
];

S('1 · De drempel komt uit wat zij volhoudt');
{
  wereld(HAAR);
  const d = werkdrempel({ currentDate: TODAY });
  console.log(`      ${d.hr} (CPET zegt ${d.vt2})`);
  ok('er is een drempel uit de metingen', d.known === true, d.why);
  ok('hij ligt boven de CPET-waarde', d.boven === true, `${d.hr} vs ${d.vt2}`);
  ok('gebaseerd op meerdere lange blokken', d.blokken >= 3, String(d.blokken));
  ok('en het langste blok duurde minstens zeven minuten',
    d.langste >= DREMPEL_MIN_SEC, String(d.langste));
  // De uitleg moet zeggen waaróm de labwaarde wijkt, anders lijkt het
  // willekeur.
  ok('de uitleg noemt de CPET-waarde én waarom hij wijkt',
    d.uitleg.includes(String(d.vt2)) && /is je drempel niet meer/.test(d.uitleg),
    d.uitleg);

  // Het is de mediaan en niet het maximum: één dag is geen drempel.
  const hoogsteHr = Math.max(...HAAR.flatMap(w => w.laps)
    .filter(l => l.movingTime >= DREMPEL_MIN_SEC).map(l => l.avgHr));
  ok('maar niet haar hoogste blok ooit', d.hr < hoogsteHr, `${d.hr} vs ${hoogsteHr}`);
}

S('2 · Een sprint is het slotstuk, niet het langste harde blok');
{
  // DE KERNTEST. Mijn eerste versie koos uit álle blokken boven de drempel
  // het langste, en dat was bij haar een kilometer in 8:54 bij hartslag
  // 163 — trager dan haar racetempo. De slotsprint werd daardoor
  // langzamer dan de kilometers ervoor.
  wereld(HAAR);
  const r = sprintReserve({ currentDate: TODAY });
  console.log(`      ${r.langste.meter} m in ${r.langste.sec}s op hr ${r.langste.hr}`);
  ok('er is een reserve', r.known === true, r.why);
  ok('het is een slotstuk van een sessie',
    HAAR.some(w => w.date === r.langste.date
      && w.laps[w.laps.length - 1].distance === r.langste.meter),
    JSON.stringify(r.langste));
  ok('en geen hele kilometer op tempo', r.langste.meter < 900,
    String(r.langste.meter));
  // De reserve moet sneller zijn dan waar ze de race op loopt, anders is
  // het geen versnelling.
  ok('het is sneller dan haar tempoblokken', r.langste.paceMin < 8,
    String(r.langste.paceMin));
  ok('en de uitleg zegt dat je hem één keer uitgeeft',
    /één keer uit/.test(r.uitleg), r.uitleg);
}

S('3 · Het langste wordt op afstand gekozen, niet op tijd');
{
  // Een traag stuk duurt vanzelf langer. Werd er op tijd gekozen, dan won
  // de langzaamste sprint — en die zet het laagste dak op haar eindstuk.
  const kort = sessie(addDays(TODAY, -8), [lap(480, 1000, 158), lap(480, 1000, 158),
    lap(480, 1000, 158), lap(120, 400, 175)]);          // 400 m in 2:00, 5:00/km
  const traag = sessie(addDays(TODAY, -5), [lap(480, 1000, 158), lap(480, 1000, 158),
    lap(480, 1000, 158), lap(200, 300, 175)]);          // 300 m in 3:20, 11:07/km
  wereld([kort, traag]);
  const r = sprintReserve({ currentDate: TODAY });
  console.log(`      gekozen: ${r.langste.meter} m in ${r.langste.sec}s`);
  // Het trage stuk is langer in tijd maar korter in afstand, én trager dan
  // het drempeltempo — dus telt het niet eens mee.
  ok('het verste stuk wint, niet het langstdurende',
    r.langste.meter === 400, JSON.stringify(r.langste));
}

S('4 · De indeling loopt op en eindigt met de sprint');
{
  wereld(HAAR);
  const p = raceIndeling({ currentDate: TODAY, afstandKm: 5 });
  console.log(`      ${p.verwacht.reeel} (${p.verwacht.reeelTempo}/km)`);
  ok('er is een indeling', p.known === true, p.why);
  ok('met haar laatste tijdrit als vertrekpunt',
    p.tijdrit.date === '2026-12-04', p.tijdrit.date);

  // Oplopend: de eerste kilometer rustiger dan de laatste. Wie bij een
  // 5 km gelijk begint, begint te hard.
  const romp = p.km.filter(k => !k.sprint);
  ok('de eerste kilometer is de rustigste',
    romp[0].paceMin > romp[romp.length - 1].paceMin,
    `${romp[0].pace} → ${romp[romp.length - 1].pace}`);
  ok('en het loopt gelijkmatig op',
    romp.every((k, i) => i === 0 || k.paceMin < romp[i - 1].paceMin),
    JSON.stringify(romp.map(k => k.pace)));
  ok('met een oplopend hartslagdak',
    romp.every((k, i) => i === 0 || k.hrTot >= romp[i - 1].hrTot),
    JSON.stringify(romp.map(k => k.hrTot)));

  // En dit is wat fout ging: het slotstuk moet sneller zijn dan alles
  // ervoor, anders is het geen sprint maar uitlopen.
  const sprint = p.km.find(k => k.sprint);
  ok('er staat een slotsprint', !!sprint, '');
  ok('en die is sneller dan de kilometer ervoor',
    sprint.paceMin < romp[romp.length - 1].paceMin,
    `${sprint.pace} tegen ${romp[romp.length - 1].pace}`);
  ok('zonder hartslagdak, want daar telt hij niet meer',
    sprint.hrTot === null, String(sprint.hrTot));

  // De afstanden kloppen samen.
  const totaal = p.km.reduce((a, k) => a + k.km, 0);
  ok('de delen tellen op tot de afstand', Math.abs(totaal - 5) < 0.02,
    String(totaal));
}

S('5 · Geen tijd beloven die sneller is dan haar snelste meting');
{
  wereld(HAAR);
  const p = raceIndeling({ currentDate: TODAY, afstandKm: 5 });
  const tijdritTempo = p.tijdrit.min / p.tijdrit.km;
  const naarSec = (t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
  console.log(`      ${p.verwacht.basis} / ${p.verwacht.reeel} / ${p.verwacht.beste}`);
  ok('de basis is haar eigen tijdrit, geschaald',
    Math.abs(naarSec(p.verwacht.basis) - tijdritTempo * 60 * 5) < 2,
    `${p.verwacht.basis} vs ${Math.round(tijdritTempo * 60 * 5)}s`);
  ok('reëel is sneller dan de basis', naarSec(p.verwacht.reeel) < naarSec(p.verwacht.basis), '');
  ok('en beste sneller dan reëel', naarSec(p.verwacht.beste) < naarSec(p.verwacht.reeel), '');
  // Niet meer dan een paar procent: taper en adrenaline zijn geen
  // vormverandering.
  ok('maar hooguit een paar procent sneller',
    naarSec(p.verwacht.beste) > naarSec(p.verwacht.basis) * 0.9,
    `${p.verwacht.beste} tegen ${p.verwacht.basis}`);
}

S('6 · Zonder metingen geen plan');
{
  wereld([]);
  const d = werkdrempel({ currentDate: TODAY });
  ok('geen drempel zonder lange blokken', d.known === false, '');
  ok('en dan blijft de CPET het anker', /inspanningstest/.test(d.why), d.why);
  ok('geen reserve zonder sprint',
    sprintReserve({ currentDate: TODAY }).known === false, '');
  const p = raceIndeling({ currentDate: TODAY, afstandKm: 5 });
  ok('en geen indeling zonder tijdrit', p.known === false, '');
  ok('met uitleg in plaats van een gok', /slag in de lucht/.test(p.why), p.why);

  // Alleen rustige lopen: dan ook geen drempel uit het niets.
  wereld([sessie(addDays(TODAY, -6), [lap(600, 1000, 120), lap(600, 1000, 118)])]);
  ok('rustige lopen leveren geen drempel op',
    werkdrempel({ currentDate: TODAY }).known === false, '');
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
