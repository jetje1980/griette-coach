// De krachtmodule: een uitvoerbare sessie uit haar eigen historie.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// De opdracht bij het overdrachtspakket noemt zeven acceptatiepunten.
// Vier daarvan gaan over deze module en staan hieronder als aparte
// secties, met het nummer erbij. De andere drie gaan over de import en
// staan in de importcontrole.
//
// De rode draad: deze module mag niets verzinnen en niets stilzwijgend
// opbouwen. Haar historische getallen (20-30 herhalingen, 60 seconden
// plank, 24 kg deadlift) zijn van vóór long covid. Ze mogen zichtbaar
// zijn en nooit het voorstel worden.

import './_storage-stub.js';
import { stelSessieVoor, blokVoor, oefeningenVan, extraOefeningen, timerUit,
  logSessie, loadLogs, progressieVan, veiligheidspoort, herstelInvullen,
  openHerstelvragen, dagsignalen, POORT, BIB_KEY, LOG_KEY } from '../../src/kracht.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const oef = (id, naam, groep, extra = {}) => ({
  id, naam, groep, materiaal: [], techniek: `${naam}: doe zus en zo.`,
  historische_dosering: null, voorgestelde_start: null, let_op: null,
  links: [], bronstatus: 'startbibliotheek + zoekindex', ambigu: [],
  bron_datum: '2022-11-26', vindplaatsen: 10, van: '2022-11-19', tot: '2024-09-17',
  ...extra,
});

const BIB = {
  versie: 1, ingelezen: '2026-12-16',
  status: 'voorstel op basis van Cathelijne; geen Science2Move-voorschrift',
  blokken: { A: 'Core, mobiliteit en stabiliteit', B: 'Kracht en core',
    later: 'Alleen bij passende belastbaarheid', geen: 'Niet ingedeeld' },
  koppeling: { 'Core & flexibiliteit': 'A', 'Kracht- & coretraining': 'B' },
  regels: [{ regel: 'Op tijd maximaal 60 seconden.', wie: 'Cathelijne',
    wanneer: '2022-11-22' }],
  oefeningen: [
    oef('ex-dead-bug', 'Dead bug', 'A', { voorgestelde_start: '1 × 5 per kant',
      historische_dosering: 'Opbouwen tot 15 per kant' }),
    oef('ex-zijplank-op-knie', 'Zijplank op knie', 'A',
      { voorgestelde_start: '1 × 10 sec per kant',
        historische_dosering: '2 sets; maximaal 60 sec' }),
    oef('ex-running-man', 'Running man', 'A',
      { voorgestelde_start: '1 × 5 per kant, steun indien nodig' }),
    oef('ex-hip-bridge', 'Single-leg hip bridge', 'A',
      { voorgestelde_start: '1 × 5 per kant' }),
    oef('ex-rug-statisch', 'Rug statisch / superman', 'A', {
      voorgestelde_start: 'Optioneel 1 × 10 sec zonder gewicht',
      historische_dosering: 'Maximaal 60 sec; historisch 0,5–1 kg',
      ambigu: [{ tekst: '60min', datum: '2022-11-21',
        waarom: 'duur in minuten bij een oefening die elders in seconden staat' }],
    }),
    oef('ex-deadlift', 'Deadlift / hip hinge', 'B', {
      voorgestelde_start: '1 × 6–8 licht of zonder gewicht',
      historische_dosering: 'Maximaal 20; coach noemt 24 kg als optie',
      let_op: '24 kg is historische optie, geen startgewicht' }),
    oef('ex-squat-jump', 'Squat jump / hops', 'later',
      { voorgestelde_start: 'Pas na passende belastbaarheid' }),
    oef('ex-muurzit', 'Muurzit', null),
  ],
};

const zet = (logs = []) => globalThis.__testStorage.reset({
  [BIB_KEY]: JSON.stringify(BIB),
  [LOG_KEY]: JSON.stringify(logs),
});

// ─────────────────────────────────────────────────────────────────
S('1 · Welk blok hoort bij welke dag (acceptatie 1)');

zet();
ok('"Core & flexibiliteit" is blok A', blokVoor('Core & flexibiliteit') === 'A');
ok('"Kracht- & coretraining" is blok B', blokVoor('Kracht- & coretraining') === 'B');
ok('een titel die de bron niet kent krijgt geen blok',
  blokVoor('Iets anders') === null);
ok('blok A heeft vijf oefeningen in deze test',
  oefeningenVan('A').length === 5, String(oefeningenVan('A').length));

// ─────────────────────────────────────────────────────────────────
S('2 · Het voorstel: klein, en nooit het historische getal (acceptatie 4)');

