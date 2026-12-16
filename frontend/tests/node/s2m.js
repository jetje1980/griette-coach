// Science2Move: het plan zoals het er staat, en onbekend waar het onbekend is.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Zij koos: de Science2Move-trainingen worden gebruikt zoals ze er
// staan, en de app monitort alleen. Dat betekent dat deze module één
// ding goed moet doen en één ding nooit mag doen.
//
// Goed doen: teruggeven wat er staat, in de eenheden van de bron, met
// nulls als onbekend.
//
// Nooit doen: iets verzinnen. Van de 48 looptrainingen hebben er drie
// een uitgewerkt bestand met intervalstappen; de andere 45 en alle 31
// krachttrainingen hebben dat niet. Een gereconstrueerde structuur die
// er echt uitziet is erger dan een leeg vak, want dan loopt zij een
// sessie die niemand heeft voorgeschreven.
//
// En de drempels blijven gescheiden: het plan rekent met 148, haar CPET
// gaf 156, de app meet rond 158. Drie getallen voor drie dingen.

import './_storage-stub.js';
import { planOp, planWeek, planVoortgang, minuten, km, tempoPerKm,
  verschuiving, loadPlan, loadDetails, loadOrigineelPlan, krachtVoor,
  PLAN_DREMPEL_HR, PLAN_KEY, DETAIL_KEY, TEKST_KEY,
  START_KEY, KRACHT_KEY } from '../../src/science2move.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const PLAN = {
  bron: 'test', bronperiode: { van: '2026-12-14', tot: '2027-04-03' },
  controlegetallen: { items: 4, run: 2, strength: 1, day_off: 1 },
  items: [
    { datum: '2026-12-14', titel: 'Duur rustig', soort: 'Run',
      uren: 0.6167, meters: 4934, tekst: 0 },
    { datum: '2026-12-15', titel: 'Core & flexibiliteit', soort: 'Strength',
      uren: null, meters: null, tekst: null },
    { datum: '2026-12-16', titel: 'Techniek - strides', soort: 'Run',
      uren: 0.5278, meters: 3518, tekst: 1 },
    { datum: '2026-12-18', titel: 'Rustdag', soort: 'Day Off',
      uren: null, meters: null, tekst: null },
  ],
};
const DETAILS = {
  workouts: {
    '2026-12-14': { bron_id: 4103298431, anker: 'hartslag', drempel_hr: 148,
      structuur: [
        { herhaal: 2, stappen: [
          { klasse: 'Active', naam: 'Duur rustig', sec: 900,
            eenheid: 'PercentOfThresholdHr', min: 83, max: 86, doel: 85 },
          { klasse: 'Rest', naam: 'Herstel - wandelen', sec: 60,
            eenheid: 'PercentOfThresholdHr', min: null, max: null, doel: 70 }] },
        { herhaal: 1, stappen: [
          { klasse: 'Active', naam: 'Cool down', sec: 300,
            eenheid: 'PercentOfThresholdHr', min: 70, max: 80, doel: 75 }] },
      ] },
  },
};
// Zoals het er echt in staat: een regel per omschrijving, met een apart
// veld voor coachopmerkingen. Dit stond hier eerst als kale strings, en
// daardoor liet de test een leesfout door — het scherm toonde [object
// Object] zodra de echte teksten erin kwamen.
const TEKSTEN = { teksten: [
  { tekst: 'Doel: rustige duurtraining...', coach: null },
  { tekst: 'Looptechniek-training...', coach: 'Rustig aan de eerste keer.' },
] };

const zet = () => globalThis.__testStorage.reset({
  [PLAN_KEY]: JSON.stringify(PLAN),
  [DETAIL_KEY]: JSON.stringify(DETAILS),
  [TEKST_KEY]: JSON.stringify(TEKSTEN),
});

// ─────────────────────────────────────────────────────────────────
S('1 · De eenheden van de bron, leesbaar gemaakt op één plek');

ok('decimale uren worden minuten', minuten({ uren: 0.6167 }) === 37,
  String(minuten({ uren: 0.6167 })));
ok('meters worden kilometers met één decimaal', km({ meters: 4934 }) === 4.9,
  String(km({ meters: 4934 })));
ok('het tempo volgt uit duur en afstand',
  tempoPerKm({ uren: 0.6167, meters: 4934 }) === '7:30',
  tempoPerKm({ uren: 0.6167, meters: 4934 }));
