// Staat haar dagelijkse invoer op Vandaag, en nergens anders meer?
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE TEST BESTAAT
//
// Zij vroeg twee keer waar zij haar slaap kwijt kon, en vond het niet.
// Het stond op Lijn, onder een subtabblad, op het scherm voor de lange
// lijn. Dat is de verkeerde plek voor wat je elke ochtend invult.
//
// Het is verhuisd naar Vandaag. Deze test bewaakt beide helften van die
// verhuizing, want alleen de helft doen is erger dan niets:
//
//   · staat het op Vandaag en schrijft het naar de juiste dag;
//   · staat het níét meer op Lijn — anders zijn er twee plekken voor
//     hetzelfde veld, en dat is precies waar zij over viel.
//
// En één ding dat geen veld is maar wel telt: de kaart staat
// dichtgeklapt. Een goede dag hoort geen vragenlijst te zijn.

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

const seed = {
  gc_onboarding_done: '1',
  gc_auth_session: JSON.stringify({ access_token: 't', refresh_token: 't',
    token_type: 'bearer', expires_in: 999999,
    expires_at: Math.floor(Date.now() / 1000) + 999999,
    user: { id: '00000000-0000-0000-0000-000000000001', email: 't@t.nl',
      aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } }),
};

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
await p.route('**/*supabase.co/**', r => r.abort());
await p.addInitScript(([d]) => {
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
}, [seed]);
await p.goto(BASE, { waitUntil: 'networkidle' });
await p.waitForTimeout(1800);

console.log('\n████ De dagvelden op Vandaag ████\n');

const lees = async () => p.evaluate((d) => {
  try { return JSON.parse(localStorage.getItem(`gc_log_${d}`) || '{}'); }
  catch { return {}; }
}, TODAY);

// ── 1 · De kaart staat er, dicht ────────────────────────────────
console.log('── 1 · Dicht tot je hem opent ──');
{
  ok('de kaart staat op Vandaag',
    await p.locator('[data-dagherstel]').count() === 1,
    String(await p.locator('[data-dagherstel]').count()));
  ok('en staat dichtgeklapt',
    await p.getAttribute('[data-dagherstel]', 'data-dagherstel') === 'dicht',
    await p.getAttribute('[data-dagherstel]', 'data-dagherstel'));
  ok('de velden zijn dus nog niet zichtbaar',
    await p.locator('[data-dagherstel-velden]').count() === 0,
    'de vragenlijst staat meteen open');
  // Niets ingevuld: dan zegt de regel wat je er kwijt kunt, en niet wat
  // je bent vergeten.
  const regel = (await p.textContent('[data-dagherstel-regel]') || '').trim();
  ok('de regel nodigt uit zonder te verwijten',
    /slaap, energie en klachten/.test(regel)
      && !/mist|vergeten|nog niet|ontbreek/i.test(regel), regel);
}

// ── 2 · Invullen landt op de goede dag ──────────────────────────
console.log('\n── 2 · Wat je invult, komt aan ──');
{
  await p.click('[data-dagherstel-knop]');
  await p.waitForTimeout(500);
  ok('de velden staan er na openklappen',
    await p.locator('[data-dagherstel-velden]').count() === 1);

  await p.click('[data-slaapuren="7"]');
  await p.waitForTimeout(500);
  await p.click('[data-slaapkwaliteit="2"]');
  await p.waitForTimeout(500);
  await p.click('[data-energie="1"]');
  await p.waitForTimeout(600);

  const log = await lees();
  ok('de slaapuren staan in het dagboek', log.sleep_hours === 7,
    JSON.stringify(log.sleep_hours));
  ok('de slaapkwaliteit ook', log.sleep_quality === 2,
    JSON.stringify(log.sleep_quality));
  ok('en de energie', log.energy === 1, JSON.stringify(log.energy));

  const regel = (await p.textContent('[data-dagherstel-regel]') || '').trim();
  ok('de samenvattingsregel toont wat er staat',
    /7 uur geslapen/.test(regel) && /goed/.test(regel), regel);
}

// ── 3 · De oorzaakvraag komt pas bij een klacht ─────────────────
console.log('\n── 3 · Niet vragen wat er niet is ──');
{
  ok('zonder klacht geen oorzaakvraag',
    await p.locator('[data-dagoorzaak]').count() === 0,
    `${await p.locator('[data-dagoorzaak]').count()} oorzaakknoppen bij nul klachten`);

  await p.click('[data-klacht="symptom_headache"]');
  await p.waitForTimeout(700);
  const log = await lees();
  ok('de klacht wordt bewaard', log.symptom_headache === true,
    JSON.stringify(log.symptom_headache));
  ok('en dan verschijnt de oorzaakvraag wel',
    await p.locator('[data-dagoorzaak]').count() >= 6,
    String(await p.locator('[data-dagoorzaak]').count()));

  await p.click('[data-dagoorzaak="migraine"]');
  await p.waitForTimeout(600);
  const na = await lees();
  ok('en haar lezing wordt bewaard',
    (na.feeling_causes || []).includes('migraine'),
    JSON.stringify(na.feeling_causes));
}

// ── 4 · Niet meer op Lijn ───────────────────────────────────────
console.log('\n── 4 · Eén plek per vraag ──');
{
  await p.locator('text=Lijn').first().click();
  await p.waitForTimeout(900);
  await p.locator('[data-lijn-metingen]').click();
  await p.waitForTimeout(900);

  const herstel = p.locator('[data-subtab="herstel"]');
  await herstel.click();
  await p.waitForTimeout(800);
  ok('de klachtenknoppen staan niet meer op Lijn',
    await p.locator('[data-klacht]').count() === 0,
    `${await p.locator('[data-klacht]').count()} klachtknoppen op Lijn`);
  ok('en Lijn wijst naar Vandaag',
    await p.locator('[data-naar-vandaag]').count() >= 1,
    'er staat geen verwijzing, dus je raakt ze gewoon kwijt');

  // De dagelijkse check-in staat onder de subtab Body, niet onder een
  // eigen naam. Hier stond "if (await checkin.count())" op een subtab
  // die niet bestaat, en dan slaat de controle zichzelf stil over -
  // dezelfde fout als een testronde die "alles groen" meldt terwijl er
  // niets gedraaid is.
  const body = p.locator('[data-subtab="body"]');
  ok('de subtab Body is te vinden', await body.count() === 1,
    String(await body.count()));
  await body.click();
  await p.waitForTimeout(900);
  ok('de slaapuren staan niet meer op Lijn',
    await p.locator('[data-slaapuren]').count() === 0,
    `${await p.locator('[data-slaapuren]').count()} slaapknoppen op Lijn`);
  ok('en ook hier staat de verwijzing naar Vandaag',
    await p.locator('[data-naar-vandaag]').count() >= 1,
    'je raakt je slaapinvoer kwijt zonder te weten waarheen');
}

ok('geen JS-fout', errors.length === 0, errors.join(' | '));

console.log(`\n${'█'.repeat(52)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(52));
await b.close();
process.exit(fail ? 1 : 0);
