// VERLANGEN: één toekomstbeeld per dag, en een ritme dat nooit daalt.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Zij vroeg om een motivatielaag en zette er in één adem drie verboden
// bij: geen schuldgevoel, geen verzonnen vooruitgang, geen gegarandeerde
// prognose. Dat zijn geen stijlwensen. Het zijn de drie manieren waarop
// een motiverende app in haar geval schade doet:
//
//   · een tekort in beeld (de 75-dagenkaart liet haar uitvoering zakken
//     van drie naar één keer per week);
//   · een belofte die niet uitkomt (haar hartslagrespons schoof tussen
//     2023 en 2025 met dertien slagen; elke prognose van toen was fout);
//   · een reeks die breekt en daarmee elke slechte dag duurder maakt.
//
// Deze suite maakt die drie verboden toetsbaar. Hij test niet of de kaart
// mooi is; hij test of hij kan liegen.
// ─────────────────────────────────────────────────────────────────

import './_storage-stub.js';
import { futureSelf, kandidaten, SOORT, NABIJ_DAGEN,
  BEELDVOORKEUR, loadBeeldkeuzes, saveBeeldkeuze, beeldkeuzeVan }
  from '../../src/futureself.js';
import { ritme, week, dagSoort, weekStart, DAGSOORT } from '../../src/ritme.js';
import { voegToe as kkVoegToe, wijzig as kkWijzig, loadKoelkast, saveKoelkast }
  from '../../src/koelkast.js';
import { bewijs, afgeleid, voegEigenToe, loadEigen, saveEigen, SOORT as BSOORT,
  MINIMAAL_VOOR_RECORD, ONDERBREKING_DAGEN } from '../../src/bewijs.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};

const VANDAAG = '2026-12-10';
const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

// Logs: tien dagen, met een mix van lopen, kracht en herstel.
const LOGS = {};
for (let i = 0; i < 10; i++) {
  const d = addDays(VANDAAG, -i);
  // weight erbij: dát is wat de bodem van een groene dag haalt (zie
  // BODEM in groenedag.js — wegen, rusthartslag of batterij). Zonder zo'n
  // veld is elke dag hier 'leeg' en test deze suite niets.
  LOGS[d] = { date: d, energy: 2, sleep_quality: 2, sleep_hours: 7.5,
    steps: 9000, headache_severity: 0, recovery_check: 'good', weight: 70 - i * 0.05 };
}
LOGS[addDays(VANDAAG, -1)].run_distance_km = 4.2;
LOGS[addDays(VANDAAG, -3)].strength_done = true;
LOGS[addDays(VANDAAG, -4)].run_minutes = 28;

const DOEL = { doelKg: 62, lengteCm: 170, dijCm: 52, armCm: 27 };

console.log('\n████ VERLANGEN: Future Self en Mijn Ritme ████\n');

// ── 1 · Eén per dag, en dezelfde de hele dag ────────────────────
console.log('── 1 · Eén perspectief, stabiel binnen de dag ──');
{
  const races = [{ id: 'r1', name: 'Berenloop', date: '2027-11-06',
    distanceKm: 21.1, enabled: true, type: 'TARGET' }];
  const a = futureSelf({ currentDate: VANDAAG, logs: LOGS, doel: DOEL, races });
  const b = futureSelf({ currentDate: VANDAAG, logs: LOGS, doel: DOEL, races });
  ok('er wordt één perspectief gekozen', !!a.gekozen, JSON.stringify(a));
  ok('en twee keer vragen geeft hetzelfde',
    a.gekozen?.id === b.gekozen?.id, `${a.gekozen?.id} / ${b.gekozen?.id}`);
  ok('er zijn meer kandidaten dan er getoond worden',
    a.aantal > 1, String(a.aantal));

  // Over een reeks dagen moet hij wel rouleren, anders is het geen
  // wisselend perspectief maar één vast plaatje.
  const over30 = new Set();
  for (let i = 0; i < 30; i++) {
    const d = addDays(VANDAAG, i);
    const k = futureSelf({ currentDate: d, logs: LOGS, doel: DOEL, races });
    if (k.gekozen) over30.add(k.gekozen.id);
  }
  ok('en over een maand wisselt hij van onderwerp',
    over30.size >= 2, `${over30.size} verschillende`);
}

