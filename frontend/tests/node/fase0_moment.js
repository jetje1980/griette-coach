// Wanneer vraagt de kaart wat.
//
// Zij koos: 's ochtends de twee dingen die ze dan al weet, 's avonds
// alleen het getal — en die avondtik moet heel klein zijn.
//
// Dat is geen cosmetiek. Haar batterij eindigt rond de tien van de
// honderd, en haar eigen patroon is dat tweede momenten sneuvelen. Als
// de avondkaart er 's avonds uitziet als de ochtendkaart, is hij te
// groot en gebeurt hij niet.

import './_storage-stub.js';
import { watVragen, isAvond, AVOND_VANAF, fase0Dag, VELDEN } from '../../src/fase0.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 200)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const om = u => new Date(2026, 11, 10, u, 0, 0);
const dagMet = (velden) => fase0Dag('2026-12-10', { '2026-12-10': velden });
const LEEG = dagMet({});
const OCHTEND_KLAAR = dagMet({ [VELDEN.ALLEEN]: 'ja', [VELDEN.AFSPRAKEN]: 0 });

console.log('\n████ Fase 0 — wanneer vraagt de kaart wat ████');

S('1 · Overdag geen batterijveld');
{
  const v = watVragen({ dag: LEEG, nu: om(9) });
  ok('om 9 uur staan de twee ochtendvragen er', v.ochtend, JSON.stringify(v));
  ok('en het batterijveld niet', !v.avond, JSON.stringify(v));
  // Een leeg vak dat je niet kunt invullen leest als een gemiste taak, en
  // gemiste taken zijn bij haar het begin van verzanden.
  ok('de vorm heet alleen-ochtend', v.vorm === 'alleen-ochtend', v.vorm);
  ok("om 17 uur nog steeds niet", !watVragen({ dag: LEEG, nu: om(17) }).avond, '');
}

S('2 · Vanaf de avond alleen het getal, als de ochtend klaar is');
{
  const v = watVragen({ dag: OCHTEND_KLAAR, nu: om(AVOND_VANAF) });
  ok('de ochtendvragen verdwijnen', !v.ochtend, JSON.stringify(v));
  ok('en alleen de batterij blijft staan', v.avond, JSON.stringify(v));
  ok('de vorm heet alleen-avond', v.vorm === 'alleen-avond', v.vorm);
  ok('om 22 uur ook', watVragen({ dag: OCHTEND_KLAAR, nu: om(22) }).vorm === 'alleen-avond', '');
}

S('3 · Maar een onbeantwoorde ochtendvraag raak je niet kwijt');
{
  // Een half ingevulde dag is geen klaar-dag: als ze 's ochtends alleen
  // "alleen" aantikte en de afspraken oversloeg, moet die vraag 's avonds
  // alsnog te zien zijn. Data kwijtraken is erger dan één scherm extra.
  const half = dagMet({ [VELDEN.ALLEEN]: 'ja' });
  const v = watVragen({ dag: half, nu: om(20) });
  ok('bij een half ingevulde ochtend staat alles er 20:00 nog', v.ochtend && v.avond,
    JSON.stringify(v));
  ok('en de vorm heet alles', v.vorm === 'alles', v.vorm);
}

S('4 · Een dag uit het verleden toont alles, ongeacht het uur');
{
  const v = watVragen({ dag: OCHTEND_KLAAR, nu: om(9), isVandaag: false });
  ok('om 9 uur een oude dag aanvullen kan volledig', v.ochtend && v.avond,
    JSON.stringify(v));
  ok('want er is geen moment meer om te splitsen', v.vorm === 'alles', v.vorm);
}

S('5 · De grens zelf');
{
  ok(`vóór ${AVOND_VANAF}:00 is het geen avond`, !isAvond(om(AVOND_VANAF - 1)), '');
  ok(`vanaf ${AVOND_VANAF}:00 wel`, isAvond(om(AVOND_VANAF)), '');
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
