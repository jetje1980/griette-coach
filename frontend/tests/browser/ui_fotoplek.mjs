// Waar voert zij haar foto's in?
//
// Zij vroeg dit twee keer achter elkaar — "waar kan ik elke dag mn foto's
// invoeren van mn 8 min challenge?" en "en de wekelijkse meet- en
// progressiefoto's? waar voer ik die in?" — en beide keren was het
// antwoord onvindbaar of onbestaand:
//
//   · de dagelijkse invoer zat op Lijn, achter een uitklapper;
//   · de wekelijkse invoer bestond helemaal niet. Eén component in de hele
//     app kon een foto opslaan, en dat was de dagelijkse.
//
// Deze suite legt vast dat beide plekken er zijn en blijven, en dat een
// leeg fotoscherm zegt waarom het leeg is in plaats van alleen leeg te
// zijn.

import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:4173/griette-coach/';
let pass = 0, fail = 0;
const ok = (n, c, e = '') => { if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 220) : ''}`); } };

const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
const TODAY = NL.format(new Date());
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00');
  x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

const seed = { gc_onboarding_done: '1',
  gc_auth_session: JSON.stringify({ access_token: 't', refresh_token: 't',
    token_type: 'bearer', expires_in: 999999,
    expires_at: Math.floor(Date.now() / 1000) + 999999,
    user: { id: '00000000-0000-0000-0000-000000000001', email: 't@t.nl',
      aud: 'authenticated', role: 'authenticated',
      app_metadata: {}, user_metadata: {} } }) };
for (let i = 0; i < 10; i++) {
  const d = addDays(TODAY, -i);
  seed[`gc_log_${d}`] = JSON.stringify({ date: d, energy: 2, sleep_quality: 2,
    sleep_hours: 7.5, steps: 8000, headache_severity: 0, recovery_check: 'good' });
}

// Een echte 1x1 JPEG; het scherm moet hem als afbeelding kunnen tonen.
const JPEG = '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNCwsLDBkSEw8UHRof'
  + 'Hh0aHBwcJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPDcjNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIy'
  + 'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAED'
  + 'ASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUF'
  + 'BAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0'
  + 'NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKj'
  + 'pKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oA'
  + 'DAMBAAIRAxEAPwD3+iiigD//2Q==';

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await b.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
// Geen cloud in deze test: dat is juist het geval waarin het eerder stil
// misging.
await page.route('**/*supabase.co/**', r => r.abort());
await page.addInitScript(([d]) => {
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
}, [seed]);

console.log('\n████ Waar voert zij haar foto\'s in ████\n');
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);

const klik = async t => page.evaluate(x => {
  const re = new RegExp(`^${x}$`, 'i');
  const el = [...document.querySelectorAll('button,a,div,span')]
    .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
  el?.click(); return !!el;
}, t);

// ── 1 · De dagelijkse foto staat op Vandaag ──────────────────
console.log('── 1 · De dagelijkse foto, op het scherm van vandaag ──');
ok('de kaart "Foto van vandaag" staat op Vandaag',
  await page.locator('[data-dagfotokaart]').count() === 1,
  String(await page.locator('[data-dagfotokaart]').count()));
ok('met twee plekken, allebei zichtbaar',
  await page.locator('[data-dagfotokaart] [data-dagfoto]').count() === 2,
  String(await page.locator('[data-dagfotokaart] [data-dagfoto]').count()));
ok('en niet achter een uitklapper',
  await page.locator('[data-dagfotokaart] [data-dagfoto]').first().isVisible());
// Geen teller: de hele 75-dagenkaart is met opzet van Vandaag weg.
const dagtekst = await page.textContent('[data-dagfotokaart]');
ok('zonder teller of achterstand op Vandaag',
  !/van 75|\d+ van \d+/.test(dagtekst || ''), dagtekst?.slice(0, 120));

// ── 1b · En een gemaakte dagfoto is ook te zien ─────────────
// Een vinkje is geen foto. Zij meldde dat er op Vandaag niets te zien
// was, en dat klopte: deze kaart toonde alleen een ✓.
await page.evaluate(async (jpeg) => {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('gc_photos');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const vandaag = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await new Promise((res, rej) => {
    const tx = db.transaction('photos', 'readwrite');
    tx.objectStore('photos').put({ id: `${vandaag}_dag`, photoId: 'y',
      date: vandaag, type: 'dag', base64: jpeg, mimeType: 'image/jpeg',
      savedAt: `${vandaag}T08:00:00Z` });
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}, JPEG);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const dagbeeld = await page.evaluate(() => {
  const i = document.querySelector('[data-dagfotokaart] img[data-dagfoto-beeld]');
  return i ? { w: i.naturalWidth, src: String(i.currentSrc || i.src).slice(0, 24) } : null;
});
ok('de foto van vandaag is zichtbaar op Vandaag',
  !!dagbeeld && dagbeeld.w > 0, JSON.stringify(dagbeeld));
ok('en het is een data-URL',
  !!dagbeeld && dagbeeld.src.startsWith('data:image'), JSON.stringify(dagbeeld));

// ── 2 · De wekelijkse progressiefoto's staan op Lijn ─────────
console.log('\n── 2 · De wekelijkse progressiefoto\'s ──');
await klik('Lijn'); await page.waitForTimeout(1600);
ok('er is een invoerplek voor de wekelijkse foto\'s',
  await page.locator('[data-weekfotos]').count() >= 1,
  String(await page.locator('[data-weekfotos]').count()));
const aanzichten = await page.locator('[data-weekfotos]').first()
  .locator('[data-weekfoto]').count();
ok('met de vier aanzichten', aanzichten === 4, String(aanzichten));
for (const t of ['voor', 'zij', 'achter', 'gezicht']) {
  ok(`  aanzicht ${t} heeft een eigen plek`,
    await page.locator(`[data-weekfoto="${t}"]`).count() >= 1);
}

// ── 3 · Een leeg fotoscherm zegt waarom ──────────────────────
console.log('\n── 3 · Leeg is niet hetzelfde als stuk ──');
ok('de lege fotokaart staat er',
  await page.locator('[data-paneel-fotos-leeg]').count() === 1,
  String(await page.locator('[data-paneel-fotos-leeg]').count()));
const reden = await page.getAttribute('[data-fotostatus]', 'data-fotostatus')
  .catch(() => null);
ok('en noemt een reden', !!reden && reden !== 'ok', String(reden));
ok('met een knop om het opnieuw te proberen',
  await page.locator('[data-fotostatus-opnieuw]').count() === 1);

// ── 4 · Staan er wél foto's, dan toont hij de vergelijking ───
console.log('\n── 4 · Met foto\'s erin verschijnt toen en nu ──');
await page.evaluate(async (jpeg) => {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('gc_photos');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const rijen = [];
  for (const [datum, soorten] of [
    ['2026-06-06', ['voor', 'zij']],
    ['2026-11-09', ['voor', 'zij']],
  ]) for (const type of soorten) {
    rijen.push({ id: `${datum}_${type}`, photoId: 'x', date: datum, type,
      base64: jpeg, mimeType: 'image/jpeg', savedAt: `${datum}T08:00:00Z` });
  }
  await new Promise((res, rej) => {
    const tx = db.transaction('photos', 'readwrite');
    for (const r of rijen) tx.objectStore('photos').put(r);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}, JPEG);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1600);
await klik('Lijn'); await page.waitForTimeout(1800);

ok('de vergelijkingskaart staat er nu',
  await page.locator('[data-paneel-fotos]').count() === 1,
  String(await page.locator('[data-paneel-fotos]').count()));
ok('met twee afbeeldingselementen',
  await page.locator('[data-paneel-fotos] img').count() === 2,
  String(await page.locator('[data-paneel-fotos] img').count()));
// ── En of er ook echt een plaatje in zit ─────────────────────
// Hier stond alleen de telling hierboven, en die keurde maandenlang een
// scherm goed waarop geen enkele foto zichtbaar was: de <img> stond er
// wel, maar met de kale base64 als src. Dat is voor de browser een
// bestandsnaam, geen afbeelding — hij zoekt het bestand, vindt niets, en
// toont een leeg vakje zonder foutmelding.
// naturalWidth is nul zolang er niets geladen is. Dit is het verschil
// tussen "de kaart staat er" en "je ziet je foto".
await page.waitForTimeout(800);
const geladen = await page.evaluate(() =>
  [...document.querySelectorAll('[data-paneel-fotos] img')]
    .map(i => ({ w: i.naturalWidth, src: String(i.currentSrc || i.src).slice(0, 24) })));
ok('en die afbeeldingen zijn echt geladen',
  geladen.length === 2 && geladen.every(g => g.w > 0),
  JSON.stringify(geladen));
ok('de bron is een data-URL en geen kale base64',
  geladen.every(g => g.src.startsWith('data:image')), JSON.stringify(geladen));
ok('en de lege kaart is weg',
  await page.locator('[data-paneel-fotos-leeg]').count() === 0);
ok('de invoerplek blijft bestaan naast de vergelijking',
  await page.locator('[data-paneel-fotos] [data-weekfotos]').count() === 1);
const beide = await page.textContent('[data-paneel-fotos]');
ok('en de kaart noemt beide datums',
  /2026-06-06/.test(beide || '') && /2026-11-09/.test(beide || ''),
  beide?.slice(0, 120));

ok('geen JS-fout', errors.length === 0, errors.join(' | '));

console.log(`\n${'█'.repeat(52)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(52));
await b.close();
process.exit(fail ? 1 : 0);