// ── 2 · Een race dichtbij wint van de rest ──────────────────────
console.log('\n── 2 · Wat dichtbij is, kleurt de dag ──');
{
  const dichtbij = [{ id: 'r2', name: 'Ameland Adventure Run',
    date: addDays(VANDAAG, 2), distanceKm: 5, enabled: true, type: 'TARGET' }];
  const k = futureSelf({ currentDate: VANDAAG, logs: LOGS, doel: DOEL,
    races: dichtbij });
  ok('een race over twee dagen wint', k.gekozen?.soort === SOORT.RACE,
    k.gekozen?.soort);
  ok('en de reden staat erbij', k.reden === 'nabij', k.reden);
  // De naam staat op de bovenregel, niet in de kop: zo liet zij het zien
  // ("BERENLOOP 2027" boven "Sterk over de finish.").
  ok('de bovenregel noemt de race', /Ameland/.test(k.gekozen?.boven || ''),
    k.gekozen?.boven);
  ok('en de kop is een toekomstbeeld, geen belofte',
    !!k.gekozen?.kop && !/\d+:\d\d|gegarandeerd/.test(k.gekozen.kop),
    k.gekozen?.kop);
  ok('elke kandidaat heeft een bovenregel',
    kandidaten({ currentDate: VANDAAG, logs: LOGS, doel: DOEL, races: dichtbij })
      .every(x => !!x.boven),
    JSON.stringify(kandidaten({ currentDate: VANDAAG, logs: LOGS, doel: DOEL,
      races: dichtbij }).map(x => [x.id, x.boven])));

  const ver = [{ id: 'r3', name: 'Berenloop', date: addDays(VANDAAG, 300),
    distanceKm: 21.1, enabled: true, type: 'TARGET' }];
  const k2 = futureSelf({ currentDate: VANDAAG, logs: LOGS, doel: DOEL,
    races: ver });
  ok('een race over 300 dagen overstemt niet alles', k2.reden === 'rouleert',
    k2.reden);
  ok('de grens ligt op drie weken', NABIJ_DAGEN === 21, String(NABIJ_DAGEN));
}

// ── 3 · Geen bewijs, geen kandidaat ─────────────────────────────
console.log('\n── 3 · Niets verzinnen ──');
{
  const leeg = futureSelf({ currentDate: VANDAAG, logs: {}, doel: DOEL,
    races: [] });
  ok('zonder gegevens is er geen perspectief',
    leeg.gekozen === null, JSON.stringify(leeg.gekozen));
  ok('en dat wordt ook zo benoemd', leeg.reden === 'geen-bewijs', leeg.reden);

  const lijst = kandidaten({ currentDate: VANDAAG, logs: LOGS, doel: DOEL,
    races: [] });
  ok('elke kandidaat draagt zijn bewijs bij zich',
    lijst.length > 0 && lijst.every(k => !!k.bewijs),
    JSON.stringify(lijst.map(k => [k.id, k.bewijs])));
}

