// De krachtsessie zoals zij hem doet: afvinken, invullen, bewaren.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Zij vroeg om een sessie die je kunt uitvoeren in plaats van een
// kalenderkaart met het woord 'krachttraining'. Dat is pas waar als het
// in de browser ook echt werkt: de knoppen, de velden, en vooral het
// wegschrijven van wat er werkelijk gebeurde.
//
// De vorm van dat logboek komt uit haar eigen bericht — sessie,
// oefeningen met dose en completed, een rpe en een feedbackveld. Deze
// suite controleert dat die vorm er ook echt uit komt.
import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:4173/griette-coach/';
let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 250)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
const TODAY = NL.format(new Date());
const addDays = (d, n) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10); };

const oef = (id, naam, groep, extra = {}) => ({
  id, naam, groep, materiaal: [], techniek: `${naam}: zo doe je hem.`,
  historische_dosering: null, voorgestelde_start: null, let_op: null, links: [],
  bronstatus: 'startbibliotheek + zoekindex', ambigu: [], bron_datum: '2022-11-26',
  vindplaatsen: 10, van: '2022-11-19', tot: '2024-09-17', ...extra,
});

const BIB = {
  versie: 1, ingelezen: '2026-12-16',
  status: 'voorstel op basis van Cathelijne; geen Science2Move-voorschrift',
  blokken: { A: 'Core, mobiliteit en stabiliteit', B: 'Kracht en core',
    later: 'Alleen bij passende belastbaarheid' },
  koppeling: { 'Core & flexibiliteit': 'A', 'Kracht- & coretraining': 'B' },
  regels: [{ regel: 'Op tijd maximaal 60 seconden.', wie: 'Cathelijne',
    wanneer: '2022-11-22' }],
  oefeningen: [
    oef('ex-running-man', 'Running man', 'A',
      { voorgestelde_start: '1 × 5 per kant, steun indien nodig' }),
    oef('ex-dead-bug', 'Dead bug', 'A', { voorgestelde_start: '1 × 5 per kant',
      historische_dosering: 'Opbouwen tot 15 per kant' }),
    oef('ex-hip-bridge', 'Single-leg hip bridge', 'A',
      { voorgestelde_start: '1 × 5 per kant' }),
    oef('ex-zijplank', 'Zijplank op knie', 'A',
      { voorgestelde_start: '1 × 10 sec per kant' }),
    oef('ex-rug', 'Rug statisch / superman', 'A', {
      voorgestelde_start: 'Optioneel 1 × 10 sec zonder gewicht',
      ambigu: [{ tekst: '60min', datum: '2022-11-21', waarom: 'minuten bij seconden' }] }),
    oef('ex-squat-jump', 'Squat jump / hops', 'later',
      { voorgestelde_start: 'Pas na passende belastbaarheid' }),
  ],
};

const PLAN = {
  bron: 'test', bronperiode: { van: TODAY, tot: addDays(TODAY, 6) },
  items: [
    { datum: TODAY, titel: 'Core & flexibiliteit', soort: 'Strength',
      uren: null, meters: null, tekst: null },
    { datum: addDays(TODAY, 1), titel: 'Duur rustig', soort: 'Run',
      uren: 0.6167, meters: 4934, tekst: null },
  ],
};

const seed = {
  gc_onboarding_done: '1',
  gc_s2m_plan: JSON.stringify(PLAN),
  gc_kracht_bib: JSON.stringify(BIB),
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

console.log('\n████ De krachtsessie in de browser ████\n');
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const el = [...document.querySelectorAll('button, a, div, span')]
    .find(e => /^Plan$/i.test(e.textContent.trim()) && e.offsetHeight > 0);
  el?.click();
});
await page.waitForTimeout(1200);

S('1 · De sessie staat er, met haar herkomst');

const sessie = page.locator('[data-kracht-sessie]');
ok('de uitvoerbare sessie staat op de krachtdag', await sessie.count() > 0);
ok('en het is blok A', await sessie.getAttribute('data-kracht-sessie') === 'A',
  await sessie.getAttribute('data-kracht-sessie'));

const heleTekst = () => page.locator('[data-kracht-sessie]').textContent()
  .then(t => (t || '').replace(/\s+/g, ' '));
