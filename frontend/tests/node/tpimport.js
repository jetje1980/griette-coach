// Vier jaar Garmin erbij, zonder één eigen invoer te overschrijven.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Zij koos de regel zelf: "jouw eigen invoer wint; Garmin vult alleen de
// dagen waar jij niets invulde." Dat is een belofte over 1363 dagen
// historie, en die kan één verkeerde operator stilletjes breken — per dag
// samenvoegen in plaats van per veld is één regel korter en gooit haar
// weging van die ochtend weg.
//
// Dus staat hier het geval dat het verschil maakt: een dag waarop zij
// 9 uur slaap invulde en Garmin 10,92 zegt. Daar moet 9 blijven staan, en
// de rusthartslag die zij niet had moet erbij komen. In dezelfde dag.

import './_storage-stub.js';
import { importeerTrainingPeaks, voegSamen, KLAAR_KEY, VERSIE,
  GEBRUIKT } from '../../src/tpImport.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);
const NU = '2026-12-10';
const lees = (d) => {
  try { return JSON.parse(localStorage.getItem(`gc_log_${d}`) || 'null'); }
  catch { return null; }
};

// ─────────────────────────────────────────────────────────────────
S('1 · De samenvoegregel, per veld');

{
  const hare = { date: '2026-06-16', sleep_hours: 9, battery_end: 30,
    sleep_quality: 3 };
  const garmin = { sleep_hours: 10.92, hr_rest: 61, hrv: 33,
    garmin_batterij_max: 52 };
  const r = voegSamen(hare, garmin, '2026-06-16');
  ok('haar 9 uur slaap blijft staan', r.log.sleep_hours === 9,
    String(r.log.sleep_hours));
  ok('de rusthartslag die zij niet had komt erbij', r.log.hr_rest === 61,
    String(r.log.hr_rest));
  ok('en de HRV ook', r.log.hrv === 33, String(r.log.hrv));
  ok('haar eigen batterij blijft onaangeroerd', r.log.battery_end === 30,
    String(r.log.battery_end));
  ok('Garmins batterij staat er apart naast',
    r.log.garmin_batterij_max === 52, String(r.log.garmin_batterij_max));
  ok('het telt hoeveel velden erbij kwamen', r.toegevoegd === 3,
    String(r.toegevoegd));
  ok('en hoe vaak haar invoer Garmin overstemde', r.behouden === 1,
    String(r.behouden));
}

{
  // Een leeg vakje is niet "ingevuld". Anders blokkeert een null uit een
  // half afgemaakte check-in vier jaar aan metingen.
  const r = voegSamen({ date: '2026-01-01', weight: null, hr_rest: undefined },
    { weight: 62.4, hr_rest: 60 }, '2026-01-01');
  ok('een veld dat zij leeg liet wordt wél gevuld',
    r.log.weight === 62.4 && r.log.hr_rest === 60, JSON.stringify(r.log));
  ok('en dat telt als toegevoegd, niet als behouden',
    r.toegevoegd === 2 && r.behouden === 0, JSON.stringify(r));
}

{
  const r = voegSamen(null, { weight: 67.9 }, '2022-11-26');
  ok('een dag zonder dagboek wordt een nieuw dagboek',
    r.log.weight === 67.9 && r.log.date === '2022-11-26', JSON.stringify(r.log));
}

{
  // Dezelfde waarde aan beide kanten is geen conflict.
  const r = voegSamen({ weight: 62 }, { weight: 62 }, '2026-02-02');
  ok('dezelfde waarde telt niet als overstemd', r.behouden === 0,
    String(r.behouden));
}

// ─────────────────────────────────────────────────────────────────
S('2 · De hele import');

const DATA = {
  '2022-11-26': { sleep_hours: 7.23, weight: 67.9, garmin_batterij_max: 92 },
  '2023-10-23': { sleep_hours: 8.02, hr_rest: 43 },
  '2026-06-16': { sleep_hours: 10.92, hr_rest: 61, hrv: 33 },
  '2027-01-01': { sleep_hours: 8, hr_rest: 60 },   // in de toekomst
  'geen-datum': { sleep_hours: 1 },
};

