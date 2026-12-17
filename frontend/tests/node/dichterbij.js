// Verlangen naar de zee: één stap dichterbij, zonder belofte.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Dit blok stond op Vandaag zonder één enkele controle. Dat was een
// fout: het is juist de plek waar de drie verboden samenkomen. Het
// spreekt haar aan over vandaag, het noemt haar doel, en het staat
// vlak naast een gemeten getal. Precies daar is "verzonnen
// vooruitgang" het makkelijkst en het schadelijkst.
//
// Zij vroeg om een verband, niet om een spreuk: "zoiets als je vandaag
// dit doet ... ben je stap dichter bij". Dus toetst deze suite drie
// dingen:
//
//   · staat er een voorwaarde én een gevolg (de als-dan-vorm);
//   · komt de actie uit het schema en niet uit een tweede motor;
//   · blijft het bewijs leeg zolang er niets gemeten is.
//
// De getallen hieronder zijn verzonnen testwaarden, niet haar echte
// metingen: die horen in het privé-archief, niet in deze repository.
// ─────────────────────────────────────────────────────────────────

import './_storage-stub.js';
import { dichterbij } from '../../src/dichterbij.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

// Vaste datums, zodat deze suite op maandag hetzelfde toetst als op
// donderdag. De dag van de week doet er hier toe: het schema geeft op
// elke dag iets anders.
const PLAN = {
  bron: 'test', bronperiode: { van: '2026-12-14', tot: '2027-04-03' },
  items: [
    { datum: '2026-12-14', titel: 'Duur rustig', soort: 'Run',
      uren: 0.6167, meters: 4934, tekst: null },
    { datum: '2026-12-15', titel: 'Core & flexibiliteit', soort: 'Strength',
      uren: null, meters: null, tekst: null },
    { datum: '2026-12-16', titel: 'Kracht onderlichaam', soort: 'Strength',
      uren: null, meters: null, tekst: null },
    { datum: '2026-12-17', titel: 'Rustdag', soort: 'Day Off',
      uren: null, meters: null, tekst: null },
  ],
};

const RACES = [{ id: 'r1', name: 'Berenloop Terschelling halve',
  date: '2027-11-13', enabled: true, distanceKm: 21.1, targetTimeSec: 8229 }];

const zet = (extra = {}) => globalThis.__testStorage.reset({
  gc_s2m_plan: JSON.stringify(PLAN),
  gc_race_goals: JSON.stringify(RACES),
  ...extra,
});

console.log('\n████ Dichterbij ████\n');

// ── 1 · De als-dan-vorm ─────────────────────────────────────────
S('1 · Een voorwaarde en een gevolg, op elke soort dag');
{
  // Vier dagen, vier soorten: loop, core, kracht, rust. En een vijfde
  // datum waarop het schema niets zegt.
  const dagen = [
    ['2026-12-14', 'een loopdag'],
    ['2026-12-15', 'een coredag'],
    ['2026-12-16', 'een krachtdag'],
    ['2026-12-17', 'een rustdag'],
    ['2026-12-20', 'een dag zonder schema'],
  ];
  for (const [datum, wat] of dagen) {
    zet();
    const d = dichterbij({ currentDate: datum });
    ok(`${wat} krijgt een zin`, typeof d.zin === 'string' && d.zin.length > 10,
      `kreeg "${d.zin}"`);
    // De voorwaarde staat voorop ("Loop je dit...", "Doe je...",
    // "Neem je...", "Haal je...") en het gevolg volgt na "dan".
    ok(`${wat} zegt wat het oplevert`, / dan |, dan /.test(d.zin),
      `"${d.zin}" bevat geen gevolg; dit is weer een spreuk in plaats `
      + 'van een verband');
  }
}

// ── 2 · Nooit een getal in de toekomst ──────────────────────────
S('2 · Geen prognose');
{
  // Haar gewicht schommelt een kilo op vocht. "Dan weeg je morgen 59,3"
  // is precies wat deze app niet mag zeggen. Het doelgewicht zelf mag
  // er wel in staan: dat is haar doel, geen voorspelling.
  zet({ gc_lichaamsdoel: JSON.stringify({ doelKg: 55 }) });
  const d = dichterbij({ currentDate: '2026-12-20' });
  ok('de zin noemt haar doel, niet een voorspelde meting',
    d.zin.includes('55') && !/morgen weeg je|weeg je \d|wordt je gewicht/i.test(d.zin),
    `"${d.zin}"`);
}

