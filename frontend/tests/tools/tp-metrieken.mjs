// ── TrainingPeaks-metrieken naar het dagboek ────────────────────
//
// Vier jaar lichaamsdata uit haar TrainingPeaks-export omzetten naar de
// dagboekvorm van de app (gc_log_<datum>).
//
// HAAR REGEL, EN DIE IS BINDEND
//
// Zij koos: "jouw eigen invoer wint; Garmin vult alleen de dagen waar jij
// niets invulde." Dus voegt dit script per veld samen en nooit per dag:
// stond er op 3 oktober een gewicht van haar en geen rusthartslag, dan
// komt alleen die rusthartslag erbij en blijft haar gewicht staan.
//
// Dat klinkt vanzelfsprekend en is het niet: per dag samenvoegen is één
// regel korter en gooit haar eigen weging weg zodra Garmin die dag ook
// iets wist.
//
// WAT ER NIET WORDT OVERGENOMEN, EN WAAROM
//
// Garmin's Body Battery heet bijna hetzelfde als haar eigen
// `battery_end` — het getal dat zij 's avonds zelf invult — en het is
// iets anders. Het hare is haar lezing van haar dag, Garmin's is een
// schatting uit hartslagvariabiliteit. Die twee op één veld zetten maakt
// de reeks waardeloos: je weet daarna niet meer wat je leest.
//
// Dus gaat Garmin's getal in een eigen veld (garmin_body_battery) en
// wordt er nog niets mee gedaan. Hetzelfde voor stress en de slaapfasen:
// bewaard, niet verzonnen dat ze meetellen.
//
// Gebruik:
//   node tests/tools/tp-metrieken.mjs <map-met-csv's> [--uit <json>]

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Garmin's naam → het veld in haar dagboek. Alleen deze vier worden door
// de app gelezen; de rest staat eronder en wordt bewaard zonder gebruik.
const GEBRUIKT = {
  'Weight Kilograms': { veld: 'weight', rond: 1 },
  Pulse: { veld: 'hr_rest', rond: 0 },
  HRV: { veld: 'hrv', rond: 0 },
  'Sleep Hours': { veld: 'sleep_hours', rond: 2 },
};
// Twee metrieken staan niet als getal in de export maar als samenvatting:
// "Min : 5 / Max : 37 / Avg : 15". Die drie zijn elk iets anders — het
// dal, het plafond en het gemiddelde van die dag — en samenpersen tot
// één getal gooit precies weg wat ze zeggen. Dus alle drie apart.
const SAMENGESTELD = {
  'Body Battery': 'garmin_batterij',
  'Stress Level': 'garmin_stress',
};
const BEWAARD = {
  'Time In Deep Sleep': { veld: 'garmin_slaap_diep', rond: 2 },
  'Time In REM Sleep': { veld: 'garmin_slaap_rem', rond: 2 },
  'Time In Light Sleep': { veld: 'garmin_slaap_licht', rond: 2 },
  'Time Awake': { veld: 'garmin_wakker', rond: 2 },
};
const ALLE = { ...GEBRUIKT, ...BEWAARD };

// Een eigen CSV-lezer, want deze bestanden zijn simpel en een pakket
// erbij halen voor drie kolommen is overdaad. Wel met aanhalingstekens,
// want die staan er.
function regels(tekst) {
  const uit = [];
  for (const regel of tekst.split(/\r?\n/)) {
    if (!regel.trim()) continue;
    const velden = [];
    let huidig = '', inAanhaling = false;
    for (let i = 0; i < regel.length; i++) {
      const c = regel[i];
      if (c === '"') { inAanhaling = !inAanhaling; continue; }
      if (c === ',' && !inAanhaling) { velden.push(huidig); huidig = ''; continue; }
      huidig += c;
    }
    velden.push(huidig);
    uit.push(velden);
  }
  return uit;
}

const map = process.argv[2];
if (!map) {
  console.error('Gebruik: node tests/tools/tp-metrieken.mjs <map-met-csv\'s> [--uit <json>]');
  process.exit(2);
}
const uitIndex = process.argv.indexOf('--uit');
const uitPad = uitIndex > 0 ? process.argv[uitIndex + 1] : null;

