// De racekaart op een tempoband, en de massage van donderdag.
//
// Zij vroeg: deel de race in dat ik op 6:30 tot 7:00 uitkom, schat de
// hartslag waarop ik dat haal, en ik heb donderdag om 13:00 een massage.
//
// Dit legt vast dat die drie dingen op het scherm staan en met elkaar
// kloppen. De fout die hier telkens terugkomt is namelijk niet een
// verkeerde berekening maar twee plekken die hetzelfde anders zeggen: de
// kop zei 33:44 terwijl het vak eronder 41:52 zei, de ijking zei 8:50
// terwijl de race op 6:37 begint, de hartslagregel zei 140 terwijl het
// doelgetal 163 was. Elk van die drie is hier een aparte controle.
import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:4173/griette-coach/';
let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 250) : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

// Een race over drie dagen: dat is haar situatie deze week, en het is ook
// de enige situatie waarin het losmaakje en de lichte kracht zichtbaar
// worden. Een test met de race vijf weken weg laat die dagen niet zien.
const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
const TODAY = NL.format(new Date());
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10); };
const weekdag = d => new Date(d + 'T12:00:00').getDay();

// Hoe ver weg de race staat, mag niet van de dag van vandaag afhangen.
//
// Hier stond `TODAY + 3` en dat was een test die op vier van de zeven
// weekdagen iets anders controleerde dan op de andere drie. De krachtdag
// is woensdag of vrijdag, en de dag vóór de race is altijd een losmaakje.
// Met de race drie dagen weg viel de woensdag precies op die losmaakdag:
// dan staat er geen krachtdag in het plan en controleerde de regel over
// lichte kracht niets meer. De app had gelijk, de test niet.
//
// Daarom zoekt de test nu zelf een afstand van 4 tot 6 dagen — de taper
// duurt zes dagen, dus verder weg valt de racedag buiten de taper —
// waarbij er een woensdag of vrijdag in het plan valt die niet de dag
// vóór de race is. Vijf opeenvolgende dagen bevatten er altijd een, dus
// dit vindt altijd een datum, welke dag het vandaag ook is.
const RACE = (() => {
  for (const o of [4, 5, 6]) {
    for (let i = 0; i <= o - 2; i++) {
      if ([3, 5].includes(weekdag(addDays(TODAY, i)))) return addDays(TODAY, o);
    }
  }
  return addDays(TODAY, 6);
})();

const loop = (datum, meters, sec, hr) => ({
  id: `w_${datum}_${meters}`, date: datum, activityType: 'run',
  distance: +(meters / 1000).toFixed(2), duration: Math.round(sec / 60) + 6, averageHR: hr,
  laps: [{ movingTime: sec, distance: meters, avgHr: hr }],
});