// ── 3 · De actie komt uit het schema ────────────────────────────
S('3 · Eén bron voor wat er vandaag staat');
{
  zet();
  const d = dichterbij({ currentDate: '2026-12-14' });
  ok('de actie is de titel uit het schema', d.actie.startsWith('Duur rustig'),
    `kreeg "${d.actie}" terwijl het schema "Duur rustig" zegt`);
  ok('en de soort komt mee', d.soort === 'Run', `kreeg "${d.soort}"`);
  ok('heeftPlan is waar op een dag die in het schema staat',
    d.heeftPlan === true, `kreeg ${d.heeftPlan}`);

  const leeg = dichterbij({ currentDate: '2026-12-20' });
  ok('en onwaar op een dag die er niet in staat',
    leeg.heeftPlan === false && leeg.actie === null,
    `heeftPlan=${leeg.heeftPlan} actie="${leeg.actie}"`);
}

// ── 4 · Bewijs is gemeten of het is er niet ─────────────────────
S('4 · Geen verzonnen vooruitgang');
{
  zet();
  const kaal = dichterbij({ currentDate: '2026-12-14' });
  ok('zonder metingen staat er geen bewijs', kaal.bewijs === null,
    `kreeg "${kaal.bewijs}" terwijl er niets gemeten is`);

  // Nu wel: zeven dagen aan trainingen vlak voor de loopdag.
  const workouts = [];
  for (let i = 1; i <= 3; i++) {
    workouts.push({ id: `w${i}`, date: `2026-12-1${i}`, activityType: 'run',
      distance: 4, duration: 28, averageHR: 150 });
  }
  zet({ gc_workouts: JSON.stringify(workouts) });
  const met = dichterbij({ currentDate: '2026-12-14' });
  ok('met trainingen staat er een gemeten feit',
    typeof met.bewijs === 'string' && /12,0 km|km/.test(met.bewijs),
    `kreeg "${met.bewijs}"`);
}

// ── 4b · Rusthartslag: zichtbaar verschil, geen oorzaak ─────────
// Op haar telefoon stond op 17 december "Je rusthartslag ging van 60
// naar 60. Dat gebeurt alleen door dit soort kilometers." Een daling die
// na afronden nul is, en een oorzaak die de app niet kent.
S('4b · Rusthartslag zonder schijnverschil en zonder oorzaak');
{
  const logs = (eerst, daarna) => {
    const uit = {};
    for (let i = 0; i < 28; i++) {
      const x = new Date('2026-12-14T12:00:00'); x.setDate(x.getDate() - i);
      const d = x.toISOString().slice(0, 10);
      uit[`gc_log_${d}`] = JSON.stringify({ date: d, hr_rest: i >= 14 ? eerst : daarna });
    }
    return uit;
  };
  zet(logs(60.4, 59.8));
  const klein = dichterbij({ currentDate: '2026-12-14' });
  ok('een daling die na afronden nul is, wordt niet genoemd',
    !/rusthartslag ging van (\d+) naar \1\b/.test(klein.bewijs || ''),
    `kreeg "${klein.bewijs}"`);

  zet(logs(62, 59));
  const echt = dichterbij({ currentDate: '2026-12-14' });
  ok('een echte daling wordt wel genoemd, met beide getallen',
    /van 62 naar 59/.test(echt.bewijs || ''), `kreeg "${echt.bewijs}"`);
  ok('zonder een oorzaak aan te wijzen',
    !/alleen door|komt door|dankzij/i.test(echt.bewijs || ''), `kreeg "${echt.bewijs}"`);
  ok('en met de basis erbij',
    /twee weken/.test(echt.bewijs || ''), `kreeg "${echt.bewijs}"`);
}

// ── 5 · De race komt uit haar doelen ────────────────────────────
S('5 · De race in de zin is haar eerstvolgende');
{
  zet();
  const d = dichterbij({ currentDate: '2026-12-14' });
  ok('de naam van de race staat in de zin',
    d.zin.includes('Berenloop Terschelling halve'), `"${d.zin}"`);
  ok('en de race komt ook los terug', d.race?.datum === '2027-11-13',
    `kreeg ${JSON.stringify(d.race)}`);

  // Een race die al geweest is telt niet mee.
  zet({ gc_race_goals: JSON.stringify(
    [{ id: 'oud', name: 'Oude race', date: '2026-01-01', enabled: true }]) });
  const na = dichterbij({ currentDate: '2026-12-14' });
  ok('een verlopen race verdwijnt uit de zin',
    na.race === null && !na.zin.includes('Oude race'),
    `race=${JSON.stringify(na.race)} zin="${na.zin}"`);
}

console.log(`\n${'█'.repeat(54)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(54));
process.exit(fail ? 1 : 0);