{
  globalThis.__testStorage.reset({
    'gc_log_2026-06-16': JSON.stringify({ date: '2026-06-16', sleep_hours: 9,
      battery_end: 30 }),
  });
  const r = await importeerTrainingPeaks({ nu: NU, haal: async () => DATA });
  ok('de import loopt', r.gedaan === true, JSON.stringify(r));
  ok('drie dagen uit het verleden', r.dagen === 3, String(r.dagen));
  ok('waarvan twee nog helemaal leeg waren', r.nieuw === 2, String(r.nieuw));
  // De dag in 2027 mag niet mee: een dagboek vooruit vullen maakt de rest
  // van de app in de war — de groene dag, de reeks, de alarmen.
  ok('de dag in de toekomst wordt overgeslagen', r.overgeslagen === 1,
    String(r.overgeslagen));
  ok('en een sleutel die geen datum is ook',
    lees('geen-datum') === null, JSON.stringify(lees('geen-datum')));

  ok('2022 staat erin', lees('2022-11-26')?.weight === 67.9,
    JSON.stringify(lees('2022-11-26')));
  ok('met de Garmin-velden onder hun eigen naam',
    lees('2022-11-26')?.garmin_batterij_max === 92,
    JSON.stringify(lees('2022-11-26')));
  ok('haar rusthartslag van 43 uit 2023 staat erin',
    lees('2023-10-23')?.hr_rest === 43, JSON.stringify(lees('2023-10-23')));
  ok('en op de dag die zij zelf vulde blijft haar slaap staan',
    lees('2026-06-16')?.sleep_hours === 9,
    JSON.stringify(lees('2026-06-16')));
  ok('met de rusthartslag erbij', lees('2026-06-16')?.hr_rest === 61,
    JSON.stringify(lees('2026-06-16')));
  ok('en haar batterij nog intact', lees('2026-06-16')?.battery_end === 30,
    JSON.stringify(lees('2026-06-16')));
  ok('de samenvatting noemt wat er gebeurde',
    /metingen over 3 dagen/.test(r.samenvatting), r.samenvatting);
}

{
  // Tweede keer: niets meer te doen. Anders draait de import bij elke
  // start opnieuw en duwt hij 1363 dagen de synchronisatiewachtrij in.
  const r = await importeerTrainingPeaks({ nu: NU, haal: async () => DATA });
  ok('een tweede keer doet niets', r.gedaan === false, JSON.stringify(r));
  ok('en zegt waarom', r.waarom === 'al gedaan', r.waarom);
  ok('de markering staat in de opslag',
    localStorage.getItem(KLAAR_KEY) === String(VERSIE),
    String(localStorage.getItem(KLAAR_KEY)));
}

{
  // Een mislukte download mag niet als "gedaan" worden afgevinkt: dan
  // blijft de geschiedenis voorgoed weg na één hik in het netwerk.
  globalThis.__testStorage.reset({});
  const r = await importeerTrainingPeaks({ nu: NU,
    haal: async () => { throw new Error('offline'); } });
  ok('een mislukte download is niet "gedaan"', r.gedaan === false,
    JSON.stringify(r));
  ok('en wordt niet gemarkeerd', localStorage.getItem(KLAAR_KEY) === null,
    String(localStorage.getItem(KLAAR_KEY)));
  ok('met de reden erbij', /niet gelezen/.test(r.waarom), r.waarom);
}

{
  globalThis.__testStorage.reset({});
  const r = await importeerTrainingPeaks({ nu: NU, haal: async () => 'onzin' });
  ok('een bestand in de verkeerde vorm wordt geweigerd', r.gedaan === false,
    JSON.stringify(r));
  ok('en ook niet gemarkeerd', localStorage.getItem(KLAAR_KEY) === null,
    String(localStorage.getItem(KLAAR_KEY)));
}

// ─────────────────────────────────────────────────────────────────
S('3 · Welke velden de app echt leest');

ok('het zijn deze vier',
  JSON.stringify(GEBRUIKT) === '["weight","hr_rest","hrv","sleep_hours"]',
  JSON.stringify(GEBRUIKT));

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