// ── 4 · Geen schuldgevoel, geen belofte ─────────────────────────
console.log('\n── 4 · De toon ──');
{
  const races = [{ id: 'r1', name: 'Berenloop', date: '2027-11-06',
    distanceKm: 21.1, enabled: true, type: 'TARGET' }];
  const teksten = [];
  for (let i = 0; i < 60; i++) {
    const d = addDays(VANDAAG, i);
    const k = futureSelf({ currentDate: d, logs: LOGS, doel: DOEL, races });
    if (k.gekozen) teksten.push(`${k.gekozen.kop} ${k.gekozen.regel}`);
  }
  const alles = teksten.join(' | ');
  ok('nergens "te gaan"', !/te gaan/i.test(alles),
    teksten.find(t => /te gaan/i.test(t)));
  ok('nergens "nog maar" of "je moet"', !/nog maar|je moet|je zou moeten/i.test(alles),
    teksten.find(t => /nog maar|je moet|je zou moeten/i.test(t)));
  ok('nergens een achterstand', !/achterstand|gemist|niet gehaald/i.test(alles),
    teksten.find(t => /achterstand|gemist|niet gehaald/i.test(t)));
  ok('geen gegarandeerde prognose',
    !/je gaat \d|gegarandeerd|zeker weten|dat wordt \d/i.test(alles),
    teksten.find(t => /je gaat \d|gegarandeerd|zeker weten|dat wordt \d/i.test(t)));
  ok('er stáát wel iets', teksten.length > 0, String(teksten.length));
}

// ── 5 · Het ritme telt op en nooit af ───────────────────────────
console.log('\n── 5 · Mijn Ritme: alleen omhoog ──');
{
  const r = ritme({ currentDate: VANDAAG, logs: LOGS });
  ok('de dagen zijn geteld', r.groeneDagen > 0, String(r.groeneDagen));
  ok('lopen apart', r.loopdagen === 2, String(r.loopdagen));
  ok('kracht apart', r.krachtdagen === 1, String(r.krachtdagen));
  ok('en de rest is bewust herstel', r.hersteldagen === 7,
    String(r.hersteldagen));
  ok('actieve weken zijn geteld', r.actieveWeken >= 2,
    String(r.actieveWeken));

  // De kern van haar verzoek: een slechte dag erbij mag het getal niet
  // verlagen. Eén dag later, zonder dat er iets gebeurd is.
  const morgen = addDays(VANDAAG, 1);
  const r2 = ritme({ currentDate: morgen, logs: LOGS });
  ok('een lege dag erbij verlaagt het getal niet',
    r2.groeneDagen >= r.groeneDagen, `${r.groeneDagen} → ${r2.groeneDagen}`);
  ok('en de actieve weken ook niet',
    r2.actieveWeken >= r.actieveWeken,
    `${r.actieveWeken} → ${r2.actieveWeken}`);

  // Een week lang niets: nog steeds niet omlaag.
  const r3 = ritme({ currentDate: addDays(VANDAAG, 14), logs: LOGS });
  ok('twee weken niets verlaagt het getal nog steeds niet',
    r3.groeneDagen === r.groeneDagen, `${r.groeneDagen} → ${r3.groeneDagen}`);
}

// ── 6 · De week zonder oordeel ──────────────────────────────────
console.log('\n── 6 · De week in beeld ──');
{
  const w = week({ currentDate: VANDAAG, logs: LOGS });
  ok('zeven dagen', w.dagen.length === 7, String(w.dagen.length));
  ok('de week begint op maandag',
    new Date(`${w.start}T12:00:00`).getDay() === 1,
    `${w.start} is dag ${new Date(`${w.start}T12:00:00`).getDay()}`);
  ok('vandaag is gemarkeerd',
    w.dagen.filter(d => d.isVandaag).length === 1,
    JSON.stringify(w.dagen.map(d => d.isVandaag)));
  // Dit is het verschil tussen een week die nog moet komen en een week
  // vol mislukkingen.
  ok('dagen die nog moeten komen heten toekomst',
    w.dagen.filter(d => d.datum > VANDAAG).every(d => d.toekomst),
    JSON.stringify(w.dagen.map(d => [d.datum, d.toekomst])));
  ok('geen enkele dag heet "gemist"',
    w.dagen.every(d => !/gemist|mislukt|niet gehaald/i.test(d.label)),
    JSON.stringify(w.dagen.map(d => d.label)));

  // Een geplande rustdag is geen leeg vakje.
  const metPlan = week({ currentDate: VANDAAG, logs: LOGS,
    planSoort: (d) => (d === addDays(VANDAAG, 1) ? 'Day Off' : null) });
  const morgen = metPlan.dagen.find(d => d.datum === addDays(VANDAAG, 1));
  ok('een geplande rustdag is een rustdag, geen gat',
    morgen?.soort === DAGSOORT.RUST, morgen?.soort);
}

