// De krachtdag op het Plan-scherm: oefeningen die er zijn, en eerlijk
// over waar ze vandaan komen.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Zij vroeg de core-oefeningen uit de WhatsApp van Cathelijne en uit
// TrainingPeaks aan het plan toe te voegen. In geen van beide stonden
// ze: elke Strength-rij in de exports heeft een lege omschrijving, en
// de 29 bijlagen zijn uit de WhatsApp-export gestript. De oefeningen
// komen uit de oefenbibliotheek van haar eigen trainingsregister,
// samengesteld uit haar historie bij Cathelijne tussen 2022 en 2024.
//
// Dat verschil is het hele punt van deze suite. Een lijst oefeningen
// die eruitziet als een voorschrift terwijl niemand hem heeft
// voorgeschreven is precies wat deze app niet mag doen. Dus wordt hier
// niet alleen gecontroleerd dát de oefeningen op het scherm staan, maar
// ook dat de zin "voor de krachttrainingen staan er geen oefeningen in
// het schema" blijft staan, en dat erbij staat dat dit uit haar eigen
// geschiedenis komt.
//
// Het Plan-scherm had tot nu toe helemaal geen browsertest. Dat is hoe
// dit gat kon bestaan.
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

const PLAN = {
  bron: 'test', bronperiode: { van: TODAY, tot: addDays(TODAY, 6) },
  items: [
    { datum: TODAY, titel: 'Core & flexibiliteit', soort: 'Strength',
      uren: null, meters: null, tekst: null },
    { datum: addDays(TODAY, 1), titel: 'Duur rustig', soort: 'Run',
      uren: 0.6167, meters: 4934, tekst: null },
    { datum: addDays(TODAY, 2), titel: 'Kracht- & coretraining', soort: 'Strength',
      uren: null, meters: null, tekst: null },
  ],
};
const KRACHT = {
  herkomst: 'voorstel op basis van Cathelijne',
  waarschuwing: 'Geen origineel Science2Move-voorschrift.',
  regels: [
    { regel: 'Op tijd maximaal 60 seconden, op herhaling maximaal 20, en alles twee keer.',
      wie: 'Cathelijne', wanneer: '2022-11-22' },
    { regel: 'Belast beide kanten gelijk. Begin bij je moeilijke kant.',
      wie: 'Cathelijne', wanneer: '2022-11-21' },
  ],
  koppeling: { 'Core & flexibiliteit': 'A', 'Kracht- & coretraining': 'B' },
  blokken: {
    A: { titel: 'Core, mobiliteit en stabiliteit', oefeningen: [
      { naam: 'Dead bug', historisch: 'Opbouwen tot 15 per kant',
        start: '1 x 5 per kant', let_op: 'Neutrale rug, uitademen',
        bron: ['2022-11-26'] },
      { naam: 'Zijplank op knie', historisch: '2 sets; maximaal 60 sec',
        start: '1 x 10 sec per kant', let_op: 'Adem door', bron: ['2022-11-26'] },
    ] },
    B: { titel: 'Kracht en core', oefeningen: [
      { naam: 'Reverse lunge', historisch: 'Maximaal 20',
        start: '1 x 5 per kant, zonder gewicht', bron: ['2023-09-18'] },
    ] },
    later: { titel: 'Alleen bij passende belastbaarheid', oefeningen: [
      { naam: 'Squat jump / hops', start: 'Pas na passende belastbaarheid',
        bron: ['2024-08-11'] },
    ] },
  },
};