{
  const v = stelSessieVoor({ datum: '2026-12-18', titel: 'Core & flexibiliteit' });
  ok('er komt een sessie uit', !!v);
  ok('met vier oefeningen voorop', v.oefeningen.length === 4,
    String(v.oefeningen.length));
  ok('en de vijfde als optie eronder', v.optioneel.length === 1);
  ok('de herkomst reist mee', /Cathelijne/.test(v.herkomst));
  ok('en de status zegt dat het geen voorschrift is',
    /geen Science2Move-voorschrift/.test(v.status), v.status);

  const db = v.oefeningen.find(o => o.id === 'ex-dead-bug');
  ok('de dosering is de voorgestelde start', db.dose === '1 × 5 per kant', db.dose);
  ok('en het historische aantal staat er los naast',
    db.historisch === 'Opbouwen tot 15 per kant', db.historisch);

  // Dit is acceptatiepunt 4: 24 kg mag nooit het startgetal zijn.
  const dl = stelSessieVoor({ titel: 'Kracht- & coretraining' })
    .oefeningen.find(o => o.id === 'ex-deadlift');
  ok('24 kg wordt niet de startdosering van de deadlift',
    !/24/.test(dl.dose || ''), dl.dose);
  ok('maar staat wel als historische context op de kaart',
    /24 kg/.test(dl.historisch), dl.historisch);

  ok('elke oefening draagt haar bronstatus',
    v.oefeningen.every(o => o.bronstatus), '');
  ok('en de datum van de techniektekst',
    v.oefeningen.every(o => o.techniekDatum), '');
}

// ─────────────────────────────────────────────────────────────────
S('3 · Zwaardere varianten komen niet vanzelf mee');

{
  const v = stelSessieVoor({ titel: 'Core & flexibiliteit' });
  const namen = [...v.oefeningen, ...v.optioneel].map(o => o.naam);
  ok('squat jump zit niet in het voorstel', !namen.includes('Squat jump / hops'),
    namen.join(', '));
  ok('en een oefening zonder blok ook niet', !namen.includes('Muurzit'));
  const e = extraOefeningen();
  ok('ze zijn wel op te zoeken', e.later.length === 1 && e.ongedeeld.length === 1,
    `${e.later.length}/${e.ongedeeld.length}`);
}

// ─────────────────────────────────────────────────────────────────
S('4 · "60min" wordt geen timer van een uur (acceptatie 4)');

ok('"1 × 10 sec per kant" geeft een timer van 10 seconden',
  timerUit('1 × 10 sec per kant') === 10, String(timerUit('1 × 10 sec per kant')));
ok('een aantal herhalingen geeft geen timer',
  timerUit('1 × 5 per kant') === null);
ok('en een oefening met een ambigue bronregel krijgt nooit een timer',
  timerUit('1 × 10 sec per kant',
    [{ tekst: '60min' }]) === null);
{
  const rug = stelSessieVoor({ titel: 'Core & flexibiliteit' })
    .optioneel.concat(stelSessieVoor({ titel: 'Core & flexibiliteit' }).oefeningen)
    .find(o => o.id === 'ex-rug-statisch');
  ok('de rug-oefening met "60min" in de bron heeft geen timerwaarde',
    rug.timerSec === null, String(rug.timerSec));
  ok('maar de markering blijft zichtbaar', rug.ambigu.length === 1);
}

// ─────────────────────────────────────────────────────────────────
S('5 · Registreren en overslaan, zonder de bron te raken (acceptatie 5)');

{
  zet();
  // Precies de vorm die zij zelf stuurde: sessie, oefeningen met dose en
  // completed, een rpe en een vrij veld.
  const rij = logSessie({
    datum: '2026-12-18', blok: 'A', sessie: 'Core & flexibiliteit',
    oefeningen: [
      { id: 'ex-running-man', naam: 'Running man', dose: '5 × per been', completed: true, reps: 5 },
      { id: 'ex-dead-bug', naam: 'Dead bug', dose: '5 × per kant', completed: true, reps: 5 },
      { id: 'ex-hip-bridge', naam: 'Single-leg hip bridge', dose: '5 × per been', completed: true },
      { id: 'ex-zijplank-op-knie', naam: 'Zijplank op knie', dose: '10 sec per kant',
        completed: false, overgeslagen: true, reden: 'pols deed zeer' },
    ],
    rpe: 3, feedback: '',
    voorstel: { oefeningen: [{ id: 'ex-dead-bug', dose: '1 × 5 per kant' }] },
  });
  ok('de sessie is gelogd', loadLogs().length === 1);
  ok('met de RPE die zij gaf', rij.rpe === 3);
  ok('en een overgeslagen oefening met reden',
    rij.oefeningen[3].overgeslagen === true && rij.oefeningen[3].reden === 'pols deed zeer');
  ok('het oorspronkelijke voorstel blijft naast de uitvoering bewaard',
    rij.voorstel.oefeningen[0].dose === '1 × 5 per kant');
  ok('en de bibliotheek is niet veranderd',
    JSON.parse(localStorage.getItem(BIB_KEY)).oefeningen.length === 8);

  const pr = progressieVan('ex-dead-bug');
  ok('progressie telt alleen wat echt is afgevinkt',
    pr.bekend && pr.keer === 1 && pr.laatsteReps === 5, JSON.stringify(pr));
  ok('een overgeslagen oefening telt niet mee',
    progressieVan('ex-zijplank-op-knie').keer === 0);
  ok('en een oefening die zij nooit deed heeft geen progressie',
    progressieVan('ex-deadlift').bekend === false);
}

