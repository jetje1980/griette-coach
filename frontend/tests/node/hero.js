// Behaald: viert deze pagina alleen wat er echt gebeurd is?
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Een pagina die viert is de makkelijkste plek om te liegen. Een race
// die zij niet gelopen heeft als prestatie tonen, een tijd uitrekenen
// uit een doel in plaats van uit haar training, een uitloopje na de
// finish voor de uitslag aanzien — alledrie zien er feestelijk uit en
// alledrie zijn onwaar.
//
// En de spiegel ervan: deze pagina mag geen tekortenlijst worden. Geen
// lege maanden, geen "je hebt sinds september niets gehaald". Dat is
// hetzelfde schuldmechanisme met confetti eromheen.
//
// De getallen hieronder zijn verzonnen testwaarden, niet haar echte
// metingen: die horen in het privé-archief, niet in deze repository.
// ─────────────────────────────────────────────────────────────────

import './_storage-stub.js';
import { races, tijdlijn, perJaar, nieuweItems, markeerGezien,
  tijdLabel, tempoLabel, datumLang, SOORT, GEZIEN_KEY } from '../../src/hero.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const VANDAAG = '2026-12-16';

const DOELEN = [
  { id: 'gelopen', date: '2026-12-12', name: 'Adventure Run 5 km',
    distanceKm: 5, terrain: 'trail', enabled: true },
  { id: 'overgeslagen', date: '2026-10-03', name: 'Trail die niet doorging',
    distanceKm: 5, enabled: true },
  { id: 'komt_nog', date: '2027-11-13', name: 'Berenloop halve',
    distanceKm: 21.1, enabled: true },
];

const RACE_WORKOUT = {
  id: 'w_race', date: '2026-12-12', activityType: 'run', source: 'strava',
  distance: 5.27, duration: 36.9, averageHR: 170, maxHR: 188, elevation: 43,
  externalUrl: 'https://voorbeeld/activiteit/1',
  splits: [
    { km: 1, pace: '6:39', avgHr: 161.3, distance: 1001.3 },
    { km: 2, pace: '6:59', avgHr: 167.4, distance: 999.9 },
    { km: 6, pace: '6:50', avgHr: 181.7, distance: 260.8 },
  ],
};

// Een uitloopje na de finish, op dezelfde dag en korter.
const UITLOOP = { id: 'w_uit', date: '2026-12-12', activityType: 'run',
  distance: 1.2, duration: 9, averageHR: 120 };

const zet = (extra = {}) => globalThis.__testStorage.reset({
  gc_race_goals: JSON.stringify(DOELEN),
  gc_workouts: JSON.stringify([RACE_WORKOUT, UITLOOP]),
  ...extra,
});

console.log('\n████ Behaald ████\n');

// ── 1 · Alleen races die echt gelopen zijn ──────────────────────
S('1 · Wat er wel en niet op komt');
{
  zet();
  const r = races({ currentDate: VANDAAG });
  ok('de gelopen race staat erop', r.some(x => x.naam === 'Adventure Run 5 km'),
    JSON.stringify(r.map(x => x.naam)));
  ok('een race zonder training staat er niet op',
    !r.some(x => x.naam === 'Trail die niet doorging'),
    'een overgeslagen race verschijnt hier als prestatie');
  ok('een race die nog moet komen staat er niet op',
    !r.some(x => x.naam === 'Berenloop halve'),
    'deze pagina viert iets wat nog niet bestaat');
  ok('en er is er precies één', r.length === 1, `${r.length} racekaarten`);
}

// ── 2 · De uitslag komt uit de training ─────────────────────────
S('2 · De cijfers op de kaart');
{
  zet();
  const [r] = races({ currentDate: VANDAAG });
  ok('de afstand komt uit de training, niet uit het doel',
    r.afstandLabel === '5,27 km',
    `kreeg "${r.afstandLabel}" terwijl het doel 5 km zegt`);
  ok('de tijd staat er als tijd', r.tijd === '36:54',
    `kreeg "${r.tijd}" uit 36,9 minuten`);
  ok('het tempo is afstand gedeeld door tijd', r.tempo === '7:00',
    `kreeg "${r.tempo}"`);
  ok('de hartslag staat erbij', r.hartslag === 170 && r.maxHartslag === 188,
    `${r.hartslag} / ${r.maxHartslag}`);
  ok('de link naar de activiteit blijft bestaan',
    r.url === 'https://voorbeeld/activiteit/1', `kreeg "${r.url}"`);
  ok('het uitloopje heeft de uitslag niet overschreven',
    r.afstandKm === 5.27, `kreeg ${r.afstandKm} km — dat is het uitloopje`);
}

// ── 3 · De splits ───────────────────────────────────────────────
S('3 · Kilometer voor kilometer');
{
  zet();
  const [r] = races({ currentDate: VANDAAG });
  ok('elke split komt mee', r.splits.length === 3, `${r.splits.length} splits`);
  ok('met tempo en hartslag',
    r.splits[0].tempo === '6:39' && r.splits[0].hartslag === 161,
    JSON.stringify(r.splits[0]));
  ok('een hele kilometer krijgt geen deelafstand',
    r.splits[0].deelKm === null, `kreeg "${r.splits[0].deelKm}"`);
  // Zonder dit lijkt een slotstuk van 260 meter in 1:47 een plotselinge
  // versnelling naar 6:50 over een hele kilometer.
  ok('de laatste, korte split wordt als deel gemarkeerd',
    r.splits[2].deelKm === '0,26',
    `kreeg "${r.splits[2].deelKm}" bij 260,8 meter`);
}

