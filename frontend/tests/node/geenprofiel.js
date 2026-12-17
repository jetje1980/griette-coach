// Haar gezondheidsprofiel staat in haar opslag, niet in de code.
//
// In src/ai.js stonden haar leeftijd, lengte, diagnoses, medicatie met
// dosering, een operatie, een prikschema en haar vakanties. Het model
// kreeg dat na elke opgeslagen training mee, en het meeste was verlopen.
// Nu leest de AI het profiel uit gc_coach_profiel. Deze suite toetst twee
// dingen: dat die woorden niet terugkomen in de bron, en dat een leeg
// profiel leeg blijft in plaats van ingevuld te worden.
import './_storage-stub.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { profielTekst, PROFIEL_TEKST_KEY } from '../../src/ai.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};

const bron = readFileSync(fileURLToPath(new URL('../../src/ai.js', import.meta.url)), 'utf8');
for (const woord of ['Mounjaro', 'Candesartan', 'ADHD', 'perimenopauze', 'long covid',
  '46 jaar', '163 cm', 'ooglid', 'trouwjurk', 'Ameland']) {
  const regels = bron.split('\n').map((r, i) => [i + 1, r])
    // ADHD hoofdlettergevoelig: adhd_overwhelmed en verwante namen zijn
    // veldnamen in haar opgeslagen daglogs. Die hernoemen breekt haar
    // geschiedenis; de toets gaat over leesbare tekst.
    .filter(([, r]) => woord === 'ADHD' ? r.includes(woord)
      : r.toLowerCase().includes(woord.toLowerCase()));
  ok(`"${woord}" staat niet in ai.js`, regels.length === 0,
    regels.slice(0, 3).map(([n, r]) => `regel ${n}: ${r.trim().slice(0, 80)}`).join(' | '));
}

// runningHistory.js had haar ziekteperiodes, het moment van de diagnose
// en haar oude races met wat er na afloop gebeurde. Zoek naar de vorm,
// niet naar één getal: een lijst met datums en hartslagen, of een
// periode die "ziek" heet.
const rh = readFileSync(fileURLToPath(new URL('../../src/runningHistory.js', import.meta.url)), 'utf8');
for (const [naam, re] of [
  ['geen lijst met historische runs', /export const HISTORICAL_RUNS\s*=/],
  ['geen lijst met ziekteperiodes', /export const PHASES\s*=/],
  ['geen run met datum en hartslag', /date:\s*'20\d\d-\d\d-\d\d',\s*km:/],
  ['geen beschrijving van een terugval of diagnose', /ziekteperiode'|Diagnose en stop|instorten,/],
]) {
  const m = rh.match(re);
  ok(`runningHistory.js: ${naam}`, !m, m ? m[0].slice(0, 80) : '');
}

globalThis.__testStorage.reset({});
const leeg = profielTekst();
ok('zonder profiel zegt de context dat het niet is ingesteld', /niet ingesteld/.test(leeg), leeg);
ok('en dat het model niets moet aannemen', /niet uit van/.test(leeg), leeg);

globalThis.__testStorage.reset({ [PROFIEL_TEKST_KEY]: 'Lengte: test-waarde' });
const vol = profielTekst();
ok('met profiel komt haar eigen tekst in de context', vol.includes('Lengte: test-waarde'), vol);

console.log(`\n${pass} geslaagd, ${fail} mislukt`);
process.exit(fail ? 1 : 0);