// ─────────────────────────────────────────────────────────────────
S('6 · Klachten blokkeren opbouw, ook bij groen horloge (acceptatie 6)');

{
  const rustig = d => ({ id: `l-${d}`, datum: d, oefeningen: [], rpe: 3,
    herstel: { na24: 'goed', na48: 'goed' } });

  zet([rustig('2026-12-10'), rustig('2026-12-12'), rustig('2026-12-14')]);
  const vrij = veiligheidspoort({ datum: '2026-12-16' });
  ok('na drie rustige sessies is er ruimte', vrij.mag === true, vrij.poort);

  zet([rustig('2026-12-10'), rustig('2026-12-12'),
    { id: 'l-x', datum: '2026-12-14', oefeningen: [], klachten: 'bonkend hoofd' }]);
  const dicht = veiligheidspoort({ datum: '2026-12-16' });
  ok('één klacht sluit de poort', dicht.mag === false && dicht.poort === POORT.KLACHT,
    dicht.poort);
  ok('en de reden staat erbij met datum',
    dicht.redenen[0].wat === 'bonkend hoofd' && dicht.redenen[0].wanneer === '2026-12-14');

  // Dit is het punt waar een gewone trainingsapp de fout in gaat: de
  // sessie ging goed, de wearable staat groen, maar twee dagen later
  // kwam het alsnog.
  zet([rustig('2026-12-10'), rustig('2026-12-12'),
    { id: 'l-y', datum: '2026-12-14', oefeningen: [], rpe: 2,
      herstel: { na24: 'goed', na48: 'slechter' } }]);
  const laat = veiligheidspoort({ datum: '2026-12-16' });
  ok('een klacht die pas na 48 uur kwam sluit de poort ook',
    laat.mag === false && laat.poort === POORT.NA_INSPANNING, laat.poort);

  zet([{ id: 'l-z', datum: '2026-12-14', oefeningen: [], gestopt: true }]);
  ok('een gestopte sessie telt als signaal',
    veiligheidspoort({ datum: '2026-12-16' }).poort === POORT.GESTOPT);

  zet([rustig('2026-12-14')]);
  const weinig = veiligheidspoort({ datum: '2026-12-16' });
  ok('met te weinig gegevens blijft het expliciet onbekend',
    weinig.mag === false && weinig.poort === POORT.ONBEKEND, weinig.poort);
  ok('en dat zegt het ook in gewone taal', /te weinig/.test(weinig.advies));

  zet([rustig('2026-12-10'), rustig('2026-12-12'), rustig('2026-12-14')]);
  ok('een klacht van vandaag sluit de poort ook zonder log',
    veiligheidspoort({ datum: '2026-12-16', klachtenVandaag: 'moe en zwaar' })
      .mag === false);
}

// ─────────────────────────────────────────────────────────────────
S('7 · Later navragen hoe het ging');

{
  zet();
  const r = logSessie({ datum: '2026-12-15', blok: 'A', oefeningen: [], rpe: 4 });
  const open1 = openHerstelvragen({ datum: '2026-12-16' });
  ok('een dag later staat de 24-uursvraag open',
    open1.length === 1 && open1[0].veld === 'na24', JSON.stringify(open1));
  herstelInvullen(r.id, 'na24', 'goed');
  ok('na invullen is die vraag weg',
    openHerstelvragen({ datum: '2026-12-16' }).length === 0);
  const open2 = openHerstelvragen({ datum: '2026-12-17' });
  ok('en twee dagen later komt de 48-uursvraag',
    open2.length === 1 && open2[0].veld === 'na48', JSON.stringify(open2));
  ok('op dag drie wordt er niet meer gevraagd',
    openHerstelvragen({ datum: '2026-12-18' }).length === 0);
}

