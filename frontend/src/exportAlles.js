// ── Je data, in één bestand, in jouw hand ───────────────────────
//
// Zij vroeg om een backup van alles inclusief foto's. Die kon ik niet
// voor haar maken, en dat is geen tekortkoming maar het ontwerp: de
// foto's staan achter een policy die alleen de ingelogde eigenaar laat
// lezen. Niemand anders komt erbij, ik ook niet.
//
// Dus doet haar eigen browser het, waar ze wél is ingelogd. Dat is ook
// de enige plek waar het hoort: een backup die langs een derde partij
// loopt, is geen backup maar een kopie ergens anders.
//
// Wat erin gaat:
//   data/            alles uit de app, per onderdeel een json-bestand
//   data/dagboeken.json   de 147 dagen, in één bestand en op datum
//   fotos/<datum>/<hoek>.jpg
//   TIJDLIJN.md      wanneer wat, chronologisch
//   LEESMIJ.md       wat elk bestand is
//
// De foto's worden ontdubbeld. In de opslag staan 184 bestanden van
// samen 92 MB, maar dat zijn 21 fotosessies: dezelfde opname is telkens
// opnieuw geüpload. Hier gaat elke unieke afbeelding één keer mee.

import { supabase, getUserId } from './supabase';
import { maakZip, crc32 } from './zip';

const BUCKET = 'progress-photos';

// Sleutels die niet in een backup horen: inloggegevens en wachtrijen.
const NIET_MEE = new Set(['gc_auth_session', 'gc_pending_sync', 'gc_api_key']);

function alleSleutels() {
  const uit = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith('gc_') || NIET_MEE.has(k)) continue;
    uit[k] = localStorage.getItem(k);
  }
  return uit;
}

function parse(v) { try { return JSON.parse(v); } catch { return v; } }

