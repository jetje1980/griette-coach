// De finishfoto en de maandmijlpalen.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Zij vroeg om een koelkastfoto: elke dag kunnen kijken waar je naartoe
// streeft, met de ideale tijd, hartslag, zelfzorg, figuur en gewicht. En
// om mijlpalen per maand, uit haar eigen Trello.
//
// Twee dingen die daarbij makkelijk fout gaan en die hier vastliggen:
//
//   1. De toon. Zij koos die expliciet: "eerder laten verlangen" — dus
//      niet "nog 7,2 kg te gaan" maar wat het ís als het er staat. Het
//      verschil zit in één woord en het is te testen, dus wordt het
//      getest.
//   2. De ouderdom van de mijlpalen. De app kan Trello niet lezen; die
//      lijst wordt door een sessie gevuld. Een lijst die stil veroudert
//      is erger dan geen lijst, want dan werkt zij naar een datum toe
//      die al verschoven is.

import './_storage-stub.js';
import { streefbeeld, loadDoelfoto, saveDoelfoto } from '../../src/streefbeeld.js';
import { maandBeeld, coachRegel, saveMijlpalen, VERS_DAGEN,
  SOORT } from '../../src/mijlpalen.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);
const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
const TODAY = '2027-02-10';
const regel = (b, id) => b.regels.find(r => r.id === id);

// ─────────────────────────────────────────────────────────────────
S('1 · Het streefbeeld: vier regels, in haar eigen volgorde');

// Het gewicht komt uit timeline.js, en die leest de dagboeken uit de
// opslag — niet uit een logs-object dat je meegeeft. Dat is met opzet één
// bron, dus zet deze suite de dagboeken in de opslag en niet ernaast.
// (Eerst gaf ik hier `logs` mee en bleef het gewicht leeg: de test keek
// naar een bron die de module niet gebruikt.)
const seedWegingen = (vanaf, kg, dagen = 10, stap = 0.05) => {
  const seed = {};
  for (let i = 0; i < dagen; i++) {
    const d = addDays(vanaf, -i);
    seed[`gc_log_${d}`] = JSON.stringify({ date: d, weight: +(kg + i * stap).toFixed(2),
      hr_rest: 60 });
  }
  globalThis.__testStorage.reset(seed);
  return seed;
};

{
  seedWegingen(TODAY, 60.5);
  const b = streefbeeld({ currentDate: TODAY, logs: {}, races: [] });
  ok('gewicht, figuur en zelfzorg staan er',
    ['gewicht', 'figuur', 'zelfzorg'].every(id => regel(b, id)),
    JSON.stringify(b.regels.map(r => r.id)));
  ok('en de kop is haar eigen zin',
    /Rank, slank en sterk/.test(b.kop), b.kop);

  const g = regel(b, 'gewicht');
  ok('het gewichtsdoel is 55 kg', /55 kg/.test(g.doel), g.doel);
  ok('met de BMI erbij, niet alleen het getal', /BMI/.test(g.wat), g.wat);
  ok('en het zegt wat het ís, niet wat je tekortkomt',
    /Slank, met marge/.test(g.wat), g.wat);
  // De toonregel, en hij is hard: geen "nog ... te gaan".
  ok('nergens staat "nog ... te gaan"',
    !/nog .* te gaan/i.test(JSON.stringify(b.regels)),
    JSON.stringify(b.regels.map(r => r.onderweg)));
  ok('de afstand staat er wel, als afstand tussen jou en het getal',
    /tussen jou en dat getal/.test(g.onderweg || ''), g.onderweg);

  const f = regel(b, 'figuur');
  ok('het figuurdoel is dij 52 en arm 27',
    /dij 52/.test(f.doel) && /arm 27/.test(f.doel), f.doel);
  ok('en het legt uit waarom dat de toets is',
    /slank en alleen kleiner/.test(f.wat), f.wat);
  ok('zonder meting zegt het dat dit het ijkpunt wordt',
    /ijkpunt/.test(f.onderweg || ''), f.onderweg);
}

{
  // Staat zij al op haar doel, dan is er geen afstand meer — en dan hoort
  // er niet alsnog een rekening te staan.
  seedWegingen(TODAY, 55, 8, 0);
  const g = regel(streefbeeld({ currentDate: TODAY, logs: {}, races: [] }), 'gewicht');
  ok('op het doel staat er "Je staat er"', /Je staat er/.test(g.onderweg || ''),
    g.onderweg);
}

{
  // De race komt uit de racedoelen en niet uit een wens die los in de app
  // staat. Zonder doelrace hoort die regel er niet te zijn.
  globalThis.__testStorage.reset({});
  const zonder = streefbeeld({ currentDate: TODAY, logs: {}, races: [] });
  ok('zonder doelrace staat er geen hardloopregel', !regel(zonder, 'hardlopen'),
    JSON.stringify(zonder.regels.map(r => r.id)));

  const met = streefbeeld({ currentDate: TODAY, logs: {},
    races: [{ id: 'r', name: 'Snelle 5 km', distanceKm: 5, targetTimeSec: 30 * 60,
      date: '2027-09-11', type: 'TARGET', enabled: true }] });
  const h = regel(met, 'hardlopen');
  ok('met een doelrace staat de tijd erbij', /5 km in 30:00/.test(h.doel), h.doel);
  ok('en het tempo dat daarbij hoort', /6:00 per kilometer/.test(h.wat), h.wat);
  ok('met het aantal dagen', /\d+ dagen/.test(h.onderweg || ''), h.onderweg);
}

// ─────────────────────────────────────────────────────────────────
S('2 · De koelkastfoto');