// Nulls zijn onbekend en worden geen nul. Een krachttraining zonder duur
// is niet een training van nul minuten.
ok('onbekende duur blijft onbekend', minuten({ uren: null }) === null,
  String(minuten({ uren: null })));
ok('en onbekende afstand ook', km({ meters: null }) === null,
  String(km({ meters: null })));
ok('zonder beide is er geen tempo', tempoPerKm({ uren: null, meters: null }) === null,
  String(tempoPerKm({ uren: null, meters: null })));

// ─────────────────────────────────────────────────────────────────
S('2 · Wat staat er op een dag');

{
  zet();
  const d = planOp('2026-12-14');
  ok('de training wordt gevonden', d?.titel === 'Duur rustig', JSON.stringify(d?.titel));
  ok('met 37 minuten en 4,9 km', d.minuten === 37 && d.km === 4.9,
    `${d.minuten} / ${d.km}`);
  ok('en het tempo erbij', d.tempo === '7:30', d.tempo);
  ok('de stappen zijn bekend voor deze dag', d.stappenBekend === true,
    String(d.stappenBekend));
  ok('met twee blokken, waarvan het eerste 2× herhaalt',
    d.stappen.length === 2 && d.stappen[0].herhaal === 2,
    JSON.stringify(d.stappen.map(x => x.herhaal)));
  ok('het anker is hartslag met de drempel van het plan',
    d.anker === 'hartslag' && d.drempelHr === 148, `${d.anker} / ${d.drempelHr}`);
  ok('en de toelichting van Science2Move staat erbij',
    /rustige duurtraining/.test(d.toelichting || ''), d.toelichting);
  // Een tekst is een object, geen string: zonder deze controle levert de
  // lezer het hele object aan het scherm en staat er [object Object].
  ok('en het is de tekst zelf, niet het hele object',
    typeof d.toelichting === 'string', typeof d.toelichting);
  ok('een coachopmerking komt apart mee als die er is',
    planOp('2026-12-16').toelichtingCoach === 'Rustig aan de eerste keer.',
    String(planOp('2026-12-16').toelichtingCoach));
}

{
  zet();
  // De dag waarvan de stappen níet in de export zitten. Dit is de
  // belangrijkste test van dit bestand.
  const d = planOp('2026-12-16');
  ok('de training staat er', d?.titel === 'Techniek - strides', d?.titel);
  ok('maar de stappen zijn niet bekend', d.stappenBekend === false,
    String(d.stappenBekend));
  ok('en er wordt niets verzonnen', d.stappen === null, JSON.stringify(d.stappen));
  ok('het anker is dan ook onbekend', d.anker === null, String(d.anker));
}

{
  zet();
  const k = planOp('2026-12-15');
  ok('een krachttraining heeft geen duur', k.minuten === null, String(k.minuten));
  ok('en geen oefeningen', k.stappenBekend === false, String(k.stappenBekend));
  ok('en geen toelichting', k.toelichting === null, String(k.toelichting));
}

{
  zet();
  ok('een dag buiten het plan geeft niets', planOp('2026-12-17') === null,
    JSON.stringify(planOp('2026-12-17')));
}

{
  globalThis.__testStorage.reset({});
  ok('zonder ingelezen plan geeft een dag niets', planOp('2026-12-14') === null,
    JSON.stringify(planOp('2026-12-14')));
}

// ─────────────────────────────────────────────────────────────────
S('3 · De week vooruit');

{
  zet();
  const w = planWeek({ currentDate: '2026-12-14', dagen: 7 });
  ok('zeven dagen', w.known && w.dagen.length === 7, String(w.dagen?.length));
  ok('vandaag is gemarkeerd', w.dagen[0].isVandaag === true,
    String(w.dagen[0].isVandaag));
  ok('de dag zonder plan staat er leeg bij, niet weggelaten',
    w.dagen[3].datum === '2026-12-17' && w.dagen[3].plan === null,
    JSON.stringify(w.dagen[3]));
  ok('veertien dagen kan ook',
    planWeek({ currentDate: '2026-12-14', dagen: 14 }).dagen.length === 14);
}

{
  zet();
  // Vóór de start dekt het plan niets, en dat moet er staan.
  const v = planWeek({ currentDate: '2026-12-10' });
  ok('vóór de startdatum zegt hij dat', v.voorStart === true, String(v.voorStart));
  ok('met het aantal dagen tot de start', v.dagenTotStart === 4,
    String(v.dagenTotStart));
  ok('en de uitleg erbij', /begint op 2026-12-14/.test(v.rand || ''), v.rand);
}

