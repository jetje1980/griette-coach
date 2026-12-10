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
  PLAN_DREMPEL_HR, PLAN_KEY, DETAIL_KEY, TEKST_KEY } from '../../src/science2move.js';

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

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