// ── 7 · Wat een dag is ──────────────────────────────────────────
console.log('\n── 7 · De soort van een dag ──');
{
  ok('zonder log en zonder plan: leeg',
    dagSoort(null, null) === DAGSOORT.LEEG, dagSoort(null, null));
  ok('met afstand: hardlopen',
    dagSoort({ run_distance_km: 3 }) === DAGSOORT.LOOP,
    dagSoort({ run_distance_km: 3 }));
  ok('met kracht: kracht',
    dagSoort({ strength_done: true }) === DAGSOORT.KRACHT,
    dagSoort({ strength_done: true }));
  ok('lopen gaat vóór kracht op dezelfde dag',
    dagSoort({ run_distance_km: 3, strength_done: true }) === DAGSOORT.LOOP,
    dagSoort({ run_distance_km: 3, strength_done: true }));
  ok('weekstart van een zondag is de maandag ervoor',
    weekStart('2026-12-13') === '2026-12-07', weekStart('2026-12-13'));
  ok('weekstart van een maandag is die maandag zelf',
    weekStart('2026-12-07') === '2026-12-07', weekStart('2026-12-07'));
}

// ── 8 · Mijn Bewijs ────────────────────────────────────────────
console.log('\n── 8 · Mijn Bewijs: niets zonder bron ──');
{
  saveEigen([]);
  const leeg = bewijs({ currentDate: VANDAAG, logs: {} });
  ok('zonder gegevens geen enkele mijlpaal', leeg.aantal === 0, String(leeg.aantal));

  // Een eerste meting mag geen record heten.
  const eenLoop = { [addDays(VANDAAG, -1)]: { run_distance_km: 5, run_minutes: 35 } };
  const een = afgeleid({ currentDate: VANDAAG, logs: eenLoop });
  ok('één training levert geen record op',
    een.filter(x => x.soort === BSOORT.PRESTATIE).length === 0,
    JSON.stringify(een.map(x => x.titel)));
  ok('de drempel staat op vijf', MINIMAAL_VOOR_RECORD === 5,
    String(MINIMAAL_VOOR_RECORD));

  // Acht trainingen, de laatste de langste: nu wél.
  const veel = {};
  for (let i = 8; i >= 1; i--) {
    const d = addDays(VANDAAG, -i * 3);
    veel[d] = { run_distance_km: i === 1 ? 12 : 4, run_minutes: i === 1 ? 84 : 30,
      weight: 70 };
  }
  const r = afgeleid({ currentDate: VANDAAG, logs: veel });
  const afstand = r.find(x => x.id.startsWith('prestatie:afstand'));
  ok('met acht trainingen telt de langste wel', !!afstand,
    JSON.stringify(r.map(x => x.id)));
  ok('en noemt het getal waar hij op rust',
    /12/.test(afstand?.bewijs || ''), afstand?.bewijs);

  // Hervatting na een gat.
  const metGat = { [addDays(VANDAAG, -60)]: { run_distance_km: 5, run_minutes: 35 },
    [addDays(VANDAAG, -2)]: { run_distance_km: 3, run_minutes: 22 } };
  const h = afgeleid({ currentDate: VANDAAG, logs: metGat })
    .filter(x => x.soort === BSOORT.HERVATTING);
  ok('na een lange stilte staat er "opnieuw begonnen"', h.length === 1,
    JSON.stringify(h.map(x => x.titel)));
  ok('de grens voor een onderbreking is twee weken',
    ONDERBREKING_DAGEN === 14, String(ONDERBREKING_DAGEN));

  // Een verstandige aanpassing is een mijlpaal, geen gemis.
  const slecht = { [addDays(VANDAAG, -1)]: { weight: 70, energy: 1,
    recovery_check: 'poor' } };
  const a = afgeleid({ currentDate: VANDAAG, logs: slecht })
    .filter(x => x.soort === BSOORT.AANPASSING);
  ok('niet gaan op een slechte dag telt als mijlpaal', a.length === 1,
    JSON.stringify(a.map(x => x.titel)));
  ok('en nergens staat dat ze iets gemist heeft',
    !/gemist|overgeslagen zonder|helaas/i.test(JSON.stringify(a)),
    JSON.stringify(a.map(x => x.tekst)));

  // Eigen herinneringen overleven een herberekening.
  saveEigen([]);
  voegEigenToe({ datum: addDays(VANDAAG, -5), titel: 'Ameland uitgelopen' });
  const met = bewijs({ currentDate: VANDAAG, logs: veel });
  ok('een eigen herinnering staat ertussen',
    met.items.some(x => x.titel === 'Ameland uitgelopen'),
    JSON.stringify(met.items.map(x => x.titel)));
  ok('en blijft na opnieuw berekenen staan',
    bewijs({ currentDate: VANDAAG, logs: veel }).items
      .some(x => x.titel === 'Ameland uitgelopen'),
    String(loadEigen().length));
  ok('elk item draagt een bewijsregel',
    met.items.every(x => !!x.bewijs),
    JSON.stringify(met.items.map(x => [x.id, x.bewijs])));
  ok('nieuwste eerst',
    met.items.every((x, i, arr) => i === 0 || arr[i - 1].datum >= x.datum),
    JSON.stringify(met.items.map(x => x.datum)));
  saveEigen([]);
}