const seed = {
  gc_onboarding_done: '1',
  gc_s2m_plan: JSON.stringify(PLAN),
  gc_s2m_kracht: JSON.stringify(KRACHT),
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

console.log('\n████ De krachtdag op het Plan-scherm ████\n');
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

const klik = async t => page.evaluate(x => {
  const re = new RegExp(`^${x}$`, 'i');
  const el = [...document.querySelectorAll('button, a, div, span')]
    .find(e => re.test(e.textContent.trim()) && e.offsetHeight > 0);
  el?.click(); return !!el;
}, t);
await klik('Plan');
await page.waitForTimeout(1200);

S('1 · De dag staat er, en staat open');

// De kaart van vandaag klapt vanzelf open — dat doet het scherm zo, en
// dat hoort ook: zij opent de app om te zien wat ze vandaag doet.
const kaart = page.locator(`[data-plandag="${TODAY}"]`);
ok('de krachtdag van vandaag staat op het scherm',
  await kaart.count() > 0, TODAY);
ok('en hij is als krachttraining gemarkeerd',
  await kaart.getAttribute('data-plansoort') === 'Strength',
  await kaart.getAttribute('data-plansoort'));

S('2 · De oefeningen, met hun startvariant');

const blok = page.locator('[data-plankracht]');
ok('het krachtblok staat meteen open', await blok.count() > 0);
ok('en het is blok A', await blok.first().getAttribute('data-plankracht') === 'A',
  await blok.first().getAttribute('data-plankracht'));

const tekst = (await page.locator(`[data-plandag="${TODAY}"]`).textContent() || '')
  .replace(/\s+/g, ' ');
ok('Dead bug staat erbij', /Dead bug/.test(tekst));
ok('Zijplank op knie staat erbij', /Zijplank op knie/.test(tekst));

// Het historische aantal is waar zij vóór long covid stond; de
// startvariant is waar ze nu begint. Allebei zichtbaar, niet verward.
ok('de startvariant staat erbij', /begin met 1 x 5 per kant/.test(tekst), tekst.slice(0, 300));
ok('en het historische aantal staat er apart bij',
  /Vroeger: Opbouwen tot 15 per kant/.test(tekst));
ok('het aandachtspunt staat erbij', /Neutrale rug, uitademen/.test(tekst));
ok('er staan twee oefeningen en niet meer',
  await page.locator('[data-plankracht-oefening]').count() === 2,
  String(await page.locator('[data-plankracht-oefening]').count()));

S('3 · Eerlijk over de herkomst');

// Dit is de kern. De oefeningen zijn geen Science2Move-voorschrift en
// het scherm hoort dat allebei te zeggen: de oude regel blijft staan,
// en er staat bij waar deze lijst wél vandaan komt.
ok('de regel dat het schema geen oefeningen geeft blijft staan',
  /geen oefeningen in het schema/.test(tekst), tekst.slice(0, 400));
ok('en erbij staat dat deze uit haar eigen oefeningen bij Cathelijne komen',
  /uit je eigen oefeningen bij Cathelijne, niet uit Science2Move/i.test(tekst));
ok('de regels van Cathelijne staan eronder',
  /maximaal 60 seconden/.test(tekst) && /moeilijke kant/.test(tekst));
ok('het later-blok staat niet als dagopdracht op het scherm',
  !/Squat jump/.test(tekst), tekst.slice(0, 400));

S('4 · De tweede krachtdag krijgt blok B');

// Een andere dag moet nog opengeklikt worden, en krijgt het andere
// blok. Zouden beide titels op hetzelfde blok uitkomen, dan deed de
// koppeling niets.
await page.locator(`[data-plandag="${addDays(TODAY, 2)}"] div`).first().click();
await page.waitForTimeout(500);
const bTekst = (await page.locator(`[data-plandag="${addDays(TODAY, 2)}"]`)
  .textContent() || '').replace(/\s+/g, ' ');
ok('de tweede krachtdag opent op blok B',
  await page.locator(`[data-plandag="${addDays(TODAY, 2)}"] [data-plankracht]`)
    .getAttribute('data-plankracht') === 'B');
ok('en toont Reverse lunge', /Reverse lunge/.test(bTekst), bTekst.slice(0, 250));
ok('en niet de oefeningen van blok A', !/Dead bug/.test(bTekst));

S('5 · Een loopdag krijgt niets');

await page.locator(`[data-plandag="${addDays(TODAY, 1)}"] div`).first().click();
await page.waitForTimeout(400);
const loopTekst = (await page.locator(`[data-plandag="${addDays(TODAY, 1)}"]`)
  .textContent() || '').replace(/\s+/g, ' ');
ok('op de duurloop staan geen krachtoefeningen',
  !/Dead bug|Reverse lunge/.test(loopTekst), loopTekst.slice(0, 200));
ok('en er staat geen krachtblok op', await page
  .locator(`[data-plandag="${addDays(TODAY, 1)}"] [data-plankracht]`).count() === 0);

ok('geen JS-fout', errors.length === 0, errors.join(' | '));
await b.close();
console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