// ── 4 · Een race zonder hartslag liegt niet ─────────────────────
S('4 · Wat ontbreekt blijft leeg');
{
  zet({ gc_workouts: JSON.stringify([{ id: 'kaal', date: '2026-12-12',
    activityType: 'run', distance: 5.1, duration: 40 }]) });
  const [r] = races({ currentDate: VANDAAG });
  ok('zonder hartslag staat er null en geen nul',
    r.hartslag === null, `kreeg ${r.hartslag}`);
  ok('zonder splits een lege lijst', Array.isArray(r.splits) && !r.splits.length,
    JSON.stringify(r.splits));
  ok('maar de tijd staat er wel', r.tijd === '40:00', `kreeg "${r.tijd}"`);
}

// ── 5 · De tijdlijn ─────────────────────────────────────────────
S('5 · Volgorde en inhoud');
{
  zet();
  const t = tijdlijn({ currentDate: VANDAAG, logs: {},
    fotos: {
      '2026-12-12': [{ type: 'voor', url: 'x' }],
      '2026-11-01': [{ type: 'voor', url: 'y' }],
      '2027-06-01': [{ type: 'voor', url: 'toekomst' }],
    } });

  ok('nieuwste eerst',
    t.every((x, i) => i === 0 || t[i - 1].datum >= x.datum),
    JSON.stringify(t.map(x => x.datum)));
  ok('een foto uit de toekomst komt er niet in',
    !t.some(x => x.datum > VANDAAG),
    JSON.stringify(t.filter(x => x.datum > VANDAAG)));

  const opRacedag = t.filter(x => x.datum === '2026-12-12');
  ok('op de racedag staat de race bovenaan',
    opRacedag[0]?.soort === SOORT.RACE,
    JSON.stringify(opRacedag.map(x => x.soort)));
  ok('en de foto van die dag staat eronder',
    opRacedag.some(x => x.soort === SOORT.FOTO),
    JSON.stringify(opRacedag.map(x => x.soort)));

  // Elke mijlpaal draagt zichtbaar waar hij vandaan komt. Zonder bron
  // leest de verzameling als een ranglijst, en dan telt alleen het harde
  // werk weer mee.
  const mijlpalen = t.filter(x => x.soort === SOORT.MIJLPAAL);
  ok('elke mijlpaal noemt zijn bron',
    mijlpalen.every(x => typeof x.bron === 'string' && x.bron.length > 0),
    JSON.stringify(mijlpalen.filter(x => !x.bron).map(x => x.titel)));

  const jaren = perJaar(t);
  ok('de tijdlijn is per jaar gegroepeerd',
    jaren.length >= 1 && jaren[0].jaar === '2026',
    JSON.stringify(jaren.map(j => j.jaar)));
  ok('en geen enkel jaar staat er twee keer',
    new Set(jaren.map(j => j.jaar)).size === jaren.length,
    JSON.stringify(jaren.map(j => j.jaar)));
}

// ── 6 · Geen gaten, geen tekorten ───────────────────────────────
S('6 · Een lege tijdlijn is leeg, geen verwijt');
{
  globalThis.__testStorage.reset({});
  const t = tijdlijn({ currentDate: VANDAAG, logs: {}, fotos: {} });
  ok('zonder gegevens is de tijdlijn gewoon leeg',
    Array.isArray(t) && t.length === 0, `${t.length} items`);
  ok('en perJaar maakt er geen lege jaren bij',
    perJaar(t).length === 0, JSON.stringify(perJaar(t)));
}

// ── 7 · Confetti één keer ───────────────────────────────────────
S('7 · Vieren, niet herhalen');
{
  zet();
  const t = tijdlijn({ currentDate: VANDAAG, logs: {}, fotos: {} });
  const eerste = nieuweItems(t);
  ok('de eerste keer is alles nieuw', eerste.length === t.length,
    `${eerste.length} van ${t.length}`);

  markeerGezien(t);
  const tweede = nieuweItems(t);
  ok('de tweede keer niets meer', tweede.length === 0,
    `${tweede.length} items opnieuw als nieuw gemeld — dan gaat de confetti `
    + 'elke keer opnieuw af');

  // Komt er daarna iets bij, dan mag dat ene ding wel gevierd worden.
  const extra = [...t, { id: 'nieuw_ding', datum: VANDAAG, soort: SOORT.MIJLPAAL }];
  const derde = nieuweItems(extra);
  ok('maar iets nieuws telt wel', derde.length === 1
    && derde[0].id === 'nieuw_ding', JSON.stringify(derde.map(x => x.id)));

  ok('en wat gezien is wordt bewaard',
    JSON.parse(localStorage.getItem(GEZIEN_KEY) || '[]').length === t.length,
    localStorage.getItem(GEZIEN_KEY));
}

// ── 8 · De opmaak ───────────────────────────────────────────────
S('8 · Tijden, tempo en datums');
{
  ok('36,9 minuten wordt 36:54', tijdLabel(36.9) === '36:54', tijdLabel(36.9));
  ok('137,15 minuten wordt 2:17:09', tijdLabel(137.15) === '2:17:09',
    tijdLabel(137.15));
  ok('niets in, niets uit', tijdLabel(null) === null && tijdLabel(0) === null,
    `${tijdLabel(null)} / ${tijdLabel(0)}`);
  ok('tempo 7,0 wordt 7:00', tempoLabel(7) === '7:00', tempoLabel(7));
  ok('tempo 6,5 wordt 6:30', tempoLabel(6.5) === '6:30', tempoLabel(6.5));
  ok('de datum staat er in het Nederlands',
    datumLang('2026-12-12') === '12 december 2026', datumLang('2026-12-12'));
}

console.log(`\n${'█'.repeat(54)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(54));
process.exit(fail ? 1 : 0);