{
  zet();
  // Na 3 april is het plan uit. Het mag niet stil doorlopen of herhalen —
  // dat staat expliciet in haar opdracht.
  const n = planWeek({ currentDate: '2027-04-10' });
  ok('na het einde zegt hij dat ook', n.naEinde === true, String(n.naEinde));
  ok('en dat een vervolg een eigen keuze is',
    /geen automatisch vervolg/.test(n.rand || ''), n.rand);
  ok('er staat dan geen training meer',
    n.dagen.every(d => d.plan === null), JSON.stringify(n.dagen.map(d => !!d.plan)));
}

{
  globalThis.__testStorage.reset({});
  const w = planWeek({ currentDate: '2026-12-14' });
  ok('zonder plan zegt de week dat eerlijk', w.known === false, JSON.stringify(w));
  ok('en waarom', /nog niet ingelezen/.test(w.waarom), w.waarom);
}

// ─────────────────────────────────────────────────────────────────
S('4 · Waar je in de zestien weken zit');

{
  zet();
  const v = planVoortgang({ currentDate: '2026-12-16' });
  ok('het plan heeft vier items in deze test', v.items === 4, String(v.items));
  ok('twee dagen zijn geweest', v.gehad === 2, String(v.gehad));
  ok('één van de twee loopdagen', v.loopdagenGehad === 1, String(v.loopdagenGehad));
  ok('en de loopminuten tellen alleen de geweest-dagen',
    v.loopminutenGehad === 37, String(v.loopminutenGehad));
}

// ─────────────────────────────────────────────────────────────────
S('5 · De drempel van het plan staat los');

ok(`het plan rekent met ${PLAN_DREMPEL_HR}`, PLAN_DREMPEL_HR === 148,
  String(PLAN_DREMPEL_HR));
// Dit is geen rekentest maar een afspraak die vastgelegd hoort te zijn:
// haar CPET gaf VT2 156 en de app meet rond 158. Zou deze module die
// getallen gelijktrekken, dan verandert er stil iets in haar training.
ok('en dat is niet haar CPET-VT2 van 156', PLAN_DREMPEL_HR !== 156);
ok('en niet de werkdrempel van ongeveer 158', PLAN_DREMPEL_HR !== 158);

// ─────────────────────────────────────────────────────────────────
S('6 · Het blok uitstellen zonder het plan te herschrijven');

// Zij stelde haar halvemarathonblok uit: het stond op maandag 14
// december en begint op donderdag 17 december. Het plan zelf mag daar
// niet voor herschreven worden — dat draagt het label "onveranderlijk
// origineel". De verschuiving staat apart en wordt bij het lezen
// toegepast.
//
// De twee dingen die hier echt fout kunnen gaan, en daarom allebei een
// eigen controle krijgen: een tweede uitstel dat op een al verschoven
// basis rekent, en details die bij het opschuiven over elkaar heen
// vallen.

const DETAILS_TWEE = {
  workouts: {
    '2026-12-14': { anker: 'hartslag', drempel_hr: 148, structuur: ['eerste'] },
    '2026-12-16': { anker: 'tempo', drempel_tempo_ms: 2.68224, structuur: ['tweede'] },
    '2026-12-19': { anker: 'hartslag', drempel_hr: 148, structuur: ['derde'] },
  },
};
const zetMetStart = (start) => globalThis.__testStorage.reset({
  [PLAN_KEY]: JSON.stringify(PLAN),
  [DETAIL_KEY]: JSON.stringify(DETAILS_TWEE),
  [TEKST_KEY]: JSON.stringify(TEKSTEN),
  ...(start ? { [START_KEY]: JSON.stringify({ start }) } : {}),
});

{
  zetMetStart(null);
  ok('zonder startdatum verschuift er niets', verschuiving() === 0,
    String(verschuiving()));
  ok('en het plan begint gewoon op 14 december',
    loadPlan().items[0].datum === '2026-12-14', loadPlan().items[0].datum);
}