// ── Alle bestanden in de bucket, recursief ──────────────────────
async function lijstMap(pad, diep = 0) {
  if (diep > 4) return [];
  const { data, error } = await supabase.storage.from(BUCKET)
    .list(pad, { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
  if (error || !data) return [];
  const uit = [];
  for (const item of data) {
    const vol = pad ? `${pad}/${item.name}` : item.name;
    if (item.id === null || !item.metadata) {
      uit.push(...await lijstMap(vol, diep + 1));
    } else {
      uit.push({ pad: vol, bytes: item.metadata?.size ?? null,
        gemaakt: item.created_at || item.updated_at || null });
    }
  }
  return uit;
}

// Uit "<uid>/progress/2026-08-20/zij/p_abc.jpg" halen we datum en hoek.
function duid(pad) {
  const d = pad.split('/');
  const datum = d.find(x => /^\d{4}-\d{2}-\d{2}$/.test(x)) || 'ongedateerd';
  const i = d.findIndex(x => x === datum);
  const hoek = (i >= 0 && d[i + 1] && !/\.(jpe?g|png|webp)$/i.test(d[i + 1]))
    ? d[i + 1]
    : (d[d.length - 1] || 'foto').replace(/\.(jpe?g|png|webp)$/i, '');
  const soort = d.includes('workouts') ? 'workouts'
    : d.includes('dreamboard') ? 'dreamboard' : 'voortgang';
  return { datum, hoek, soort };
}

function tijdlijn({ data, fotos }) {
  const perDag = new Map();
  const zet = (datum, regel) => {
    if (!datum) return;
    if (!perDag.has(datum)) perDag.set(datum, []);
    perDag.get(datum).push(regel);
  };

  for (const [k, v] of Object.entries(data)) {
    if (!k.startsWith('gc_log_')) continue;
    const d = parse(v) || {};
    const stukken = [];
    if (d.hr_rest) stukken.push(`rusthartslag ${d.hr_rest}`);
    if (d.hrv) stukken.push(`hrv ${d.hrv}`);
    if (d.weight) stukken.push(`gewicht ${d.weight}`);
    if (d.sleep_hours) stukken.push(`slaap ${d.sleep_hours} u`);
    if (d.cycle_day_one) stukken.push('**cyclusdag 1**');
    if (d.migraine) stukken.push('migraine');
    if (d.strength_done) stukken.push('kracht gedaan');
    if (d.note) stukken.push(`notitie: "${d.note}"`);
    if (stukken.length) zet(k.replace('gc_log_', ''), `dagboek — ${stukken.join(', ')}`);
  }

  for (const w of (parse(data.gc_workouts) || [])) {
    if (!w?.date) continue;
    const km = w.distance ? `${w.distance} km` : '';
    const hr = w.averageHR ? ` bij hartslag ${Math.round(w.averageHR)}` : '';
    zet(w.date, `training — ${w.activityType || 'run'} ${km}${hr}`.trim());
  }

  for (const f of fotos) {
    zet(f.datum, `foto — ${f.hoek} (${f.soort})`);
  }

  const regels = ['# Tijdlijn — wanneer wat', '',
    'Alles wat in de app staat, op datum. Gemaakt op '
      + `${new Date().toISOString().slice(0, 10)}.`, ''];
  for (const datum of [...perDag.keys()].sort().reverse()) {
    regels.push(`## ${datum}`);
    const uniek = [...new Set(perDag.get(datum))];
    for (const r of uniek) regels.push(`- ${r}`);
    regels.push('');
  }
  return regels.join('\n');
}

function leesmij({ aantalSleutels, aantalFotos, aantalUniek, bytes }) {
  return `# Backup van je app

Gemaakt op ${new Date().toLocaleString('nl-NL')}.

## Wat hierin zit

- **data/** — alles uit de app, per onderdeel een json-bestand.
  \`dagboeken.json\` bevat je ${aantalSleutels.logs} dagboeken op datum;
  \`workouts.json\` je trainingen met alle blokken.
- **fotos/** — je voortgangsfoto's, geordend op datum en hoek.
- **TIJDLIJN.md** — wanneer wat, chronologisch, nieuwste eerst.

## Over de foto's

In de opslag staan ${aantalFotos} bestanden, maar dat zijn
${aantalUniek} unieke afbeeldingen: dezelfde opname is door de app
telkens opnieuw geüpload. Hier staat elke afbeelding één keer, onder de
datum van de sessie waar hij bij hoort.

## Wat hier niet in zit

Je inloggegevens en de synchronisatiewachtrij. Die horen niet in een
backup en zijn zo weer opgebouwd.

## Dit bestand teruglezen

De json-bestanden zijn gewone tekst: elk programma dat json leest, opent
ze. Je hebt deze app er niet voor nodig, en dat is het punt — je data is
van jou en blijft leesbaar zonder ons.

Totale omvang: ${(bytes / 1024 / 1024).toFixed(1)} MB.
`;
}

// ── De export zelf ──────────────────────────────────────────────
//
// `onVoortgang` wordt aangeroepen met {stap, klaar, totaal} zodat het
// scherm kan laten zien waar hij is. Tweehonderd foto's ophalen duurt
// even, en een knop die een minuut niets doet lijkt stuk.
export async function exporteerAlles({ onVoortgang = () => {} } = {}) {
  const bestanden = [];
  const data = alleSleutels();

  onVoortgang({ stap: 'Je gegevens verzamelen', klaar: 0, totaal: 1 });

  // 1. De dagboeken samen in één bestand, de rest apart.
  const logs = {};
  for (const [k, v] of Object.entries(data)) {
    if (k.startsWith('gc_log_')) logs[k.replace('gc_log_', '')] = parse(v);
  }
  bestanden.push({ naam: 'data/dagboeken.json',
    data: JSON.stringify(logs, null, 1) });
  for (const [k, v] of Object.entries(data)) {
    if (k.startsWith('gc_log_')) continue;
    bestanden.push({ naam: `data/${k.replace('gc_', '')}.json`,
      data: JSON.stringify(parse(v), null, 1) });
  }

  // 2. De foto's.
  const uid = await getUserId();
  let objecten = [];
  try {
    objecten = [...await lijstMap(uid || ''), ...await lijstMap('')];
  } catch { objecten = []; }
  // Dubbele paden eruit (de twee lijstingen kunnen overlappen).
  const gezien = new Set();
  objecten = objecten.filter(o => {
    if (gezien.has(o.pad)) return false;
    gezien.add(o.pad); return true;
  }).filter(o => /\.(jpe?g|png|webp)$/i.test(o.pad));

  const fotoIndex = [];
  const perSom = new Map();
  let n = 0;
  for (const o of objecten) {
    n += 1;
    onVoortgang({ stap: 'Foto\'s ophalen', klaar: n, totaal: objecten.length });
    try {
      const { data: blob, error } = await supabase.storage.from(BUCKET).download(o.pad);
      if (error || !blob) continue;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const som = `${crc32(bytes)}_${bytes.length}`;
      const { datum, hoek, soort } = duid(o.pad);
      if (perSom.has(som)) {
        fotoIndex.push({ ...perSom.get(som), ookAls: o.pad });
        continue;
      }
      const ext = (o.pad.match(/\.(jpe?g|png|webp)$/i)?.[1] || 'jpg').toLowerCase();
      const naam = soort === 'voortgang'
        ? `fotos/${datum}/${hoek}.${ext}`
        : `fotos/${soort}/${datum}-${hoek}.${ext}`;
      perSom.set(som, { naam, datum, hoek, soort, bron: o.pad });
      fotoIndex.push({ naam, datum, hoek, soort, bron: o.pad, bytes: bytes.length });
      bestanden.push({ naam, data: bytes,
        datum: o.gemaakt ? new Date(o.gemaakt) : new Date() });
    } catch { /* één onleesbare foto mag de hele export niet breken */ }
  }

  bestanden.push({ naam: 'data/fotos-index.json',
    data: JSON.stringify(fotoIndex, null, 1) });

  // 3. Tijdlijn en leesmij.
  const fotos = [...perSom.values()];
  bestanden.push({ naam: 'TIJDLIJN.md', data: tijdlijn({ data, fotos }) });

  const bytes = bestanden.reduce((a, b) => a
    + (b.data instanceof Uint8Array ? b.data.length : b.data.length), 0);
  bestanden.push({ naam: 'LEESMIJ.md', data: leesmij({
    aantalSleutels: { totaal: Object.keys(data).length, logs: Object.keys(logs).length },
    aantalFotos: objecten.length, aantalUniek: perSom.size, bytes,
  }) });

  onVoortgang({ stap: 'Inpakken', klaar: 1, totaal: 1 });
  const zip = maakZip(bestanden);
  return { blob: zip, aantalBestanden: bestanden.length,
    aantalFotos: perSom.size, bytes: zip.size };
}

export function bewaarZip(blob, naam) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = naam || `griette-backup-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