let t = await heleTekst();
ok('er staat dat het uit haar eigen oefeningen komt',
  /uit je eigen oefeningen bij Cathelijne, niet uit Science2Move/i.test(t));
ok('en dat het een voorstel is en geen voorschrift',
  /voorstel, geen voorschrift/i.test(t), t.slice(0, 220));

// Zonder logboek hoort de poort expliciet 'onbekend' te zeggen en geen
// opbouwadvies te geven.
ok('de veiligheidspoort staat op onbekend',
  await page.locator('[data-kracht-poort="onvoldoende gegevens"]').count() === 1);
ok('en zegt dat er te weinig gegevens zijn', /te weinig/.test(t), t.slice(0, 300));

S('2 · Vier oefeningen, de zwaardere niet');

ok('er staan vier oefeningkaarten',
  await page.locator('[data-kracht-oefening]').count() === 4,
  String(await page.locator('[data-kracht-oefening]').count()));
ok('de vijfde staat als optie eronder',
  await page.locator('[data-kracht-optioneel]').count() === 1);
ok('squat jump staat niet tussen de oefeningen van vandaag',
  await page.locator('[data-kracht-oefening="ex-squat-jump"]').count() === 0);
ok('maar is wel apart terug te vinden',
  await page.locator('[data-kracht-later]').count() === 1);

S('3 · Techniek, historie en de ambigue bronregel');

await page.locator('[data-kracht-oefening="ex-dead-bug"] [data-kracht-meer]').click();
await page.waitForTimeout(300);
const dbTekst = (await page.locator('[data-kracht-oefening="ex-dead-bug"]')
  .textContent() || '').replace(/\s+/g, ' ');
ok('de techniektekst staat op de kaart', /Dead bug: zo doe je hem/.test(dbTekst));
ok('met de datum van de bronsessie', /2022-11-26/.test(dbTekst), dbTekst.slice(0, 200));
ok('het historische aantal staat er apart bij',
  /Vroeger: Opbouwen tot 15 per kant/.test(dbTekst));
ok('en erbij dat dat niet is waar ze nu begint',
  /niet waar je nu begint/.test(dbTekst));

S('4 · Afvinken, overslaan en bewaren');

await page.locator('[data-kracht-oefening="ex-running-man"] [data-kracht-af]').click();
await page.waitForTimeout(200);
ok('een afgevinkte oefening toont een vinkje',
  (await page.locator('[data-kracht-oefening="ex-running-man"] [data-kracht-af]')
    .textContent())?.trim() === '✓');

// Eerst de timer, dan pas overslaan: een overgeslagen oefening
// verbergt haar timer, en dat hoort ook zo.
ok('de secondenoefening heeft een timer',
  await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-timer]')
    .count() === 1);
// De vijfde oefening staat als optie onderaan. Hem toevoegen is één
// tik, en dan blijkt dat hij géén timer krijgt: in de bron staat bij
// deze oefening "60min" terwijl hij elders in seconden staat.
await page.locator('[data-kracht-optioneel] summary').click();
await page.waitForTimeout(200);
await page.locator('[data-kracht-erbij="ex-rug"]').click();
await page.waitForTimeout(300);
ok('een optionele oefening is toe te voegen',
  await page.locator('[data-kracht-oefening="ex-rug"]').count() === 1);
ok('en die met "60min" in de bron krijgt geen timer',
  await page.locator('[data-kracht-oefening="ex-rug"] [data-kracht-timer]')
    .count() === 0);
ok('en de timer staat stil tot zij hem start',
  /start/.test(await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-timer]')
    .textContent() || ''));

await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-meer]').click();
await page.waitForTimeout(200);
await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-over]').click();
await page.waitForTimeout(200);
ok('overslaan vraagt om een reden',
  await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-reden]')
    .count() === 1);
await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-reden]')
  .fill('pols deed zeer');
ok('en de timer verdwijnt bij een overgeslagen oefening',
  await page.locator('[data-kracht-oefening="ex-zijplank"] [data-kracht-timer]')
    .count() === 0);

await page.locator('[data-kracht-rpe="3"]').click();
await page.locator('[data-kracht-feedback]').fill('ging rustig');
await page.locator('[data-kracht-bewaar]').click();
await page.waitForTimeout(400);
ok('de sessie is bewaard', await page.locator('[data-kracht-bewaard]').count() === 1);