{
  globalThis.__testStorage.reset({});
  ok('er staat er nog geen', loadDoelfoto() === null, JSON.stringify(loadDoelfoto()));
  saveDoelfoto({ date: '2026-11-02', type: 'voor' });
  ok('ze is te kiezen en wordt bewaard',
    loadDoelfoto()?.date === '2026-11-02', JSON.stringify(loadDoelfoto()));
  ok('en komt mee in het beeld',
    streefbeeld({ currentDate: TODAY, logs: {}, races: [] }).doelfoto?.date === '2026-11-02',
    'niet in het beeld');
  saveDoelfoto(null);
  ok('en is weer los te maken', loadDoelfoto() === null, JSON.stringify(loadDoelfoto()));
}

// ─────────────────────────────────────────────────────────────────
S('3 · De mijlpalen van deze maand');

const store = {
  bijgewerkt: `${TODAY}T09:00:00.000Z`,
  maanden: {
    '2027-02': { gewichtDoel: 60.5, kop: 'De maand zonder agenda.',
      mijlpalen: [
        { datum: '2027-02-08', wat: 'Teambegeleiding', soort: 'werk' },
        { datum: '2027-02-13', wat: 'Sneeuwbal Festival', soort: 'festival' },
        { datum: '2027-02-19', wat: 'Voorjaarsvakantie', soort: 'reis' },
      ] },
    '2027-03': { gewichtDoel: 59.5, kop: 'De motor onder 140.',
      mijlpalen: [{ datum: '2027-03-02', wat: 'Werk begint', soort: 'werk' }] },
  },
};

{
  globalThis.__testStorage.reset({});
  const leeg = maandBeeld({ currentDate: TODAY });
  ok('zonder lijst zegt het dat eerlijk', leeg.known === false, JSON.stringify(leeg));
  ok('en waar die lijst vandaan komt', /Trello/.test(leeg.waarom), leeg.waarom);

  saveMijlpalen(store);
  const b = maandBeeld({ currentDate: TODAY });
  ok('de maand wordt gevonden', b.known === true && b.maand === '2027-02',
    JSON.stringify({ known: b.known, maand: b.maand }));
  ok('met de Nederlandse maandnaam', b.maandNaam === 'februari 2027', b.maandNaam);
  ok('en het gewichtsdoel van die maand', b.gewichtDoel === 60.5,
    String(b.gewichtDoel));
  // Een mijlpaal van 8 februari is op 10 februari voorbij: die hoort niet
  // meer in de vooruitblik.
  ok('voorbije mijlpalen vallen weg', b.dezeMaand.length === 2,
    JSON.stringify(b.dezeMaand.map(x => x.datum)));
  ok('de eerstvolgende is het festival',
    b.volgende?.wat === 'Sneeuwbal Festival', JSON.stringify(b.volgende));
  ok('met het aantal dagen erbij', b.volgende?.dagen === 3,
    String(b.volgende?.dagen));
  // Over de maandgrens heen: een datum in maart hoort in februari al in
  // beeld te staan, anders valt de laatste week van elke maand leeg.
  ok('en maart staat er al bij', b.komend.some(x => x.maand === '2027-03'),
    JSON.stringify(b.komend.map(x => `${x.maand}:${x.datum}`)));
}

{
  // Wat een soort met de training doet. Dit is het verschil tussen een
  // kalender en een coach.
  ok('een festival levert een coachregel op',
    /korte nacht/.test(coachRegel({ soort: 'festival', dagen: 3 })?.tekst || ''),
    JSON.stringify(coachRegel({ soort: 'festival', dagen: 3 })));
  ok('een reisdag ook', /wandelen/.test(coachRegel({ soort: 'reis' })?.tekst || ''),
    JSON.stringify(coachRegel({ soort: 'reis' })));
  ok('een race verwijst naar de racekaart',
    /taper/.test(coachRegel({ soort: 'race' })?.tekst || ''),
    JSON.stringify(coachRegel({ soort: 'race' })));
  // En waar niets hoort, staat niets. Een coachregel bij elke datum maakt
  // ze allemaal even belangrijk, en dan leest ze geen enkele meer.
  ok('maar iets persoonlijks krijgt geen regel',
    coachRegel({ soort: 'persoonlijk' }) === null,
    JSON.stringify(coachRegel({ soort: 'persoonlijk' })));
  ok('en een onbekende soort valt terug op persoonlijk',
    SOORT.persoonlijk.coach === null, 'persoonlijk heeft geen coachregel');
}

{
  // Een oude lijst. Dit is de belangrijkste test van dit bestand: de app
  // kan Trello niet lezen, dus moet hij zeggen hoe oud zijn kennis is.
  globalThis.__testStorage.reset({});
  saveMijlpalen({ ...store,
    bijgewerkt: `${addDays(TODAY, -(VERS_DAGEN + 1))}T09:00:00.000Z` });
  const oud = maandBeeld({ currentDate: TODAY });
  ok(`een lijst van ${VERS_DAGEN + 1} dagen oud heet niet vers`,
    oud.vers === false, String(oud.vers));
  ok('en zegt dat er iets kan missen',
    /nog niet alles/.test(oud.verouderd || ''), oud.verouderd);

  globalThis.__testStorage.reset({});
  saveMijlpalen({ ...store, bijgewerkt: `${addDays(TODAY, -VERS_DAGEN)}T09:00:00.000Z` });
  const net = maandBeeld({ currentDate: TODAY });
  ok(`precies ${VERS_DAGEN} dagen is nog vers`, net.vers === true, String(net.vers));
  ok('en dan staat er geen waarschuwing', net.verouderd === null,
    String(net.verouderd));
}

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