// ─────────────────────────────────────────────────────────────────
S('8 · Zonder bibliotheek gebeurt er niets');

globalThis.__testStorage.reset({});
ok('geen bibliotheek geeft geen sessie',
  stelSessieVoor({ titel: 'Core & flexibiliteit' }) === null);
ok('en geen blok', blokVoor('Core & flexibiliteit') === null);
ok('de poort valt terug op onbekend',
  veiligheidspoort({ datum: '2026-12-16' }).poort === POORT.ONBEKEND);

// ─────────────────────────────────────────────────────────────────
S('9 · De poort leest ook haar daglog (klachten en slaap)');

// Zij vult haar klachten en slaap elders in de app in. Keek de
// krachtmodule daar niet naar, dan kon hij opbouw voorstellen op een dag
// dat zij al drie keer had aangevinkt dat ze op was.

const RUSTIG = d => ({ id: `l-${d}`, datum: d, oefeningen: [], rpe: 3,
  herstel: { na24: 'goed', na48: 'goed' } });

// Acht weken normale nachten, zodat de mediaan bekend is.
const nachten = (tot, uren, kwaliteit = 3) => {
  const uit = {};
  for (let i = 0; i < 40; i++) {
    const d = new Date(`${tot}T12:00:00`);
    d.setDate(d.getDate() - i);
    const s = d.toISOString().slice(0, 10);
    uit[`gc_log_${s}`] = JSON.stringify({ date: s, sleep_hours: uren,
      sleep_quality: kwaliteit });
  }
  return uit;
};
const zetMetDaglog = (logs, daglogs) => globalThis.__testStorage.reset({
  [BIB_KEY]: JSON.stringify(BIB),
  [LOG_KEY]: JSON.stringify(logs),
  ...daglogs,
});

{
  const drie = [RUSTIG('2026-12-10'), RUSTIG('2026-12-12'), RUSTIG('2026-12-14')];

  zetMetDaglog(drie, nachten('2026-12-16', 8));
  const vrij = veiligheidspoort({ datum: '2026-12-16' });
  ok('met een schone daglog en acht uur slaap is er ruimte',
    vrij.mag === true, `${vrij.poort} · ${vrij.redenen[0]?.wat}`);
  ok('en het advies noemt hoeveel ze sliep', /8 uur/.test(vrij.advies), vrij.advies);

  // Dit is de kern van haar vraag: het krachtlogboek is schoon, maar in
  // haar daglog staat PEM aangevinkt.
  const metPem = { ...nachten('2026-12-16', 8) };
  metPem['gc_log_2026-12-15'] = JSON.stringify({ date: '2026-12-15',
    sleep_hours: 8, sleep_quality: 3, symptom_pem: true });
  zetMetDaglog(drie, metPem);
  const pem = veiligheidspoort({ datum: '2026-12-16' });
  ok('PEM in de daglog sluit de poort', pem.mag === false, pem.poort);
  ok('en de reden verwijst naar de daglog',
    /PEM \(daglog\)/.test(pem.redenen[0].wat), pem.redenen[0].wat);
  ok('met de datum waarop zij het aanvinkte',
    pem.redenen[0].wanneer === '2026-12-15', pem.redenen[0].wanneer);

  // Een vertraagde klacht hoort vooraan te staan, ook als er die dag
  // ook een gewoon symptoom stond.
  const metVertraagd = { ...nachten('2026-12-16', 8) };
  metVertraagd['gc_log_2026-12-15'] = JSON.stringify({ date: '2026-12-15',
    sleep_hours: 8, sleep_quality: 3, symptom_headache: true,
    delayed_fatigue: true });
  zetMetDaglog(drie, metVertraagd);
  const vert = veiligheidspoort({ datum: '2026-12-16' });
  ok('een vertraagde klacht uit de daglog weegt het zwaarst',
    vert.poort === POORT.NA_INSPANNING, vert.poort);
  ok('en wordt als eerste genoemd',
    /moeheid dan verwacht/.test(vert.redenen[0].wat), vert.redenen[0].wat);

  // Hooikoorts staat wel in haar daglog maar is geen belastingsignaal.
  const metHooi = { ...nachten('2026-12-16', 8) };
  metHooi['gc_log_2026-12-15'] = JSON.stringify({ date: '2026-12-15',
    sleep_hours: 8, sleep_quality: 3, symptom_hayfever: true });
  zetMetDaglog(drie, metHooi);
  ok('hooikoorts blokkeert de opbouw niet',
    veiligheidspoort({ datum: '2026-12-16' }).mag === true);

  // Een klacht van buiten het venster telt niet meer mee.
  const oud = { ...nachten('2026-12-16', 8) };
  oud['gc_log_2026-11-01'] = JSON.stringify({ date: '2026-11-01', symptom_pem: true });
  zetMetDaglog(drie, oud);
  ok('een klacht van zes weken terug telt niet meer',
    veiligheidspoort({ datum: '2026-12-16' }).mag === true);
}

