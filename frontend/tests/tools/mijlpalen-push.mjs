// ── "Lees mijn Trello opnieuw" ──────────────────────────────────
//
// Dit script duwt een mijlpalenlijst naar de cloud, zodat hij op haar
// telefoon verschijnt. Het leest Trello niet: dat kan alleen een sessie
// met de Trello-koppeling. Dit is de tweede helft — valideren en zetten.
//
// WAAROM DIT BESTAAT
//
// Zij koos: bijwerken wanneer zij erom vraagt, geen dagelijkse
// achtergrondtaak. Dat betekent dat deze handeling vaak gedaan wordt, en
// elke keer door iemand die het misschien niet eerder deed. Zonder
// draaiboek wordt het elke keer opnieuw bedacht, en dan verschilt het
// formaat per keer — en dan leest de app de ene maand wel en de andere
// niet.
//
// ── Het draaiboek ───────────────────────────────────────────────
//
//  1. Lees haar bord "Griette prive" (trelloReadList → list_by_board) en
//     pak de maandlijsten. Hun naam draagt het gewichtsdoel:
//     "februari 2027 — 60,5 kg (...)".
//  2. Lees per maandlijst de kaarten (trelloReadCard → list_by_list).
//     Een kaart met een datum in de naam is een mijlpaal; een kaart
//     zonder datum is een taak en hoort hier niet.
//  3. Zet elke mijlpaal om naar { datum, wat, soort } met soort uit
//     mijlpalen.js: race · festival · reis · werk · feest · persoonlijk.
//     Kies de soort op wat hij met de training doet, niet op het woord:
//     een verjaardag is 'feest' omdat er laat gegeten wordt, een preek
//     van Duurt is 'persoonlijk' omdat zij dan alleen is.
//  4. Schrijf het geheel naar een JSON-bestand in de vorm hieronder en
//     draai dit script. `bijgewerkt` is vandaag — dat getal bepaalt of
//     de app de lijst vers of verouderd noemt.
//
// ── De vorm ─────────────────────────────────────────────────────
//
//   {
//     "bijgewerkt": "2026-12-10T13:00:00.000Z",
//     "bron": "Trello 'Griette prive' — maandlijsten ...",
//     "maanden": {
//       "2027-02": {
//         "gewichtDoel": 60.5,
//         "kop": "één regel: wat deze maand bijdraagt",
//         "mijlpalen": [{ "datum": "2027-02-13", "wat": "...", "soort": "festival" }]
//       }
//     }
//   }
//
// ── Gebruik ─────────────────────────────────────────────────────
//
//   node tests/tools/mijlpalen-push.mjs <pad-naar-json>
//
// Het script valideert en print de SQL die de gegevens zet. Dat laatste
// met opzet: het schrijft niet zelf naar de database. De sleutel daarvoor
// hoort niet in een scriptje, en de SQL uitvoeren is een handeling die
// iemand bewust doet.

import { readFileSync } from 'node:fs';

const SOORTEN = ['race', 'festival', 'reis', 'werk', 'feest', 'persoonlijk'];
const USER = '667c4193-93b1-4fc2-8ea0-f8b80eca02d1';
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const MAAND = /^\d{4}-\d{2}$/;

const pad = process.argv[2];
if (!pad) {
  console.error('Gebruik: node tests/tools/mijlpalen-push.mjs <pad-naar-json>');
  process.exit(2);
}

let store;
try { store = JSON.parse(readFileSync(pad, 'utf8')); }
catch (e) { console.error(`Kan ${pad} niet lezen als JSON: ${e.message}`); process.exit(2); }

const fouten = [];
const vandaag = new Date().toISOString().slice(0, 10);

if (!store.bijgewerkt) fouten.push('bijgewerkt ontbreekt');
else if (String(store.bijgewerkt).slice(0, 10) > vandaag) {
  fouten.push('bijgewerkt ligt in de toekomst — dan noemt de app een oude lijst vers');
}
if (!store.bron) fouten.push('bron ontbreekt (waar komt deze lijst vandaan?)');
if (!store.maanden || typeof store.maanden !== 'object') fouten.push('maanden ontbreekt');

let aantal = 0;
for (const [sleutel, maand] of Object.entries(store.maanden || {})) {
  if (!MAAND.test(sleutel)) fouten.push(`maandsleutel "${sleutel}" moet JJJJ-MM zijn`);
  if (maand.gewichtDoel != null && !Number.isFinite(maand.gewichtDoel)) {
    fouten.push(`${sleutel}: gewichtDoel is geen getal`);
  }
  for (const m of maand.mijlpalen || []) {
    aantal += 1;
    if (!DATUM.test(m.datum || '')) {
      fouten.push(`${sleutel}: datum "${m.datum}" moet JJJJ-MM-DD zijn`);
    } else if (m.datum.slice(0, 7) !== sleutel) {
      // Anders staat een mijlpaal onder de verkeerde maand en verdwijnt
      // hij uit "deze maand" terwijl hij er wel is.
      fouten.push(`${sleutel}: ${m.datum} hoort niet in deze maand`);
    }
    if (!m.wat) fouten.push(`${sleutel} ${m.datum}: wat ontbreekt`);
    if (!SOORTEN.includes(m.soort)) {
      fouten.push(`${sleutel} ${m.datum}: soort "${m.soort}" moet een van `
        + `${SOORTEN.join(', ')} zijn`);
    }
  }
}

if (fouten.length) {
  console.error(`\n${fouten.length} probleem(en):`);
  for (const f of fouten) console.error(`  · ${f}`);
  process.exit(1);
}

const compact = JSON.stringify(store);
const esc = compact.replace(/'/g, "''");
console.log(`-- ${aantal} mijlpalen in ${Object.keys(store.maanden).length} maanden, `
  + `bijgewerkt ${String(store.bijgewerkt).slice(0, 10)}`);
console.log(`-- Voer dit uit op project osuqtfsxmquwqsbgzlqn:`);
console.log(`insert into gc_coach_data (user_id, key, value, updated_at)
values ('${USER}', 'gc_mijlpalen', '${esc}', now())
on conflict (user_id, key) do update set value = excluded.value, updated_at = now();`);