S('5 · Wat er in het logboek staat');

const log = await page.evaluate(() => JSON.parse(localStorage.getItem('gc_kracht_log') || '[]'));
ok('er staat één sessie in het logboek', log.length === 1, String(log.length));
const L = log[0] || {};
ok('met de titel van de dag', L.sessie === 'Core & flexibiliteit', L.sessie);
ok('en blok A', L.blok === 'A');
ok('de RPE die zij koos', L.rpe === 3, String(L.rpe));
ok('haar feedback', L.feedback === 'ging rustig', L.feedback);
// Vier uit het voorstel plus de ene die zij er zelf bij koos.
ok('vijf oefeningen met naam en dosering',
  (L.oefeningen || []).length === 5
  && L.oefeningen.every(o => o.naam && 'dose' in o && 'completed' in o),
  JSON.stringify((L.oefeningen || []).map(o => [o.naam, o.dose, o.completed])));
ok('de zelf toegevoegde oefening staat er ook in',
  L.oefeningen.some(o => o.id === 'ex-rug'));
ok('running man staat als gedaan',
  L.oefeningen.find(o => o.id === 'ex-running-man')?.completed === true);
ok('de zijplank als overgeslagen, met reden',
  L.oefeningen.find(o => o.id === 'ex-zijplank')?.overgeslagen === true
  && L.oefeningen.find(o => o.id === 'ex-zijplank')?.reden === 'pols deed zeer');
// Het voorstel houdt zijn eigen vier; dat zij er een bij deed staat
// alleen in de uitvoering. Zo is achteraf te zien wat is aangepast.
ok('het oorspronkelijke voorstel is naast de uitvoering bewaard',
  Array.isArray(L.voorstel?.oefeningen) && L.voorstel.oefeningen.length === 4,
  JSON.stringify(L.voorstel));
ok('en de herstelvragen staan klaar maar nog leeg',
  L.herstel && L.herstel.na24 === null && L.herstel.na48 === null,
  JSON.stringify(L.herstel));

// De bron mag door het loggen niet veranderd zijn.
const bibNa = await page.evaluate(() => JSON.parse(localStorage.getItem('gc_kracht_bib')));
ok('de oefenbibliotheek is onaangeroerd', bibNa.oefeningen.length === 6);
const planNa = await page.evaluate(() => JSON.parse(localStorage.getItem('gc_s2m_plan')));
ok('en de kalender ook', planNa.items.length === 2);

S('6 · De poort leest haar daglog');

// Zij vult klachten en slaap elders in de app in. Dit controleert dat de
// krachtsessie daar in de browser echt naar kijkt, en niet alleen in de
// node-test.
const p2 = await b.newPage({ viewport: { width: 390, height: 900 } });
await p2.route('**/*supabase.co/**', r => r.abort());
await p2.addInitScript(([d, dag]) => {
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
  localStorage.setItem(`gc_log_${dag}`, JSON.stringify({
    date: dag, sleep_hours: 8, sleep_quality: 3, delayed_fatigue: true }));
}, [seed, addDays(TODAY, -1)]);
await p2.goto(BASE, { waitUntil: 'networkidle' });
await p2.waitForTimeout(1500);
await p2.evaluate(() => {
  const el = [...document.querySelectorAll('button, a, div, span')]
    .find(e => /^Plan$/i.test(e.textContent.trim()) && e.offsetHeight > 0);
  el?.click();
});
await p2.waitForTimeout(1200);

ok('een vertraagde klacht uit de daglog sluit de poort',
  await p2.locator('[data-kracht-poort="klacht na inspanning"]').count() === 1,
  await p2.locator('[data-kracht-poort]').getAttribute('data-kracht-poort'));
const poortTekst = (await p2.locator('[data-kracht-poort]').textContent() || '')
  .replace(/\s+/g, ' ');
ok('en het scherm noemt wat zij aanvinkte',
  /moeheid dan verwacht/.test(poortTekst), poortTekst);
ok('met de melding dat er geen opbouw komt',
  /Geen opbouw nu/.test(poortTekst), poortTekst);
ok('de oefeningen staan er nog gewoon — doen mag',
  await p2.locator('[data-kracht-oefening]').count() === 4);
await p2.close();

ok('geen JS-fout', errors.length === 0, errors.join(' | '));
await b.close();
console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