// Haar eigen blokken rond racetempo. Hier zit de hartslagschatting op:
// 6:35 bij 165 en 7:13 bij 161. De overige blokken zijn er zodat het
// niveau en de drempel te berekenen zijn.
const seed = {
  gc_onboarding_done: '1',
  gc_race_goals: JSON.stringify([{ id: 'ameland', name: 'Ameland Adventure Run 5 km',
    distanceKm: 5, targetTimeSec: 2100, date: RACE, type: 'TARGET', priority: 1,
    enabled: true, terrain: 'trail' }]),
  gc_workouts: JSON.stringify([
    loop(addDays(TODAY, -28), 1000, 515, 149),
    loop(addDays(TODAY, -22), 1000, 477, 132),
    loop(addDays(TODAY, -21), 1000, 478, 141),
    loop(addDays(TODAY, -19), 1000, 395, 165),
    loop(addDays(TODAY, -18), 1000, 433, 161),
    loop(addDays(TODAY, -18), 1000, 449, 165),
    loop(addDays(TODAY, -12), 1000, 503, 158),
    loop(addDays(TODAY, -12), 1000, 552, 156),
    loop(addDays(TODAY, -4), 1000, 491, 161),
    loop(addDays(TODAY, -1), 1000, 470, 157),
  ]),
  gc_agenda: JSON.stringify([
    { date: addDays(TODAY, 1), tijd: '13:00', wat: 'Massage', soort: 'massage' },
  ]),
  gc_goals: JSON.stringify([{ id: 'g1', domain: 'TRAINING', metric: 'run_days_week',
    target: 4, unit: 'dagen', status: 'active', source: 'user', priority: 'primary' }]),
  gc_hr_settings: JSON.stringify({ easyLow: 106, easyHigh: 150, walkTrigger: 150,
    resumeBelow: 105, recoveryHR: null, rpeEasy: 4, rpeThreshold: 6 }),
  gc_auth_session: JSON.stringify({ access_token: 't', refresh_token: 't',
    token_type: 'bearer', expires_in: 999999,
    expires_at: Math.floor(Date.now() / 1000) + 999999,
    user: { id: '00000000-0000-0000-0000-000000000001', email: 't@t.nl',
      aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } }),
};

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await b.newPage({ viewport: { width: 390, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/*supabase.co/**', r => r.abort());
await page.addInitScript(([d]) => {
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
}, [seed]);

console.log('\n████ De racekaart op tempoband ████\n');
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);

const klik = async t => page.evaluate(x => {
  const re = new RegExp(`^${x}$`, 'i');
  const el = [...document.querySelectorAll('button, a, div, span')]
    .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
  el?.click(); return !!el;
}, t);
await klik('Plan');
await page.waitForTimeout(1400);

S('1 · De kaart komt uit de band en niet uit de tijdrit');

await page.waitForSelector('[data-racedag]', { timeout: 10000 }).catch(() => {});
ok('de racekaart staat er', await page.locator('[data-racedag]').count() > 0, '');

const kaart = (await page.textContent('[data-racedag]').catch(() => '') || '')
  .replace(/\s+/g, ' ');
console.log(`  kop: ${kaart.slice(0, 150)}`);

const rijen = await page.$$eval('[data-racekm]', els => els.map(el => ({
  cellen: [...el.querySelectorAll('td')].map(t => (t.textContent || '').trim()),
})));
ok('er staat een rij per kilometer', rijen.length >= 5, String(rijen.length));
console.log(`  rijen: ${JSON.stringify(rijen.map(r => r.cellen.slice(0, 4)))}`);

// Hier stond eerder "km undefined": de bandrijen gebruiken nr en de
// tabel las vanaf.
ok('elke rij noemt een kilometer en geen undefined',
  rijen.every(r => /^(km \d|\d+ m)/.test(r.cellen[0] || '')),
  JSON.stringify(rijen.map(r => r.cellen[0])));

const tempos = rijen.map(r => r.cellen[2]).filter(t => /^\d+:\d\d$/.test(t));
ok('elke rij heeft een tempo', tempos.length === rijen.length,
  JSON.stringify(rijen.map(r => r.cellen[2])));

// Dit is de kern van haar vraag, dus de kern van deze test.
const sec = tempos.map(t => { const [m, s] = t.split(':').map(Number); return m * 60 + s; });
const gem = sec.reduce((a, x) => a + x, 0) / (sec.length || 1);
ok('het gemiddelde tempo valt tussen 6:30 en 7:00',
  gem >= 6 * 60 + 29 && gem <= 7 * 60 + 1,
  `${Math.floor(gem / 60)}:${String(Math.round(gem % 60)).padStart(2, '0')}/km`);
ok('en geen enkele kilometer ligt buiten 6:00–7:30',
  sec.length > 0 && sec.every(s => s >= 360 && s <= 450), JSON.stringify(tempos));

// De grondsoort hoort erbij: het verschil tussen 7:01 en 6:27 is het
// terrein en niet haar inspanning.
const soorten = await page.$$eval('[data-racesoort]',
  els => els.map(e => e.getAttribute('data-racesoort')).filter(Boolean));
ok('bij elke kilometer staat de ondergrond', soorten.length >= 5, JSON.stringify(soorten));

S('2 · De hartslag is een schatting met haar eigen metingen eronder');

// De onderbouwing staat sinds de opschoning dichtgeklapt: zij vroeg om een
// schone Ameland-tab en de kaart moet zaterdag bruikbaar zijn, niet
// compleet. Hij hoort er wel te zijn, dus één tik en dan staat alles er.
const klap = page.locator('[data-onderbouwing]');
ok('er is een knop om de onderbouwing open te klappen', await klap.count() === 1,
  String(await klap.count()));
ok('en hij staat dicht bij het openen van de tab',
  (await klap.getAttribute('data-onderbouwing')) === 'dicht',
  await klap.getAttribute('data-onderbouwing'));
await klap.click();
await page.waitForTimeout(300);
ok('de onderbouwing van de hartslag staat erbij als je hem openklapt',
  await page.locator('[data-raceband]').count() > 0, '');
const blokken = await page.$$eval('[data-raceblok]',
  els => els.map(e => e.getAttribute('data-raceblok')));
ok('met de blokken waarop hij rust', blokken.length >= 1, JSON.stringify(blokken));

const hrs = rijen.map(r => r.cellen[3]).filter(Boolean);
ok('de hartslagkolom eindigt vrij', hrs[hrs.length - 1] === 'vrij', JSON.stringify(hrs));
const getallen = hrs.filter(h => /^\d+$/.test(h)).map(Number);
// ── De vórm, niet een stijgende lijn ──────────────────────────
//
// Deze test eiste eerst dat de getallen alleen omhoog liepen, en dat de
// eerste niet onder 158 lag. Dat hoorde bij een eerder model, waarin de
// hartslag van haar trainingsgemiddelde naar een dak liep — een vorm die
// ik koos. Nu komt de vorm uit haar eigen race op dit parcours in 2023,
// en die is niet stijgend: op het strand zat ze lager dan op het duin
// (165 en 164 tegen 171), en haar verharde start was haar laagste van de
// hele race op 156. Een stijgende lijn eisen zou precies die informatie
// weggooien.
//
// En 158 als ondergrens was een redenering over haar tráiningsblokken.
// Op deze kilometer heeft ze een echte racemeting: 156, bij een sneller
// tempo dan nu gepland staat. Die meting wint van die redenering.
//
// Wat wél vast moet liggen is de vorm: start het laagst, het zware stuk
// het hoogst, en alles in een gebied dat bij een 5 km past.
ok('de start is de laagste hartslag van de race',
  getallen.length > 2 && getallen[0] === Math.min(...getallen),
  JSON.stringify(getallen));
ok('en het zwaarste stuk de hoogste',
  getallen[getallen.length - 1] === Math.max(...getallen), JSON.stringify(getallen));
ok('alle getallen liggen in een gebied dat bij een 5 km past',
  getallen.every(h => h >= 145 && h <= 185), JSON.stringify(getallen));

S('3 · De laatste dagen, en de massage van donderdag');

const alles = ((await page.textContent('body')) || '').replace(/\s+/g, ' ');

ok('de massage staat in het plan', /Massage om 13:00/.test(alles), '');
// De waarschuwing over diep weefselwerk hoort er altijd te staan: die
// hangt aan de race en niet aan de vraag of ze die dag loopt.
ok('en de waarschuwing voor diep werk zo kort voor een race',
  /geen diep triggerpointwerk/.test(alles), '');
// "Loop ervóór" hoort er alleen te staan als er die dag ook gelopen
// wordt. In dit scenario valt de race op een andere weekdag dan die van
// haar, en dan is de massagedag een krachtdag. Eerst eiste deze test de
// instructie onvoorwaardelijk, en dat was de test die fout was en niet
// de app.
const massageDag = await page.$$eval('[data-agenda]',
  els => els.map(e => {
    const kaart = e.closest('[data-dag]');
    return { soort: kaart?.getAttribute('data-dag-soort') || '', tekst: e.textContent || '' };
  }));
ok('de massage hangt aan een dag in het plan', massageDag.length === 1,
  JSON.stringify(massageDag.map(m => m.soort)));
const loopt = /^(run|run_kracht|race|losmaken)$/.test(massageDag[0]?.soort || '');
ok(loopt
  ? 'en op een loopdag staat erbij dat ze ervóór moet lopen'
  : 'en op een dag zonder loop staat die instructie er terecht niet',
  loopt === /vóór de massage/.test(massageDag[0]?.tekst || ''),
  `${massageDag[0]?.soort} · ${/vóór de massage/.test(massageDag[0]?.tekst || '')}`);

// Drie dagen voor een race hoort er geen zware beenkracht te staan: de
// spierschade van zware squats loopt precies tot de racedag.
const dagenInPlan = await page.$$eval('[data-dag]',
  els => els.map(e => `${e.getAttribute('data-dag')}:${e.getAttribute('data-dag-soort')}`));
console.log(`  dagen: ${dagenInPlan.join(' ')}`);
ok('kracht in de taper is zonder gewicht',
  /Benen wakker maken/.test(alles) && !/zwaarder dan vorige keer/.test(alles),
  `wakker maken: ${/Benen wakker maken/.test(alles)} · zwaar: ${/zwaarder dan vorige keer/.test(alles)}`
  + ` · krachtdagen: ${(alles.match(/Benen zwaar|Benen wakker maken|Romp en achterkant/g) || []).join(', ') || 'geen'}`);
// De dag vóór de race: losmaken, geen rust en geen training.
ok('de dag vóór de race is een losmaakje', /Losmaken/.test(alles), '');
ok('en geen volledige rustdag meer',
  !/vandaag valt er niets meer te winnen/.test(alles), '');
// De ijking loopt op racetempo, niet op haar easy-tempo.
ok('de ijking staat op racetempo en niet op easy-tempo',
  /op 6:\d\d\/km/.test(alles) && !/op 8:\d\d\/km/.test(alles),
  (alles.match(/op \d+:\d\d\/km/g) || []).join(' '));

ok('geen JS-fout', errors.length === 0, errors.join(' | '));
await b.close();
console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