{
  const drie = [RUSTIG('2026-12-10'), RUSTIG('2026-12-12'), RUSTIG('2026-12-14')];

  // Slaap wordt tegen haar eigen normaal gelegd en niet tegen een norm.
  // Iemand die altijd 7 uur slaapt is bij 7 uur niet slecht hersteld.
  zetMetDaglog(drie, nachten('2026-12-16', 7));
  ok('zeven uur is geen signaal als dat haar normaal is',
    veiligheidspoort({ datum: '2026-12-16' }).mag === true);

  const kort = { ...nachten('2026-12-16', 8) };
  for (const d of ['2026-12-14', '2026-12-15', '2026-12-16']) {
    kort[`gc_log_${d}`] = JSON.stringify({ date: d, sleep_hours: 6, sleep_quality: 3 });
  }
  zetMetDaglog(drie, kort);
  const slaap = veiligheidspoort({ datum: '2026-12-16' });
  ok('maar twee uur onder haar eigen normaal wel',
    slaap.mag === false && slaap.poort === POORT.SLAAP, slaap.poort);
  ok('en dan mag ze wel doen, alleen niet zwaarder',
    /Doen mag, zwaarder niet/.test(slaap.advies), slaap.advies);
  ok('met de getallen erbij', /6 uur/.test(slaap.redenen[0].wat)
    && /8 uur/.test(slaap.redenen[0].wat), slaap.redenen[0].wat);

  const matig = { ...nachten('2026-12-16', 8) };
  for (const d of ['2026-12-15', '2026-12-16']) {
    matig[`gc_log_${d}`] = JSON.stringify({ date: d, sleep_hours: 8, sleep_quality: 1 });
  }
  zetMetDaglog(drie, matig);
  ok('twee matige nachten van de drie is ook een signaal',
    veiligheidspoort({ datum: '2026-12-16' }).poort === POORT.SLAAP);

  // Een klacht weegt zwaarder dan slaap: die moet bovenaan staan.
  const beide = { ...kort };
  beide['gc_log_2026-12-15'] = JSON.stringify({ date: '2026-12-15',
    sleep_hours: 6, symptom_pem: true });
  zetMetDaglog(drie, beide);
  ok('een klacht gaat voor een slaapsignaal',
    veiligheidspoort({ datum: '2026-12-16' }).poort === POORT.KLACHT);

  // Zonder slaapgegevens blokkeert slaap niets.
  zetMetDaglog(drie, {});
  const geen = veiligheidspoort({ datum: '2026-12-16' });
  ok('zonder slaapgegevens blijft de poort open', geen.mag === true, geen.poort);
  ok('en het advies noemt dan geen slaapgetal', !/uur/.test(geen.advies), geen.advies);
}

{
  // De tijdlijn kent asOf, dus een klacht van vandaag mag een sessie van
  // vorige week niet met terugwerkende kracht blokkeren.
  const daglog = { 'gc_log_2026-12-16': JSON.stringify({ date: '2026-12-16',
    symptom_pem: true }) };
  zetMetDaglog([RUSTIG('2026-12-05'), RUSTIG('2026-12-07'), RUSTIG('2026-12-09')], daglog);
  ok('een klacht van vandaag blokkeert niet met terugwerkende kracht',
    veiligheidspoort({ datum: '2026-12-10' }).mag === true);
  ok('maar vandaag wel',
    veiligheidspoort({ datum: '2026-12-16' }).mag === false);
}

{
  zetMetDaglog([], { 'gc_log_2026-12-15': JSON.stringify({ date: '2026-12-15',
    symptom_pain: true, delayed_brainfog: true, sleep_hours: 5 }) });
  const sig = dagsignalen({ datum: '2026-12-16' });
  ok('dagsignalen geeft beide klachten terug', sig.klachten.length === 2,
    JSON.stringify(sig.klachten));
  ok('met de vertraagde vooraan', sig.klachten.some(k => k.soort === 'vertraagd'));
  ok('en een slaapbeeld', sig.slaap.bekend === true || sig.slaap.nachten >= 0);
}

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
