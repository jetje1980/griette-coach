// Browsersuite: de omstandigheden van een training, in het echte scherm.
//
// Dit is het soort test dat eerder ontbrak: niet "de functie geeft het juiste
// object terug", maar "zij komt binnen, ziet het, en kan het invullen".
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:4173/griette-coach/';
let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 300) : ''}`); }
};
const S = (t) => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 54 - t.length))}`);

const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
// Dezelfde kalenderdag als de app: die rekent alles in Europe/Amsterdam.
// toISOString() geeft de UTC-datum en dat is 's avonds al de vorige dag —
// precies de fout waarvoor datetime.js bestaat, en die ik hier zelf maakte.
const TODAY = NL.format(new Date());
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10); };

function runWalk(date, runPace, hr) {
  const laps = [];
  for (let i = 0; i < 4; i++) {
    laps.push({ distance: (5 / runPace) * 1000, moving_time: 300,
      average_heartrate: hr, average_cadence: 80 });
    if (i < 3) laps.push({ distance: (2 / 11.5) * 1000, moving_time: 120,
      average_heartrate: hr - 18, average_cadence: 55 });
  }
  const km = laps.reduce((s, l) => s + l.distance, 0) / 1000;
  return { id: `w_${date}`, date, activityType: 'run', source: 'strava',
    distance: +km.toFixed(2), duration: 26, averageHR: hr, laps, confirmedByUser: true };
}

function seed() {
  const runs = [];
  for (let i = 0; i < 4; i++) runs.push(runWalk(addDays(TODAY, -56 + i * 4), 8.0, 130));
  for (let i = 0; i < 4; i++) runs.push(runWalk(addDays(TODAY, -16 + i * 4), 8.7, 130));
  const s = {
    gc_workouts: JSON.stringify([...runs].reverse()),
    gc_hr_settings: JSON.stringify({ easyLow: 129, easyHigh: 132, released: 154, vt1: 132, vt2: 156 }),
    gc_onboarding_done:'1',gc_auth_session: JSON.stringify({
      access_token: 'test', refresh_token: 'test', token_type: 'bearer',
      expires_in: 999999, expires_at: Math.floor(Date.now() / 1000) + 999999,
      user: { id: '00000000-0000-0000-0000-000000000001', email: 'test@test.nl',
        aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} },
    }),
  };
  for (let i = 0; i < 70; i++) {
    const d = addDays(TODAY, -i);
    const log = { date: d, energy: 2, sleep_quality: 2, sleep_hours: 7.3, steps: 7800,
      headache_severity: 0, recovery_check: 'good', weight: 71.2 };
    if ([58, 30, 2].includes(i)) log.menstruation_start = true;
    s[`gc_log_${d}`] = JSON.stringify(log);
  }
  return s;
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
// Het netwerk naar Supabase bestaat hier niet; de app moet daar tegen kunnen.
await page.route('**/*supabase.co/**', r => r.abort());

const data = seed();
await page.addInitScript(([d]) => {
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
}, [data]);

console.log('\n████ Omstandigheden in het scherm ████');

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

S('0 · De app komt op');
{
  const tekst = await page.evaluate(() => document.body.innerText);
  ok('geen inlogpoort', !/wachtwoord|inloggen/i.test(tekst.slice(0, 400)), tekst.slice(0, 160));
  ok('geen JS-fout', errors.length === 0, errors.join(' | '));

}

const klik = async t => page.evaluate(x => {
  const re = new RegExp(`^${x}$`, 'i');
  for (const el of document.querySelectorAll('.os-nav-item, button, [role=tab]')) {
    if (re.test((el.textContent || '').trim())) { el.click(); return true; }
  }
  return false;
}, t);

// ── Wat deze suite nog toetst, en wat eruit ging ────────────────
//
// Dit bestand toetste het economieblok mét zijn navraaggesprek: een
// lezing met een niveau, het aantal vergelijkbare sessies, en een blok
// dat doorvroeg naar de omstandigheden ("droeg je die dag een andere
// hartslagmeter?").
//
// Dat zat in ProgressieScreen, dat helemaal uit terugkijkende analyses
// bestond en op haar verzoek weg is: zij vroeg om een app die vooruit
// kijkt, niet om een boekhouder.
//
// Het getal zelf is gebleven — het is haar kernmaat, zonder dit is
// "sneller worden bij een lagere hartslag" niet te volgen — en staat nu
// één keer, op Lijn. De waarschuwing over omstandigheden is daar één
// regel in de toelichting in plaats van een eigen gesprek. Dat is een
// besluit; het navraagblok komt niet terug.

S('1 · De economie staat er, één keer, op Lijn');
{
  await klik('Lijn');
  await page.waitForTimeout(1000);
  ok('het economieblok staat op Lijn',
    await page.locator('[data-economie]').count() === 1,
    String(await page.locator('[data-economie]').count()));

  const tekst = await page.locator('[data-economie]').first().innerText().catch(() => '');
  console.log(`      ${tekst.replace(/\s+/g, ' ').slice(0, 130)}`);
  ok('met de waarschuwing over omstandigheden erin',
    /zand|hitte|luteale/i.test(tekst), tekst.replace(/\s+/g, ' ').slice(0, 160));
  ok('en met het aantal sessies waar het op rust',
    /\d+ sessies/.test(tekst), tekst.replace(/\s+/g, ' ').slice(0, 160));
}

S('2 · Het navraaggesprek is weg, en dat hoort zo');
{
  ok('geen navraagblok meer',
    await page.locator('[data-economie-navraag]').count() === 0,
    String(await page.locator('[data-economie-navraag]').count()));
  ok('en geen tweede economieblok ergens anders',
    await page.locator('[data-economie]').count() === 1,
    String(await page.locator('[data-economie]').count()));
}

ok('geen JS-fout', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
