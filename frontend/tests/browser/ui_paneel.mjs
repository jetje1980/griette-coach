// Het dashboard, de trendalarmen en de focuskeuze — van het scherm
// afgelezen.
//
// ─────────────────────────────────────────────────────────────────
// WAT ZIJ VROEG
//
// "Ik mis nog wel de progressie in een dashboard met foto's en metingen
// en de dagelijkse 8 min challenge met foto's. Idee om dat in 1
// dashboard te plaatsen incl de hardloopprogressie, hrv, slaap etc?"
//
// En eerder, over de regels van haar vorige coach: bouw de trendalarmen
// en de spierpijnregel.
//
// ─────────────────────────────────────────────────────────────────
// WAT DEZE SUITE BEWAAKT
//
// Drie dingen die alleen op het echte scherm te zien zijn:
//
//   1. Staat het dashboard er, met getallen erin en niet met streepjes?
//      Een tegelrij die "—" toont omdat hij de verkeerde bron leest, is
//      precies de fout die je in een node-test niet ziet.
//   2. Gaat een trendalarm af waar het hoort, bovenaan, met zijn
//      optelsom erbij — en verdwijnt de avondkeuze als het alarm dat
//      zegt?
//   3. Ziet de app het focusconflict van haar eigen 2027, en maakt een
//      keuze de ándere race werkelijk een checkpoint? Alleen een keuze
//      bewaren zou de app laten zeggen dat er één focus is terwijl het
//      plan naar twee kanten mikt.
//
// ─────────────────────────────────────────────────────────────────
// WAT HIER NIET WORDT GETEST, EN DAT MOET WETEN
//
// Het toen/nu-fotopaar op het dashboard. Dat leest IndexedDB via
// photoStore, en een foto daarin zetten vanuit een test vraagt een eigen
// opzet (openDB, de juiste sleutel, een base64-beeld). Dat is te doen en
// het staat op de lijst; tot die tijd is dit het enige deel van het
// dashboard dat alleen met de hand is nagekeken.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/griette-coach/';
let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 300) : ''}`); }
};
const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
const TODAY = NL.format(new Date());
const addDays = (d, n) => { const x = new Date(`${d}T12:00:00`);
  x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

const res = await fetch(BASE).catch(() => null);
if (!res || !res.ok) {
  console.log(`  ⊘ overgeslagen — geen app op ${BASE}`);
  process.exit(0);
}

const auth = JSON.stringify({ access_token: 't', refresh_token: 't',
  token_type: 'bearer', expires_in: 999999,
  expires_at: Math.floor(Date.now() / 1000) + 999999,
  user: { id: '00000000-0000-0000-0000-000000000001', email: 't@t.nl',
    aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/*supabase.co/**', r => r.abort());

const klik = async t => page.evaluate(x => {
  const re = new RegExp(`^${x}$`, 'i');
  const el = [...document.querySelectorAll('button,a,div,span')]
    .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
  el?.click(); return !!el;
}, t);

// ─────────────────────────────────────────────────────────────────
// 1 · Het dashboard met echte getallen erin
// ─────────────────────────────────────────────────────────────────
console.log('\n████ Het dashboard op Lijn ████\n');

{
  const s = { gc_onboarding_done: '1', gc_auth_session: auth };
  // Dertig dagen met gewicht, rusthartslag, HRV en slaap. Het gewicht
  // zakt, zodat de richting ook iets te zeggen heeft.
  for (let i = 0; i < 30; i++) {
    const d = addDays(TODAY, -i);
    s[`gc_log_${d}`] = JSON.stringify({ date: d,
      weight: +(61.5 + i * 0.05).toFixed(1),
      hr_rest: 60 + (i % 3), hrv: 34 + (i % 4),
      sleep_hours: 7.4, sleep_quality: 2,
      energy: 2, recovery_check: 'good', headache_severity: 0 });
  }
  await page.addInitScript(([d]) => {
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
  }, [s]);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await klik('Lijn');
  await page.waitForTimeout(1200);

  ok('het paneel staat op Lijn', await page.locator('[data-paneel]').count() === 1,
    String(await page.locator('[data-paneel]').count()));

  const tegel = async (naam) => (await page.locator(`[data-tegel-${naam}]`)
    .first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  const g = await tegel('gewicht');
  const r = await tegel('rust');
  const h = await tegel('hrv');
  const sl = await tegel('slaap');
  console.log(`  gewicht : ${g}`);
  console.log(`  rust    : ${r}`);
  console.log(`  hrv     : ${h}`);
  console.log(`  slaap   : ${sl}`);

  // Het hele punt van de tegels: er staat een getal, geen streepje.
  ok('de gewichtstegel toont een getal', /\d{2},\d/.test(g), g);
  ok('met de richting in woorden, niet alleen een kleur',
    /per week/.test(g), g);
  ok('de rusthartslag staat erbij', /\d{2}\s*bpm/.test(r), r);
  ok('de HRV staat erbij', /\d{2}\s*ms/.test(h), h);
  ok('de slaap staat erbij met het aantal nachten',
    /\d,\d\s*u/.test(sl) && /nachten/.test(sl), sl);
  ok('en er staat een lijntje van veertien dagen',
    await page.locator('[data-paneel-lijn]').count() === 1,
    String(await page.locator('[data-paneel-lijn]').count()));
  ok('geen JS-fout', errors.length === 0, errors.join(' | '));
}

// ─────────────────────────────────────────────────────────────────
// 2 · Een trendalarm bovenaan Vandaag
// ─────────────────────────────────────────────────────────────────
console.log('\n████ De trendalarmen ████\n');

{
  // Vijf slechte nachten in zeven dagen: geen intensiteit, geen avond.
  await page.addInitScript((dagen) => {
    for (const [k, v] of Object.entries(dagen)) localStorage.setItem(k, v);
  }, (() => {
    const uit = {};
    for (let i = 0; i < 7; i++) {
      const x = new Date(); x.setDate(x.getDate() - i);
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
        year: 'numeric', month: '2-digit', day: '2-digit' }).format(x);
      uit[`gc_log_${d}`] = JSON.stringify({ date: d, sleep_quality: i < 5 ? 0 : 2,
        sleep_hours: i < 5 ? 5 : 7.5, energy: 1, weight: 61.6 });
    }
    return uit;
  })());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await klik('Vandaag');
  await page.waitForTimeout(1000);

  const alarm = await page.locator('[data-alarm="slecht_slapen"]').first()
    .innerText().catch(() => '');
  console.log(`  alarm   : ${alarm.replace(/\s+/g, ' ').slice(0, 160)}`);
  ok('het slaapalarm staat op Vandaag', !!alarm, 'geen [data-alarm]');
  ok('en noemt het aantal nachten', /5 slechte nachten/.test(alarm), alarm);
  ok('met het advies: niets intensief en niets in de avond',
    /avond/.test(alarm), alarm);
  // De optelsom erbij, zodat zij hem kan nalopen. Een alarm dat zij niet
  // kan narekenen leert ze wegklikken.
  ok('en de optelsom waarop het rust',
    await page.locator('[data-alarm="slecht_slapen"] [data-alarm-basis]')
      .count() === 1, 'geen basis');

  // Het alarm is een grens, geen slot: er staat nog steeds een voorstel.
  const voorstel = await page.locator('[data-voorstel]').count();
  ok('er staat nog wel een voorstel — het alarm is een grens, geen slot',
    voorstel === 1, String(voorstel));
  const watStaatEr = (await page.locator('[data-voorstel]').first().innerText()
    .catch(() => '')).replace(/\s+/g, ' ');
  // De keuzerij van het voorstel heeft zijn eigen marker. Eerst zocht
  // deze test op [data-voorstel] [data-keuze] — maar data-voorstel zit op
  // de titelregel en de knoppen zijn daar een broer van, dus vond hij
  // niets en slaagde "geen avondkeuze" omdat er helemaal niets stond.
  // Daarna zocht hij op [data-keuze] zonder meer, en toen telde hij de
  // alleen-vraag mee. Twee keer dezelfde fout: te ruim of te nauw kijken.
  const keuzes = await page.locator('[data-voorstel-keuzes] [data-keuze]')
    .evaluateAll(els => els.map(e => e.textContent.trim()));
  console.log(`  voorstel: ${watStaatEr.slice(0, 120)}`);
  console.log(`  keuzes  : ${JSON.stringify(keuzes)}`);
  // Eerst dát er keuzes staan. Zonder deze regel zou "geen avondkeuze"
  // ook slagen op een voorstel zonder enige keuze, en dan test de regel
  // eronder niets.
  ok('het voorstel heeft keuzes', keuzes.length >= 1, JSON.stringify(keuzes));
  ok('maar vanavond is geen keuze meer',
    !keuzes.some(k => /avond/i.test(k)), JSON.stringify(keuzes));
}

// ─────────────────────────────────────────────────────────────────
// 3 · Het focusconflict van haar 2027
// ─────────────────────────────────────────────────────────────────
console.log('\n████ Eén focus per blok ████\n');

{
  await page.addInitScript(() => {
    localStorage.removeItem('gc_focus');
    localStorage.setItem('gc_race_goals', JSON.stringify([
      { id: 'snel5', name: 'Snelle 5 km', distanceKm: 5, targetTimeSec: 30 * 60,
        date: '2027-09-11', type: 'TARGET', priority: 1, enabled: true, terrain: 'road' },
      { id: 'beren', name: 'Berenloop halve', distanceKm: 21.1,
        targetTimeSec: 140 * 60, date: '2027-11-13', type: 'TARGET', priority: 1,
        enabled: true, terrain: 'beach' },
    ]));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await klik('Lijn');
  await page.waitForTimeout(1000);
  await page.click('[data-lijn-races]');
  await page.waitForTimeout(900);
  // De conflictkaart staat met opzet buiten de binnenste "Racedoelen"-
  // uitklapper: hij hoort niet twee kliks diep. Deze test opent die
  // uitklapper dus juist níét, zodat de kaart eruit valt als hij ooit
  // terug naar binnen verhuist.

  const kaart = await page.locator('[data-focusconflict]').first()
    .innerText().catch(() => '');
  console.log(`  conflict: ${kaart.replace(/\s+/g, ' ').slice(0, 200)}`);
  ok('de app ziet dat deze twee doelen niet samen kunnen', !!kaart,
    'geen [data-focusconflict]');
  ok('en legt uit waardoor elke afstand begrensd wordt',
    /VO2max/.test(kaart) && /lactaatdrempel/.test(kaart), kaart.slice(0, 200));
  ok('met twee knoppen om te kiezen',
    await page.locator('[data-focuskeuze]').count() === 2,
    String(await page.locator('[data-focuskeuze]').count()));

  await page.click('[data-focuskeuze="DUUR"]');
  await page.waitForTimeout(900);
  const na = await page.evaluate(() => {
    let races = [];
    try { races = JSON.parse(localStorage.getItem('gc_race_goals') || '[]'); } catch {}
    return { focus: localStorage.getItem('gc_focus'),
      types: races.map(r => `${r.id}:${r.type}`) };
  });
  console.log(`  na keuze: ${JSON.stringify(na)}`);
  ok('de keuze wordt bewaard', na.focus === 'DUUR', String(na.focus));
  // Dit is de tand van de regel: de andere race wordt werkelijk een
  // checkpoint, zodat de opbouw niet meer naar twee kanten mikt.
  ok('en de 5 km wordt een checkpoint, geen doelrace',
    na.types.includes('snel5:CHECKPOINT'), JSON.stringify(na.types));
  ok('terwijl de halve het doel blijft',
    na.types.includes('beren:TARGET'), JSON.stringify(na.types));
  ok('het conflict is daarmee weg',
    await page.locator('[data-focusconflict]').count() === 0,
    String(await page.locator('[data-focusconflict]').count()));
  ok('en er staat welke focus nu geldt',
    await page.locator('[data-focus="DUUR"]').count() === 1,
    String(await page.locator('[data-focus="DUUR"]').count()));
}

ok('nergens een JS-fout', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