const bestanden = readdirSync(map).filter(f => /metrics.*\.csv$/i.test(f)).sort();
if (!bestanden.length) { console.error(`Geen metrics-CSV in ${map}`); process.exit(2); }

const perDag = new Map();
const onbekend = new Map();
let regelsTotaal = 0, overgenomen = 0;

for (const bestand of bestanden) {
  const rijen = regels(readFileSync(join(map, bestand), 'utf8'));
  const kop = rijen.shift();
  const iTijd = kop.indexOf('Timestamp');
  const iType = kop.indexOf('Type');
  const iWaarde = kop.indexOf('Value');
  if (iTijd < 0 || iType < 0 || iWaarde < 0) {
    console.error(`${bestand}: onverwachte kolommen (${kop.join(', ')})`);
    process.exit(1);
  }
  for (const r of rijen) {
    regelsTotaal += 1;
    const datum = (r[iTijd] || '').slice(0, 10);
    const soort = r[iType];
    const waarde = Number(r[iWaarde]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) continue;
    if (!SAMENGESTELD[soort] && !Number.isFinite(waarde)) continue;
    const samen = SAMENGESTELD[soort];
    if (samen) {
      // Niet elke samenvatting heeft alle drie: Body Battery geeft
      // Min/Max/Avg, Stress Level alleen Max/Avg. Dus per stuk zoeken en
      // niet één patroon op beide proberen — anders valt de helft stil
      // onder "onleesbaar" en mist er een jaar aan stressgetallen.
      const ruw = r[iWaarde] || '';
      const getal = (naam) => {
        const m = new RegExp(`${naam}\\s*:\\s*(-?\\d+(?:[.,]\\d+)?)`, 'i').exec(ruw);
        return m ? Number(m[1].replace(',', '.')) : null;
      };
      const stukken = { min: getal('Min'), max: getal('Max'), gem: getal('Avg') };
      const gevonden = Object.entries(stukken).filter(([, v]) => v != null);
      if (!gevonden.length) { onbekend.set(`${soort} (onleesbaar)`,
        (onbekend.get(`${soort} (onleesbaar)`) || 0) + 1); continue; }
      if (!perDag.has(datum)) perDag.set(datum, {});
      const dag = perDag.get(datum);
      for (const [naam, v] of gevonden) dag[`${samen}_${naam}`] = v;
      overgenomen += gevonden.length;
      continue;
    }
    const doel = ALLE[soort];
    if (!doel) { onbekend.set(soort, (onbekend.get(soort) || 0) + 1); continue; }
    if (!perDag.has(datum)) perDag.set(datum, {});
    const dag = perDag.get(datum);
    // Dezelfde dag twee keer dezelfde meting: de laatste is de nieuwste
    // export, en die wint. De vijf bestanden overlappen aan de randen.
    dag[doel.veld] = +waarde.toFixed(doel.rond);
    overgenomen += 1;
  }
}

const datums = [...perDag.keys()].sort();
const velden = {};
for (const dag of perDag.values()) {
  for (const k of Object.keys(dag)) velden[k] = (velden[k] || 0) + 1;
}

console.log(`${bestanden.length} bestanden · ${regelsTotaal} regels · `
  + `${overgenomen} metingen over ${datums.length} dagen`);
console.log(`van ${datums[0]} tot ${datums[datums.length - 1]}`);
console.log('\nper veld:');
for (const [k, n] of Object.entries(velden).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${GEBRUIKT[Object.keys(GEBRUIKT).find(x => GEBRUIKT[x].veld === k)]
    ? '▸ gebruikt ' : '  bewaard  '}${k.padEnd(22)} ${n}`);
}
if (onbekend.size) {
  console.log('\nniet overgenomen (geen veld in de app):');
  for (const [k, n] of onbekend) console.log(`  ${k.padEnd(24)} ${n}`);
}

if (uitPad) {
  const uit = {};
  for (const d of datums) uit[d] = perDag.get(d);
  writeFileSync(uitPad, JSON.stringify(uit, null, 0));
  console.log(`\n→ ${uitPad}`);
}
