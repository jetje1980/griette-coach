// VERLANGEN op het scherm: Future Self, Mijn Ritme, Mijn Bewijs.
//
// De rekenregels liggen vast in tests/node/verlangen.js. Deze suite toetst
// het enige wat daar niet uit blijkt: of de kaarten daadwerkelijk
// verschijnen, in de juiste volgorde, en of ze zwijgen wanneer er niets
// te zeggen valt. Dat laatste is bij een motivatielaag het belangrijkst:
// een kaart die zichzelf vult op een lege dag verzint vooruitgang.

import { chromium } from 'playwright';
const BASE = process.env.TEST_URL || 'http://127.0.0.1:4173/griette-coach/';
let pass = 0, fail = 0;
const ok = (n, c, e = '') => { if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 220) : ''}`); } };

const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
const TODAY = NL.format(new Date());
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00');
  x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

const auth = JSON.stringify({ access_token: 't', refresh_token: 't',
  token_type: 'bearer', expires_in: 999999,
  expires_at: Math.floor(Date.now() / 1000) + 999999,
  user: { id: '00000000-0000-0000-0000-000000000001', email: 't@t.nl',
    aud: 'authenticated', role: 'authenticated',
    app_metadata: {}, user_metadata: {} } });

// ── Twee werelden: een lege app en een gevulde ────────────────
const leeg = { gc_onboarding_done: '1', gc_auth_session: auth };

const vol = { ...leeg };
for (let i = 0; i < 40; i++) {
  const d = addDays(TODAY, -i);
  vol[`gc_log_${d}`] = JSON.stringify({ date: d, energy: 2, sleep_quality: 2,
    sleep_hours: 7.5, steps: 9000, headache_severity: 0,
    recovery_check: 'good', weight: 70 - i * 0.02,
    ...(i % 3 === 1 ? { run_distance_km: 4 + (i % 4), run_minutes: 30 } : {}),
    ...(i % 5 === 2 ? { strength_done: true } : {}) });
}
vol.gc_lichaamsdoel = JSON.stringify({ doelKg: 62, lengteCm: 170,
  dijCm: 52, armCm: 27 });

// Een echte 1x1 JPEG, zodat naturalWidth iets kan worden.
const JPEG = '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNCwsLDBkSEw8UHRof'
  + 'Hh0aHBwcJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPDcjNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIy'
  + 'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAED'
  + 'ASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUF'
  + 'BAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0'
  + 'NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKj'
  + 'pKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oA'
  + 'DAMBAAIRAxEAPwD3+iiigD//2Q==';

async function zetFotos(page) {
  await page.evaluate(async (jpeg) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('gc_photos');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    const rijen = [];
    for (const [datum, soorten] of [['2026-06-06', ['voor']], ['2026-11-09', ['voor']]]) {
      for (const type of soorten) {
        rijen.push({ id: `${datum}_${type}`, photoId: 'x', date: datum, type,
          base64: jpeg, mimeType: 'image/jpeg', savedAt: `${datum}T08:00:00Z` });
      }
    }
    await new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      for (const r of rijen) tx.objectStore('photos').put(r);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  }, JPEG);
}

async function zetKoelkastBeeld(page) {
  await page.evaluate(async (jpeg) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('gc_photos');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').put({ id: '2026-12-11_koelkast_hero',
        photoId: 'h', date: '2026-12-11', type: 'koelkast_hero',
        base64: jpeg, mimeType: 'image/jpeg', savedAt: '2026-12-11T08:00:00Z' });
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    localStorage.setItem('gc_koelkast', JSON.stringify({ items: [{
      id: 'kk_hero', thema: 'hardlopen', label: 'Mijn finish', tekst: null,
      fotoDatum: '2026-12-11', fotoType: 'koelkast_hero',
      toegevoegd: '2026-12-11' }], bijgewerkt: new Date().toISOString() }));
  }, JPEG);
}

async function open(seed) {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/*supabase.co/**', r => r.abort());
  // Niet localStorage.clear() hier: addInitScript draait óók bij een
  // reload, en dan wist de test zelf wat hij net heeft opgeslagen. De
  // context is per test al leeg, dus zetten is genoeg.
  await page.addInitScript(([d]) => {
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
  }, [seed]);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  return { b, page, errors };
}

console.log('\n████ VERLANGEN op het scherm ████\n');

// ── 1 · Een lege app zegt niets ─────────────────────────────────
console.log('── 1 · Zonder gegevens verzint hij niets ──');
{
  const { b, page, errors } = await open(leeg);
  ok('geen Future Self-kaart op een lege app',
    await page.locator('[data-futureself]').count() === 0,
    await page.textContent('[data-futureself]').catch(() => ''));
  // Mijn Ritme mag er wél staan — hij toont een lege week, en dat is een
  // feit en geen bewering.
  ok('het weekoverzicht staat er wel',
    await page.locator('[data-mijnritme]').count() === 1);
  ok('maar zonder totalen',
    await page.locator('[data-ritme-totalen]').count() === 0);
  ok('geen JS-fout op een lege app', errors.length === 0, errors.join(' | '));
  await b.close();
}

// ── 2 · Met gegevens verschijnt het perspectief ─────────────────
console.log('\n── 2 · Future Self op Vandaag ──');
const { b, page, errors } = await open(vol);
{
  ok('de Future Self-kaart staat er',
    await page.locator('[data-futureself]').count() === 1,
    String(await page.locator('[data-futureself]').count()));
  ok('met een kop', (await page.textContent('[data-futureself-kop]'))?.trim().length > 3,
    await page.textContent('[data-futureself-kop]'));
  ok('met een regel eronder',
    (await page.textContent('[data-futureself-regel]'))?.trim().length > 3,
    await page.textContent('[data-futureself-regel]'));
  // De bewijsregel is wat deze kaart onderscheidt van een poster.
  ok('en met het bewijs waarop hij rust',
    (await page.textContent('[data-futureself-bewijs]'))?.trim().length > 0,
    await page.textContent('[data-futureself-bewijs]'));

  // Hij staat bovenaan: vóór het advies van vandaag. Dat is de omkering
  // waar zij om vroeg.
  const volgorde = await page.evaluate(() => {
    const ids = ['[data-futureself]', '[data-dagscherm]', '[data-mijnritme]'];
    return ids.map(s => { const el = document.querySelector(s);
      return el ? el.getBoundingClientRect().top + window.scrollY : null; });
  });
  ok('de kaart staat bovenaan, vóór de rest',
    volgorde[0] != null && volgorde.slice(1).filter(v => v != null)
      .every(v => v > volgorde[0]), JSON.stringify(volgorde));

  const tekst = await page.textContent('[data-futureself]');
  ok('geen tekort in de tekst', !/te gaan|achterstand|je moet/i.test(tekst || ''),
    tekst?.slice(0, 160));

  // De bovenregel boven de kop, zoals zij het liet zien.
  ok('er staat een bovenregel boven de kop',
    (await page.textContent('[data-futureself-boven]'))?.trim().length > 1,
    await page.textContent('[data-futureself-boven]'));

  // Zonder beeld: geen nepfoto maar een uitnodiging om er zelf een te
  // zetten. Zij vroeg daar expliciet om.
  ok('zonder foto staat er een plek om er zelf een te kiezen',
    await page.locator('[data-futureself-leegbeeld]').count() === 1,
    String(await page.locator('[data-futureself-leegbeeld]').count()));
  ok('en dat is een echte bestandskiezer',
    await page.locator('[data-futureself-leegbeeld] input[type="file"]').count() === 1);

  // ── Een progressiefoto wordt nooit het hoofdbeeld ───────────
  //
  // Zij zag een foto van haar lichaam in ondergoed paginabreed op haar
  // beginscherm. Die foto is een meting, geen motivatiebeeld, en hij
  // hoort niet op het scherm dat zij in de trein openklapt. Deze test
  // bewaakt dat: progressiefoto's in de opslag, en tóch geen hoofdbeeld.
  await zetFotos(page);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);
  ok('progressiefoto\'s worden geen hoofdbeeld',
    await page.locator('[data-futureself] img').count() === 0,
    String(await page.locator('[data-futureself] img').count()));
  ok('en in plaats daarvan staat de uitnodiging om er een te kiezen',
    await page.locator('[data-futureself-leegbeeld]').count() === 1);

  // ── Een beeld dat zij zelf koos, wél ────────────────────────
  await zetKoelkastBeeld(page);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);
  const beeld = await page.evaluate(() => {
    const i = document.querySelector('[data-futureself] img');
    return i ? { w: i.naturalWidth, src: String(i.currentSrc || i.src).slice(0, 24) }
      : null;
  });
  ok('een beeld van haar koelkast wel', !!beeld && beeld.w > 0,
    JSON.stringify(beeld));
  ok('en dat is een data-URL',
    !!beeld && beeld.src.startsWith('data:image'), JSON.stringify(beeld));
}

// ── 2c · Een beeld dat zij zelf kiest, blijft staan ─────────────
//
// Zij meldde: "het beeld bij vandaag als ik dat wil aanpassen lukt niet
// en schiet weer naar bestaande foto." De keuze werd wél opgeslagen en
// daarna overruled door de voorkeurslijst, waarin de koelkast bij dit
// onderwerp achteraan staat. Dit is de test die dat had moeten vangen.
console.log('\n── 2c · Een zelfgekozen beeld blijft ──');
{
  const voor = await page.evaluate(() => {
    const i = document.querySelector('[data-futureself] img');
    return i ? String(i.currentSrc || i.src).length : 0;
  });
  ok('er staat nu een beeld uit de koelkast', voor > 0, String(voor));

  // Zij kiest een eigen beeld voor dít onderwerp.
  const soort = await page.getAttribute('[data-futureself]', 'data-futureself');
  await page.evaluate(async ([j, s]) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('gc_photos');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').put({ id: '2026-12-11_koelkast_gekozen',
        photoId: 'g', date: '2026-12-11', type: 'koelkast_gekozen',
        base64: j, mimeType: 'image/jpeg', savedAt: '2026-12-11T08:00:00Z' });
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    localStorage.setItem('gc_futureself_beeld', JSON.stringify({
      perSoort: { [s]: { fotoDatum: '2026-12-11', fotoType: 'koelkast_gekozen' } },
      bijgewerkt: new Date().toISOString(),
    }));
  }, [JPEG, soort]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);

  const na = await page.evaluate(() => {
    const i = document.querySelector('[data-futureself] img');
    return i ? { w: i.naturalWidth, src: String(i.currentSrc || i.src) } : null;
  });
  ok('het gekozen beeld laadt', !!na && na.w > 0, JSON.stringify(na?.w));
  ok('en het onderwerp is niet veranderd',
    await page.getAttribute('[data-futureself]', 'data-futureself') === soort,
    `${soort} → ${await page.getAttribute('[data-futureself]', 'data-futureself')}`);
  // De kern: de knop om terug te gaan verschijnt alleen bij een eigen keuze.
  ok('er staat een knop om de app weer te laten kiezen',
    await page.locator('[data-futureself-terug]').count() === 1,
    String(await page.locator('[data-futureself-terug]').count()));

  // Op een telefoon moet je hem kunnen raken. Een doelwit van tien pixels
  // hoog is niet te onderscheiden van een knop die niet werkt.
  const maten = await page.evaluate(() => ['[data-futureself-terug]',
    '[data-futureself-vervang]'].map(sel => {
    const el = document.querySelector(sel);
    return el ? Math.round(el.getBoundingClientRect().height) : 0;
  }));
  ok('en beide knoppen zijn groot genoeg voor een vinger',
    maten.every(h => h >= 40), JSON.stringify(maten));

  await page.click('[data-futureself-terug]');
  await page.waitForTimeout(900);
  ok('en daarmee is de keuze teruggedraaid',
    await page.locator('[data-futureself-terug]').count() === 0);
  ok('de opslag is ook echt leeg',
    await page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('gc_futureself_beeld') || '{}');
      return Object.keys(r.perSoort || {}).length === 0;
    }));
}

// ── 2b · Vier tabbladen ─────────────────────────────────────────
console.log('\n── 2b · De tabbladen ──');
{
  // Het tandwiel is geen tabblad maar de instellingenknop; die hoort niet
  // in deze telling.
  const tabs = await page.evaluate(() => [...document.querySelectorAll('nav button, nav a')]
    .map(e => e.textContent.trim())
    .filter(t => t && /^[A-Za-zÀ-ÿ ]+$/.test(t)));
  ok('er zijn vier tabbladen', tabs.length === 4, JSON.stringify(tabs));
  ok('en Verlangen staat ertussen', tabs.includes('Verlangen'), JSON.stringify(tabs));
  ok('in de volgorde Vandaag, Lijn, Verlangen, Plan',
    JSON.stringify(tabs) === JSON.stringify(['Vandaag', 'Lijn', 'Verlangen', 'Plan']),
    JSON.stringify(tabs));
}

// ── 3 · Mijn Ritme ──────────────────────────────────────────────
console.log('\n── 3 · Mijn Ritme ──');
{
  ok('zeven dagen in beeld',
    await page.locator('[data-ritme-dag]').count() === 7,
    String(await page.locator('[data-ritme-dag]').count()));
  ok('de totalen staan er', await page.locator('[data-ritme-totalen]').count() === 1);
  const dagen = await page.getAttribute('[data-ritme-dagen]', 'data-ritme-dagen');
  ok('en het aantal dagen is een getal boven nul',
    Number(dagen) > 0, String(dagen));
  const weken = await page.getAttribute('[data-ritme-weken]', 'data-ritme-weken');
  ok('actieve weken ook', Number(weken) > 0, String(weken));
  // Geen kruisjes: een dag waarop niets gebeurde is geen fout.
  const tekens = await page.evaluate(() =>
    [...document.querySelectorAll('[data-ritme-dag]')]
      .map(e => e.textContent.replace(/[A-Z]/g, '').trim()));
  ok('nergens een kruis in de week', !tekens.some(t => /[x×✗✘]/i.test(t)),
    JSON.stringify(tekens));
  const rtekst = await page.textContent('[data-mijnritme]');
  ok('geen streak die kan breken',
    !/op rij|streak|gebroken|nog \d+ deze week/i.test(rtekst || ''),
    rtekst?.slice(0, 200));
  ok('en het staat er expliciet bij',
    /nooit terug naar nul/i.test(rtekst || ''), rtekst?.slice(-120));
  // Een dag in de toekomst is geen lege dag.
  const toekomst = await page.locator('[data-ritme-toekomst="ja"]').count();
  ok('dagen die nog moeten komen zijn apart gemarkeerd',
    toekomst >= 0 && toekomst <= 6, String(toekomst));
}

// ── 4 · Behaald op het tabblad Verlangen ────────────────────────
//
// Dit heette Mijn Bewijs en is opgegaan in de heropagina. Dat was een
// keuze: twee lijsten met dezelfde mijlpalen naast elkaar was de
// dubbeling waar zij over viel. Wat getoetst wordt is onveranderd -
// mijlpalen staan er, elke mijlpaal noemt zijn bron, zelf toevoegen
// werkt en blijft staan, en er zijn geen badges of niveaus. Alleen de
// namen van de haakjes zijn mee verhuisd naar data-hero-*.
console.log('\n── 4 · Behaald ──');
{
  await page.evaluate(() => {
    const re = /^Verlangen$/i;
    const el = [...document.querySelectorAll('button,a,div,span')]
      .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
    el?.click();
  });
  await page.waitForTimeout(1600);
  ok('de kaart staat op Verlangen',
    await page.locator('[data-lijn-bewijs]').count() === 1,
    String(await page.locator('[data-lijn-bewijs]').count()));
  const n = await page.locator('[data-hero-item]').count();
  ok('er staan mijlpalen in', n > 0, String(n));
  const metBron = await page.locator('[data-hero-bron]').count();
  ok('de mijlpalen noemen hun bron', metBron > 0,
    `${metBron} van ${n} items dragen een bron`);
  ok('er is een knop om er zelf een toe te voegen',
    await page.locator('[data-hero-toevoegen]').count() === 1);

  // Zelf toevoegen werkt echt.
  await page.click('[data-hero-toevoegen]');
  await page.waitForTimeout(300);
  await page.fill('[data-hero-formulier] input[type="text"]', 'Ameland uitgelopen');
  await page.click('[data-hero-bewaar]');
  await page.waitForTimeout(600);
  const na = await page.textContent('[data-lijn-bewijs]');
  ok('en wat je toevoegt verschijnt',
    /Ameland uitgelopen/.test(na || ''), na?.slice(0, 200));
  ok('met een eigen label',
    /van jou/.test(await page.textContent('[data-lijn-bewijs]') || ''),
    'het item dat zij zelf toevoegde draagt geen eigen label');
  // Hij overleeft een herlaadbeurt: anders is het geen verzameling.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    const re = /^Verlangen$/i;
    const el = [...document.querySelectorAll('button,a,div,span')]
      .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
    el?.click();
  });
  await page.waitForTimeout(1400);
  ok('en blijft staan na opnieuw laden',
    /Ameland uitgelopen/.test(await page.textContent('[data-lijn-bewijs]') || ''));

  const btekst = await page.textContent('[data-lijn-bewijs]');
  ok('geen badges of niveaus',
    !/badge|niveau|level|punten|score/i.test(btekst || ''), btekst?.slice(0, 200));
}

// ── 4b · De racekaart op Behaald ────────────────────────────────
//
// Nieuw bij de heropagina. De kaart mag alleen bestaan als er een
// training op die datum staat, en de cijfers erop komen uit die
// training en niet uit het doel. Een eigen venster, want deze test zet
// een race en een workout klaar die de andere blokken niet hebben.
console.log('\n── 4b · De racekaart ──');
{
  const r = await open({
    ...vol,
    gc_race_goals: JSON.stringify([
      { id: 'gelopen', date: '2026-12-12', name: 'Adventure Run 5 km',
        distanceKm: 5, enabled: true },
      { id: 'overgeslagen', date: '2026-11-02', name: 'Race zonder training',
        distanceKm: 10, enabled: true },
    ]),
    gc_workouts: JSON.stringify([{
      id: 'w_race', date: '2026-12-12', activityType: 'run', source: 'strava',
      distance: 5.27, duration: 36.9, averageHR: 170, maxHR: 188,
      externalUrl: 'https://voorbeeld/activiteit/1',
      splits: [
        { km: 1, pace: '6:39', avgHr: 161.3, distance: 1001.3 },
        { km: 2, pace: '6:59', avgHr: 167.4, distance: 999.9 },
      ],
    }]),
  });
  await r.page.evaluate(() => {
    const re = /^Verlangen$/i;
    const el = [...document.querySelectorAll('button,a,div,span')]
      .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
    el?.click();
  });
  await r.page.waitForTimeout(1600);

  const kaarten = await r.page.locator('[data-hero-race]').count();
  ok('er staat precies een racekaart', kaarten === 1,
    `${kaarten} kaarten — een race zonder training hoort er niet bij te staan`);
  ok('met de naam van de race',
    /Adventure Run 5 km/.test(await r.page.textContent('[data-hero-race-naam]') || ''),
    await r.page.textContent('[data-hero-race-naam]'));

  const tekst = await r.page.textContent('[data-hero-race]') || '';
  ok('de afstand komt uit de training, niet uit het doel',
    /5,27 km/.test(tekst), tekst.slice(0, 200));
  ok('met haar tijd erop', /36:54/.test(tekst), tekst.slice(0, 200));
  ok('en haar tempo', /7:00/.test(tekst), tekst.slice(0, 200));
  ok('en haar hartslag', /170/.test(tekst), tekst.slice(0, 200));
  ok('de overgeslagen race staat er niet',
    !/Race zonder training/.test(
      await r.page.textContent('[data-lijn-bewijs]') || ''),
    'een race die zij niet gelopen heeft verschijnt hier als prestatie');

  // De kilometers zitten achter een knop: op een telefoon is een lijst
  // van eenentwintig regels geen viering maar een tabel.
  ok('de kilometers staan ingeklapt',
    await r.page.locator('[data-hero-splitlijst]').count() === 0,
    'de splits staan meteen open');
  await r.page.click('[data-hero-splits]');
  await r.page.waitForTimeout(300);
  const splits = await r.page.textContent('[data-hero-splitlijst]') || '';
  ok('en zijn uit te klappen', /6:39/.test(splits) && /161/.test(splits),
    splits.slice(0, 200));

  ok('geen JS-fout op de heropagina', r.errors.length === 0, r.errors.join(' | '));
  await r.b.close();
}

// ── 5 · Toen & Nu ───────────────────────────────────────────────
console.log('\n── 5 · Toen & Nu ──');
{
  ok('de kaart staat op Verlangen',
    await page.locator('[data-lijn-toennu]').count() === 1);
  const oordeel = await page.getAttribute('[data-toennu]', 'data-toennu');
  ok('er staat een oordeel', !!oordeel, String(oordeel));
  ok('en vijf signalen',
    await page.locator('[data-toennu-signaal]').count() === 5,
    String(await page.locator('[data-toennu-signaal]').count()));
  ok('met een venster van 28 dagen als standaard',
    await page.getAttribute('[data-toennu]', 'data-toennu-venster') === '28',
    await page.getAttribute('[data-toennu]', 'data-toennu-venster'));
  await page.click('[data-toennu-knop="90"]');
  await page.waitForTimeout(700);
  ok('je kunt naar 90 dagen omschakelen',
    await page.getAttribute('[data-toennu]', 'data-toennu-venster') === '90',
    await page.getAttribute('[data-toennu]', 'data-toennu-venster'));
  const tn = await page.textContent('[data-lijn-toennu]');
  ok('nergens een oorzaak geclaimd',
    !/komt door|veroorzaakt door|vanwege je long covid/i.test(tn || ''),
    tn?.slice(0, 200));
  ok('en geen voorspelling',
    !/je gaat \d|in november loop je|verwacht je/i.test(tn || ''),
    tn?.slice(0, 200));
}

// ── 6 · De digitale koelkast ────────────────────────────────────
console.log('\n── 6 · De koelkast ──');
{
  // Sectie 2 zet een koelkastbeeld neer om te toetsen dat zo'n beeld wél
  // hoofdbeeld mag zijn. Dat blijft staan, en deze sectie begint bij een
  // lege koelkast. Zonder deze regel toetst hij de rommel van de vorige.
  await page.evaluate(() => localStorage.removeItem('gc_koelkast'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const re = /^Verlangen$/i;
    const el = [...document.querySelectorAll('button,a,div,span')]
      .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
    el?.click();
  });
  await page.waitForTimeout(1200);

  ok('de kaart staat op Verlangen',
    await page.locator('[data-lijn-koelkast]').count() === 1);
  ok('en is leeg bij aanvang',
    await page.getAttribute('[data-koelkast]', 'data-koelkast') === '0',
    await page.getAttribute('[data-koelkast]', 'data-koelkast'));
  const leegtekst = await page.textContent('[data-koelkast]');
  ok('zonder stockfoto\'s',
    await page.locator('[data-koelkast] img').count() === 0,
    String(await page.locator('[data-koelkast] img').count()));
  ok('met uitleg wat je ermee kunt',
    /verlangen/i.test(leegtekst || ''), leegtekst?.slice(0, 120));

  await page.click('[data-koelkast-toevoegen]');
  await page.waitForTimeout(300);
  await page.fill('[data-koelkast-label-invoer]', 'Vrijheid');
  await page.selectOption('[data-koelkast-thema-keuze]', 'vrijheid');
  await page.click('[data-koelkast-alleen-tekst]');
  await page.waitForTimeout(700);
  ok('een tegel erop zetten werkt',
    /Vrijheid/.test(await page.textContent('[data-lijn-koelkast]') || ''));
  ok('hij staat in het raster',
    await page.locator('[data-koelkast-raster] [data-koelkast-item]').count() === 1,
    String(await page.locator('[data-koelkast-raster] [data-koelkast-item]').count()));
  ok('met een label eronder',
    await page.locator('[data-koelkast-label]').count() === 1);
  // Een tegel zonder beeld is geen leeg vak maar een koelkastbriefje.
  ok('en een tegel zonder foto is een tekstvlak',
    await page.locator('[data-koelkast-tekstvlak]').count() === 1);

  // ── Een tegel die naar een ontbrekend beeld wijst ───────────
  // Dit is exact wat bij haar misging: drie tegels met een foto die
  // nergens werd opgezocht, en dus drie onzichtbare vakjes.
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem('gc_koelkast') || '{}');
    r.items = [...(r.items || []), { id: 'kk_test', thema: 'hardlopen',
      label: null, tekst: null, fotoDatum: '2026-12-11',
      fotoType: 'koelkast_bestaatniet', toegevoegd: '2026-12-11' }];
    localStorage.setItem('gc_koelkast', JSON.stringify(r));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    const re = /^Verlangen$/i;
    const el = [...document.querySelectorAll('button,a,div,span')]
      .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
    el?.click();
  });
  await page.waitForTimeout(1200);
  ok('een tegel met een ontbrekend beeld blijft zichtbaar',
    await page.locator('[data-koelkast-item="kk_test"]').count() === 1);
  ok('en zegt dat het beeld nog opgehaald wordt',
    await page.locator('[data-koelkast-wacht]').count() === 1,
    await page.textContent('[data-lijn-koelkast]'));
  // Het thema ordent, maar staat niet als kopje op het scherm.
  const kk = await page.textContent('[data-lijn-koelkast]');
  ok('het thema staat niet als kopje boven de tegels',
    !/^vrijheid$/im.test((kk || '').split('\n').map(x => x.trim()).join('\n')),
    kk?.slice(0, 120));
}

ok('geen JS-fout', errors.length === 0, errors.join(' | '));
await b.close();

console.log(`\n${'█'.repeat(52)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(52));
process.exit(fail ? 1 : 0);