// ── 9 · Een gekozen beeld blijft het gekozen beeld ─────────────
console.log('\n── 9 · Haar eigen keuze wint ──');
{
  // Zij meldde: "het beeld bij vandaag als ik dat wil aanpassen lukt niet
  // en schiet weer naar bestaande foto." De oorzaak zat hier: 'koelkast'
  // staat bij de meeste onderwerpen achteraan in de voorkeurslijst, dus
  // won haar nieuwste progressiefoto altijd van wat zij net koos.
  // ── Nooit een progressiefoto als hoofdbeeld ──────────────
  // Zij zag een foto van haar lichaam in ondergoed paginabreed op haar
  // beginscherm, en kon hem niet weg krijgen. Die bron is weg: alleen
  // beelden die zij zelf heeft aangewezen komen hier nog in aanmerking.
  const bronnen = new Set(Object.values(BEELDVOORKEUR).flat());
  ok('progressiefotos zijn geen bron voor het hoofdbeeld',
    !bronnen.has('nieuwste'), JSON.stringify([...bronnen]));
  ok('alleen beelden die zij zelf aanwees',
    [...bronnen].every(b => b === 'doelfoto' || b === 'koelkast'),
    JSON.stringify([...bronnen]));

  saveBeeldkeuze(SOORT.LICHAAM, null);
  ok('zonder keuze is er geen keuze',
    beeldkeuzeVan(SOORT.LICHAAM) === null,
    JSON.stringify(beeldkeuzeVan(SOORT.LICHAAM)));

  saveBeeldkeuze(SOORT.LICHAAM, { fotoDatum: '2026-12-11', fotoType: 'koelkast_x' });
  const k = beeldkeuzeVan(SOORT.LICHAAM);
  ok('een gekozen beeld wordt bewaard',
    k?.fotoDatum === '2026-12-11' && k?.fotoType === 'koelkast_x',
    JSON.stringify(k));

  // Per onderwerp, niet één voor alles: de kaart wisselt van onderwerp en
  // een finishfoto onder een regel over je slaap is weer decoratie.
  ok('en geldt alleen voor dat onderwerp',
    beeldkeuzeVan(SOORT.RACE) === null, JSON.stringify(beeldkeuzeVan(SOORT.RACE)));
  saveBeeldkeuze(SOORT.RACE, { fotoDatum: '2026-12-11', fotoType: 'koelkast_y' });
  ok('twee onderwerpen houden hun eigen beeld',
    beeldkeuzeVan(SOORT.LICHAAM)?.fotoType === 'koelkast_x'
    && beeldkeuzeVan(SOORT.RACE)?.fotoType === 'koelkast_y',
    JSON.stringify(loadBeeldkeuzes()));

  // Een keuze die je niet kunt terugdraaien is geen keuze.
  saveBeeldkeuze(SOORT.LICHAAM, null);
  ok('en je kunt hem terugdraaien',
    beeldkeuzeVan(SOORT.LICHAAM) === null
    && beeldkeuzeVan(SOORT.RACE)?.fotoType === 'koelkast_y',
    JSON.stringify(loadBeeldkeuzes()));
  saveBeeldkeuze(SOORT.RACE, null);
}

