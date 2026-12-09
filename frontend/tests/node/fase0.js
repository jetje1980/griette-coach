// Fase 0: meten zonder een achterstand te maken.
//
// Twee dingen moeten hier vastliggen, en ze zijn allebei een reactie op
// iets dat vandaag misging.
//
// Eerst: niets zeggen zolang je het niet weet. Eerder deze week bouwde ik
// een lijn door haar hartslagblokken die vijf slagen verschil voorspelde
// over vijfenzeventig seconden per kilometer, en een argument op een
// challenge-streak van "48 van 48" die in werkelijkheid 15 van 48 was.
// Beide keren sprak ik uit wat het getal leek te zeggen in plaats van wat
// het kon dragen.
//
// En: nergens een achterstand. Zij heeft chronisch schuldgevoel en
// verzandt daarin. Een teller die zegt "7 van de 28" is een achterstand,
// ook als hij vriendelijk bedoeld is.

import './_storage-stub.js';
import { voortgang, energieBeeld, fase0Dag, compleet, VELDEN, FASE0_START }
  from '../../src/fase0.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 220)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

// n dagen vanaf de start, met een opgegeven patroon.
function wereld(rijen) {
  const logs = {};
  rijen.forEach((r, i) => {
    const datum = addDays(FASE0_START, i);
    logs[datum] = {
      date: datum,
      ...(r.batterij != null ? { [VELDEN.BATTERIJ]: r.batterij } : {}),
      ...(r.alleen != null ? { [VELDEN.ALLEEN]: r.alleen } : {}),
      ...(r.afspraken != null ? { [VELDEN.AFSPRAKEN]: r.afspraken } : {}),
    };
  });
  return { logs, laatste: addDays(FASE0_START, rijen.length - 1) };
}

console.log('\n████ Fase 0 — waar gaat de energie heen ████');

S('1 · Een dag telt pas mee als alle drie de velden er staan');
{
  const { logs } = wereld([{ batterij: 20, alleen: 'ja' }]);
  const d = fase0Dag(FASE0_START, logs);
  ok('twee van de drie is niet compleet', !compleet(d),
    JSON.stringify(d));
  const vol = fase0Dag(FASE0_START, {
    [FASE0_START]: { [VELDEN.BATTERIJ]: 20, [VELDEN.ALLEEN]: 'ja', [VELDEN.AFSPRAKEN]: 0 },
  });
  ok('alle drie wel', compleet(vol), JSON.stringify(vol));
  ok('en batterij nul telt gewoon mee', compleet(fase0Dag(FASE0_START, {
    [FASE0_START]: { [VELDEN.BATTERIJ]: 0, [VELDEN.ALLEEN]: 'nee', [VELDEN.AFSPRAKEN]: 3 },
  })), 'nul is een meting, geen ontbrekende waarde');
}

S('2 · De teller loopt op, hij telt niet af');
{
  const { logs, laatste } = wereld([
    { batterij: 20, alleen: 'ja', afspraken: 0 },
    {},
    { batterij: 10, alleen: 'nee', afspraken: 3 },
  ]);
  const v = voortgang({ currentDate: laatste, logs });
  ok('gemeten dagen worden geteld', v.gemeten === 2, String(v.gemeten));
  ok('de kop noemt wat er is, niet wat ontbreekt',
    /2 dagen gemeten/.test(v.kop) && !/van de|achter|nog \d+ te gaan/i.test(v.kop), v.kop);
  ok('en er staat geen percentage of doelaantal in',
    !/%/.test(v.kop) && !/28/.test(v.kop), v.kop);
}

S('3 · Onder tien gekoppelde dagen zegt hij niets over verbanden');
{
  const rijen = [];
  for (let i = 0; i < 9; i++) {
    rijen.push({ batterij: i % 2 ? 50 : 5, alleen: i % 2 ? 'ja' : 'nee', afspraken: i % 2 ? 0 : 3 });
  }
  const { logs, laatste } = wereld(rijen);
  const e = energieBeeld({ currentDate: laatste, logs });
  ok('negen dagen met een enorm verschil levert nog geen uitspraak op',
    !e.known, JSON.stringify({ known: e.known, gemeten: e.gemeten }));
  ok('maar hij zegt wel hoeveel er al staan', /9 dagen gemeten/.test(e.kop), e.kop);
}

S('4 · Vanaf tien dagen wel, en dan met de juiste richting');
{
  const rijen = [];
  for (let i = 0; i < 12; i++) {
    const alleenDag = i % 2 === 0;
    rijen.push({
      batterij: alleenDag ? 45 : 8,
      alleen: alleenDag ? 'ja' : 'nee',
      afspraken: alleenDag ? 0 : 3,
    });
  }
  const { logs, laatste } = wereld(rijen);
  const e = energieBeeld({ currentDate: laatste, logs });
  ok('twaalf dagen is genoeg', e.known, JSON.stringify({ gemeten: e.gemeten }));
  const alleen = e.groepen.find(g => g.waarde === 'ja');
  const mensen = e.groepen.find(g => g.waarde === 'nee');
  ok('de groepen krijgen hun eigen gemiddelde',
    alleen?.batterij === 45 && mensen?.batterij === 8,
    JSON.stringify({ alleen: alleen?.batterij, mensen: mensen?.batterij }));
  ok('het verschil wordt benoemd en wijst de goede kant op',
    e.verschil === 37 && /37 punten lager/.test(e.kop), `${e.verschil} · ${e.kop}`);
}

S('5 · Een klein verschil wordt geen groot verhaal');
{
  const rijen = [];
  for (let i = 0; i < 12; i++) {
    const alleenDag = i % 2 === 0;
    // Drie punten verschil: ruis op deze aantallen.
    rijen.push({ batterij: alleenDag ? 20 : 17,
      alleen: alleenDag ? 'ja' : 'nee', afspraken: alleenDag ? 0 : 2 });
  }
  const { logs, laatste } = wereld(rijen);
  const e = energieBeeld({ currentDate: laatste, logs });
  ok('drie punten verschil heet weinig, geen bevinding',
    /scheelt het weinig/.test(e.kop), e.kop);
}

S('6 · Een groep met minder dan drie dagen doet niet mee aan de vergelijking');
{
  const rijen = [];
  for (let i = 0; i < 11; i++) rijen.push({ batterij: 30, alleen: 'ja', afspraken: 0 });
  // Eén enkele dag met mensen, met een extreme waarde.
  rijen.push({ batterij: 0, alleen: 'nee', afspraken: 3 });
  const { logs, laatste } = wereld(rijen);
  const e = energieBeeld({ currentDate: laatste, logs });
  ok('één uitschieter wordt geen conclusie',
    e.verschil == null && /te weinig dagen per soort/.test(e.kop), `${e.verschil} · ${e.kop}`);
  ok('maar de dag staat er wel bij als groep',
    e.groepen.some(g => g.waarde === 'nee' && g.n === 1),
    JSON.stringify(e.groepen.map(g => [g.waarde, g.n])));
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