{
  zetMetStart('2026-12-17');
  ok('met startdatum 17 december is de verschuiving drie dagen',
    verschuiving() === 3, String(verschuiving()));

  const p = loadPlan();
  ok('de eerste sessie staat op donderdag 17 december',
    p.items[0].datum === '2026-12-17', p.items[0].datum);
  ok('en 17 december is ook echt een donderdag',
    new Date('2026-12-17T12:00:00').getDay() === 4);
  ok('de oorspronkelijke datum blijft op de kaart staan',
    p.items[0].origineleDatum === '2026-12-14', p.items[0].origineleDatum);
  ok('de bronperiode schuift mee',
    p.bronperiode.van === '2026-12-17' && p.bronperiode.tot === '2027-04-06',
    `${p.bronperiode.van} … ${p.bronperiode.tot}`);
  ok('en de oorspronkelijke bronperiode is nog te zien',
    p.origineleBronperiode.van === '2026-12-14', p.origineleBronperiode?.van);

  // Het origineel in de opslag blijft het origineel. Dit is de hele
  // reden dat de verschuiving apart staat.
  ok('het opgeslagen plan is niet aangeraakt',
    loadOrigineelPlan().items[0].datum === '2026-12-14'
    && loadOrigineelPlan().bronperiode.van === '2026-12-14',
    loadOrigineelPlan().items[0].datum);

  // De sessie van maandag staat nu op donderdag, met dezelfde inhoud.
  const do17 = planOp('2026-12-17');
  ok('op 17 december staat de duurloop van 37 minuten',
    do17?.titel === 'Duur rustig' && do17?.minuten === 37,
    `${do17?.titel} · ${do17?.minuten}`);
  ok('en op 14 december staat niets meer', planOp('2026-12-14') === null);
}

{
  // De collisietest. Oud 16 dec wordt nieuw 19 dec, en oud 19 dec
  // bestond al. Sleutel voor sleutel verzetten zou er één overschrijven.
  zetMetStart('2026-12-17');
  const w = loadDetails().workouts;
  ok('alle drie de uitgewerkte sessies overleven de verschuiving',
    Object.keys(w).length === 3, Object.keys(w).join(' '));
  ok('17 december draagt de stappen van de oude 14e',
    w['2026-12-17']?.structuur?.[0] === 'eerste', JSON.stringify(w['2026-12-17']));
  ok('19 december draagt die van de oude 16e en niet die van de oude 19e',
    w['2026-12-19']?.structuur?.[0] === 'tweede', JSON.stringify(w['2026-12-19']));
  ok('en de oude 19e staat nu op 22 december',
    w['2026-12-22']?.structuur?.[0] === 'derde', JSON.stringify(w['2026-12-22']));
  ok('de stappen horen bij de dag waar de sessie nu staat',
    planOp('2026-12-17')?.stappenBekend === true
    && planOp('2026-12-14')?.stappenBekend !== true);
}

{
  // Nog een keer uitstellen rekent vanaf het origineel en niet vanaf de
  // vorige verschuiving. Zou dat wel gebeuren, dan zou 21 december
  // stiekem 24 december worden.
  zetMetStart('2026-12-21');
  ok('een tweede uitstel stapelt niet op het eerste',
    verschuiving() === 7, String(verschuiving()));
  ok('en de eerste sessie staat dan op 21 december, niet op de 24e',
    loadPlan().items[0].datum === '2026-12-21', loadPlan().items[0].datum);
}

{
  // De week en de randen moeten de datums noemen die voor haar gelden.
  zetMetStart('2026-12-17');
  const w = planWeek({ currentDate: '2026-12-15' });
  ok('vóór de nieuwe startdatum meldt de week dat het nog niet begonnen is',
    w.voorStart === true && w.dagenTotStart === 2, String(w.dagenTotStart));
  ok('en de randtekst noemt 17 december en niet 14 december',
    /2026-12-17/.test(w.rand || '') && !/2026-12-14/.test(w.rand || ''), w.rand);
}

// ─────────────────────────────────────────────────────────────────
S('7 · De krachtdagen, die Science2Move leeg laat');

// Zij vroeg de core-oefeningen uit de WhatsApp van Cathelijne en uit
// TrainingPeaks toe te voegen. In geen van beide stonden ze: elke
// Strength-rij in de exports heeft een lege omschrijving en de 29
// bijlagen zijn uit de WhatsApp gestript. De oefeningen komen uit de
// oefenbibliotheek van haar trainingsregister, samengesteld uit haar
// eigen historie bij Cathelijne.
//
// Wat hier bewaakt wordt is dus niet of de oefeningen kloppen, maar dat
// ze niet doorgaan voor een Science2Move-voorschrift en dat de app er
// zelf geen bij verzint.