// ── De koelkast: er later iets bij schrijven ────────────────────
//
// Zij vroeg: "bij koelkast plaatje wil ik als ik een plaatje of foto heb
// toegevoegd later nog een zinnetje of doel kunnen toevoegen." Dat kon
// niet. Het veld `tekst` bestond al in het model en stond bij al haar
// tegels op null, want er was geen enkele weg om het te vullen.
console.log('\n── De koelkast bijschrijven ──');
{
  saveKoelkast([]);
  const t = kkVoegToe({ thema: 'hardlopen', label: 'Mijn finish',
    fotoDatum: '2026-12-11', fotoType: 'koelkast_x' });
  ok('een nieuwe tegel heeft nog geen zin', t.tekst === null,
    `kreeg ${JSON.stringify(t.tekst)}`);

  const na = kkWijzig(t.id, { tekst: 'Hier wil ik staan op 13 november' });
  ok('er kan een zin bij', na?.tekst === 'Hier wil ik staan op 13 november',
    JSON.stringify(na));
  ok('en het label blijft staan', na.label === 'Mijn finish', na.label);
  ok('het beeld blijft aan de tegel hangen',
    na.fotoDatum === '2026-12-11' && na.fotoType === 'koelkast_x',
    JSON.stringify(na));
  ok('het thema verandert niet', na.thema === 'hardlopen', na.thema);
  ok('en het staat ook echt opgeslagen',
    loadKoelkast().find(x => x.id === t.id)?.tekst
      === 'Hier wil ik staan op 13 november',
    JSON.stringify(loadKoelkast()));

  // Wat zij niet meegeeft blijft staan; een leeg veld wist juist.
  const alleenLabel = kkWijzig(t.id, { label: 'De finish' });
  ok('een veld dat niet meekomt blijft ongemoeid',
    alleenLabel.tekst === 'Hier wil ik staan op 13 november',
    JSON.stringify(alleenLabel));
  const gewist = kkWijzig(t.id, { tekst: '   ' });
  ok('en een leeg veld wist de zin', gewist.tekst === null,
    JSON.stringify(gewist.tekst));

  // Een tegel helemaal leeg maken zou een gat in het raster geven.
  saveKoelkast([]);
  const alleenTekst = kkVoegToe({ thema: 'lichaamscompositie', tekst: 'Rank en sterk' });
  const leeg = kkWijzig(alleenTekst.id, { tekst: '', label: '' });
  ok('een tegel leegmaken gebeurt niet', leeg === null,
    `kreeg ${JSON.stringify(leeg)} — dan staat er een gat in het raster`);
  ok('en het oude blijft gewoon staan',
    loadKoelkast()[0]?.tekst === 'Rank en sterk',
    JSON.stringify(loadKoelkast()));

  ok('een onbekende tegel levert niets op',
    kkWijzig('bestaat-niet', { tekst: 'x' }) === null, 'kreeg wel iets terug');
  saveKoelkast([]);
}

console.log(`\n${'█'.repeat(54)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(54));
process.exit(fail ? 1 : 0);
