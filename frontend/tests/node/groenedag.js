// De groene dag: de bodem, niet het doel.
//
// Eén regel draagt dit hele bestand, en hij komt uit haar data: alles
// wat activatie vraagt valt bij haar weg — ook acht minuten bodyweight
// op haar eigen kamer, dat op 31% staat en daalt. Alles wat niets kost
// houdt ze vol: 147 dagboeken, 100 rusthartslagmetingen, 94 wegingen.
//
//   Een groene dag moet haalbaar zijn op je slechtste dag.
//
// En: nergens een tekort. Zij heeft chronisch schuldgevoel en verzandt
// daarin. Een reeks die breekt op één gemiste dag is precies de motor
// daarvan, dus zit de coulance in het ontwerp en niet in haar wilskracht.

import './_storage-stub.js';
import { groeneDag, reeks, bodemGehaald, VRIJE_MISSERS } from '../../src/groenedag.js';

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
const TODAY = '2026-12-20';

// Een reeks dagen opbouwen vanaf n dagen terug tot vandaag.
function reeksLogs(patroon, eind = TODAY) {
  const logs = {};
  patroon.split('').reverse().forEach((c, i) => {
    const d = addDays(eind, -i);
    if (c === 'g') logs[d] = { date: d, hr_rest: 60 };
    else if (c === 'p') logs[d] = { date: d, hr_rest: 60, voorstel_gedaan: true };
    // '.' = niets ingevuld
  });
  return logs;
}

console.log('\n████ De groene dag ████');

S('1 · De bodem is haalbaar op je slechtste dag');
{
  ok('alleen wegen is genoeg', bodemGehaald({ weight: 62.1 }).groen, '');
  ok('alleen je rusthartslag is genoeg', bodemGehaald({ hr_rest: 61 }).groen, '');
  ok('alleen je batterij is genoeg', bodemGehaald({ battery_end: 12 }).groen, '');
  ok('en batterij nul telt ook', bodemGehaald({ battery_end: 0 }).groen,
    'nul is een meting');
  // Dit is het hele punt: geen enkele bodem vraagt beweging.
  ok('een looptraining is nergens voor nodig',
    !bodemGehaald({ voorstel_gedaan: true }).groen,
    'alleen iets doen maakt een dag niet groen — meten wel');
  ok('een lege dag is niet groen', !bodemGehaald({}).groen, '');
}

S('2 · De reeks telt op en breekt niet bij één misser');
{
  const r = groeneDag({ currentDate: TODAY, logs: reeksLogs('ggggg.gggg') });
  ok('tien dagen met één gat blijft één reeks', r.reeks === 10, String(r.reeks));
  ok('en er is nog een vrije dag over deze maand', r.missersOver === 1,
    String(r.missersOver));
}

S('3 · Maar bij de derde misser in een maand houdt hij op');
{
  const r = groeneDag({ currentDate: TODAY, logs: reeksLogs('gg.g.g.gg') });
  ok(`na ${VRIJE_MISSERS + 1} missers breekt hij`, r.reeks < 9, String(r.reeks));
  ok('en dat staat er zonder verwijt',
    !/gemist|gebroken|helaas|jammer/i.test(`${r.kop} ${r.coulance || ''}`),
    `${r.kop} · ${r.coulance}`);
}

S('4 · Een dag die nog bezig is breekt niets');
{
  // Om negen uur 's ochtends heb je nog niets gemist. De reeks van
  // gisteren moet gewoon blijven staan.
  const logs = reeksLogs('ggggg');
  delete logs[TODAY];
  const r = groeneDag({ currentDate: TODAY, logs });
  ok('vandaag nog leeg laat de reeks van gisteren staan', r.reeks === 4,
    String(r.reeks));
  ok('maar vandaag heet niet groen', !r.groen, String(r.groen));
  ok('en er staat wat ervoor nodig is', /één is genoeg/.test(r.hoe || ''), r.hoe);
}

S('5 · De plus is nooit een voorwaarde');
{
  const metPlus = groeneDag({ currentDate: TODAY, logs: reeksLogs('ppp') });
  const zonder = groeneDag({ currentDate: TODAY, logs: reeksLogs('ggg') });
  ok('met en zonder plus is de reeks even lang',
    metPlus.reeks === zonder.reeks, `${metPlus.reeks} / ${zonder.reeks}`);
  ok('de plus wordt wel apart gezien', metPlus.plus && !zonder.plus,
    `${metPlus.plus} / ${zonder.plus}`);
}

S('6 · Nergens een tekort');
{
  const r = groeneDag({ currentDate: TODAY, logs: reeksLogs('g.g') });
  const tekst = [r.kop, r.hoe, r.coulance].filter(Boolean).join(' ');
  ok('geen "x van de y"', !/\d+\s*(van de|\/)\s*\d+/.test(tekst), tekst);
  ok('geen percentage', !/%/.test(tekst), tekst);
  ok('geen inhaal- of achterstandstaal',
    !/inhalen|achterstand|achterop|je mist/i.test(tekst), tekst);
}

S('7 · De coulance is een vangnet, geen aftelklok');
{
  const heel = groeneDag({ currentDate: TODAY, logs: reeksLogs('ggggg') });
  ok('zonder missers wordt hij niet genoemd', heel.coulance === null,
    String(heel.coulance));
  const na1 = groeneDag({ currentDate: TODAY, logs: reeksLogs('gg.gg') });
  ok('na één misser wel, want er is er nog een over', !!na1.coulance,
    String(na1.coulance));
  // En als hij op is, zwijgt hij. "0 vrije dagen over" leest als een
  // waarschuwing, en dat is precies wat dit vangnet moest voorkomen.
  const op = groeneDag({ currentDate: TODAY, logs: reeksLogs('g.g.gg') });
  ok('met nul over zwijgt hij', op.coulance === null, String(op.coulance));
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