const KRACHT = {
  herkomst: 'voorstel op basis van Cathelijne',
  waarschuwing: 'Geen origineel Science2Move-voorschrift.',
  regels: [{ regel: 'Op tijd maximaal 60 seconden, op herhaling maximaal 20, en alles twee keer.',
    wie: 'Cathelijne', wanneer: '2022-11-22' }],
  koppeling: { 'Core & flexibiliteit': 'A', 'Kracht- & coretraining': 'B' },
  blokken: {
    A: { titel: 'Core, mobiliteit en stabiliteit', oefeningen: [
      { naam: 'Dead bug', historisch: 'Opbouwen tot 15 per kant',
        start: '1 x 5 per kant', let_op: 'Neutrale rug', bron: ['2022-11-26'] },
      { naam: 'Zijplank op knie', historisch: '2 sets; maximaal 60 sec',
        start: '1 x 10 sec per kant', let_op: 'Adem door', bron: ['2022-11-26'] },
    ] },
    B: { titel: 'Kracht en core', oefeningen: [
      { naam: 'Reverse lunge', historisch: 'Maximaal 20',
        start: '1 x 5 per kant, zonder gewicht', let_op: 'Steun indien nodig',
        bron: ['2023-09-18'] },
    ] },
    later: { titel: 'Alleen bij passende belastbaarheid', oefeningen: [
      { naam: 'Squat jump / hops', start: 'Pas na passende belastbaarheid',
        bron: ['2024-08-11'] },
    ] },
  },
};
const zetMetKracht = (bib) => globalThis.__testStorage.reset({
  [PLAN_KEY]: JSON.stringify(PLAN),
  [DETAIL_KEY]: JSON.stringify(DETAILS),
  [TEKST_KEY]: JSON.stringify(TEKSTEN),
  ...(bib ? { [KRACHT_KEY]: JSON.stringify(bib) } : {}),
});

{
  zetMetKracht(null);
  ok('zonder bibliotheek blijft de krachtdag leeg',
    planOp('2026-12-15')?.kracht === null);
}

{
  zetMetKracht(KRACHT);
  const k = planOp('2026-12-15')?.kracht;
  ok('"Core & flexibiliteit" krijgt blok A', k?.blok === 'A', k?.blok);
  ok('met de titel uit de bibliotheek',
    k?.titel === 'Core, mobiliteit en stabiliteit', k?.titel);
  ok('en de twee oefeningen die erin staan', k?.oefeningen?.length === 2,
    String(k?.oefeningen?.length));
  ok('elke oefening heeft een naam, een startvariant en een brondatum',
    k.oefeningen.every(o => o.naam && o.start && Array.isArray(o.bron) && o.bron.length),
    JSON.stringify(k.oefeningen.map(o => [o.naam, o.start, o.bron])));

  // Het historische aantal is waar zij vóór long covid stond. Dat mag
  // zichtbaar blijven, maar nooit als het aantal van morgen.
  const db = k.oefeningen.find(o => o.naam === 'Dead bug');
  ok('het historische aantal staat er los van de startvariant',
    db.historisch === 'Opbouwen tot 15 per kant' && db.start === '1 x 5 per kant',
    `${db.historisch} | ${db.start}`);

  ok('de regels van Cathelijne komen mee', k.regels.length === 1
    && /maximaal 60 seconden/.test(k.regels[0].regel), JSON.stringify(k.regels));
  ok('en de herkomst staat erbij', /Cathelijne/.test(k.herkomst || ''), k.herkomst);

  // Dit is de kern: een persoonlijke invulling naast het plan maakt het
  // plan niet ineens wél uitgewerkt.
  ok('de dag telt nog steeds als "geen Science2Move-stappen"',
    planOp('2026-12-15')?.stappenBekend === false,
    String(planOp('2026-12-15')?.stappenBekend));
}

{
  zetMetKracht(KRACHT);
  ok('een loopdag krijgt geen krachtoefeningen',
    planOp('2026-12-14')?.kracht === null);
  ok('en een rustdag ook niet', planOp('2026-12-18')?.kracht === null);

  // Geen gok op een titel die niet in de koppeling staat. Een volgend
  // blok met andere namen hoort niets te krijgen, geen benadering.
  ok('een onbekende krachttitel krijgt niets in plaats van een gok',
    krachtVoor({ soort: 'Strength', titel: 'Iets anders' }, KRACHT) === null);
  ok('blok B hoort bij "Kracht- & coretraining"',
    krachtVoor({ soort: 'Strength', titel: 'Kracht- & coretraining' }, KRACHT)?.blok === 'B');
  ok('en het later-blok reist mee zonder in de dag te staan',
    krachtVoor({ soort: 'Strength', titel: 'Core & flexibiliteit' }, KRACHT)
      ?.later?.oefeningen?.length === 1);
}

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
