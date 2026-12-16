// Haalt de app écht alles op uit de cloud, of de eerste duizend?
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// restoreFromCloud deed één select zonder bereik. Supabase geeft dan
// maximaal duizend rijen terug — zonder fout, zonder waarschuwing. Je
// krijgt een antwoord dat eruitziet als het hele antwoord.
//
// Er stonden 1606 rijen. Ruim zeshonderd daglogboeken kwamen dus nooit
// aan. Op het oude webadres viel dat niet op, want die browser was in de
// loop van maanden zelf volgelopen; de verhuizing naar een nieuw adres
// begon met een lege browser en legde het bloot. "Toen & nu" vergeleek
// 24 metingen waar er 75 waren en zei daardoor iets anders dan de
// gegevens.
//
// Dit is het soort fout dat niet hard stukgaat maar stil liegt, en
// precies daarom hoort er een toets op. De lus staat los van de
// verbinding zodat hij hier na te rekenen is.
// ─────────────────────────────────────────────────────────────────

import './_storage-stub.js';
import { allePaginas } from '../../src/sync.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

// Een nagebootste bron die zich net zo gedraagt als Supabase: nooit meer
// dan `pagina` rijen per keer, ook niet als je er meer vraagt.
function bron(aantal, pagina = 1000) {
  const rijen = Array.from({ length: aantal }, (_, i) => ({ key: `k${i}` }));
  const aanroepen = [];
  return {
    aanroepen,
    haal: async (van, tot) => {
      aanroepen.push([van, tot]);
      return rijen.slice(van, Math.min(tot + 1, van + pagina));
    },
  };
}

console.log('\n████ Paginering ████\n');

S('1 · Meer dan duizend rijen');
{
  const b = bron(1606);
  const r = await allePaginas(b.haal);
  ok('alle 1606 rijen komen mee', r.length === 1606,
    `kreeg ${r.length} rijen — dit is precies de fout waar deze suite voor bestaat`);
  ok('en in twee bladzijden', b.aanroepen.length === 2,
    `${b.aanroepen.length} aanroepen: ${JSON.stringify(b.aanroepen)}`);
  ok('de tweede bladzijde begint waar de eerste ophield',
    b.aanroepen[1][0] === 1000, JSON.stringify(b.aanroepen[1]));
  ok('geen enkele sleutel komt dubbel terug',
    new Set(r.map(x => x.key)).size === r.length,
    `${r.length} rijen, ${new Set(r.map(x => x.key)).size} unieke sleutels`);
}

S('2 · De randgevallen');
{
  const leeg = await allePaginas(bron(0).haal);
  ok('nul rijen levert een lege lijst', Array.isArray(leeg) && leeg.length === 0,
    `kreeg ${JSON.stringify(leeg)}`);

  const b1 = bron(999);
  const r1 = await allePaginas(b1.haal);
  ok('onder de duizend: één aanroep, alles mee',
    r1.length === 999 && b1.aanroepen.length === 1,
    `${r1.length} rijen in ${b1.aanroepen.length} aanroepen`);

  // Precies duizend is het gemene geval: de eerste bladzijde is vol, dus
  // er moet nog een keer gevraagd worden ook al komt er niets meer.
  const b2 = bron(1000);
  const r2 = await allePaginas(b2.haal);
  ok('precies duizend: tweede aanroep bevestigt dat het op is',
    r2.length === 1000 && b2.aanroepen.length === 2,
    `${r2.length} rijen in ${b2.aanroepen.length} aanroepen`);
}

S('3 · De noodrem');
{
  // Een bron die altijd een volle bladzijde teruggeeft zou de lus
  // eindeloos laten draaien, en dan hangt de app bij het opstarten.
  let n = 0;
  const altijdVol = async () => { n++; return Array.from({ length: 10 }, () => ({ key: `x${n}` })); };
  const r = await allePaginas(altijdVol, { pagina: 10, maxPaginas: 5 });
  ok('een bron die nooit stopt wordt afgekapt', n === 5,
    `${n} aanroepen in plaats van 5 — de lus heeft geen bovengrens`);
  ok('en wat binnen was blijft behouden', r.length === 50, `${r.length} rijen`);
}

console.log(`\n${'█'.repeat(54)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(54));
process.exit(fail ? 1 : 0);
