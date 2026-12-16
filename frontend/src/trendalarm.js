// ── De vier trendalarmen ────────────────────────────────────────
//
// WAAROM DIT BESTAAT
//
// Dit is de enige regelgroep van Cathelijne die niet over trainen gaat
// maar over de vraag of er iets anders aan de hand is. Haar regels (in
// coach-rules.json onder `trend_alerts`) zeggen bij alle vier hetzelfde:
// dit is geen trainingsprobleem meer, bel je arts of revalidatieteam.
//
// De app mat alle onderdelen al — ziekmeldingen, migraine, hoofdpijn na
// trainen, slaap, hartslag bij tempo — maar telde ze niet over weken op.
// Dat is precies het verschil tussen een coach en een dagboek: één
// slechte nacht is een dag, vijf in een week is een patroon.
//
// ─────────────────────────────────────────────────────────────────
// WAT DIT UITDRUKKELIJK NIET IS
//
// Geen diagnose, en geen oordeel over of zij ziek is. Deze module telt
// wat zij zelf heeft ingevuld en zegt wanneer die aantallen een grens
// passeren die haar coach heeft gesteld. Bij elk alarm staat dus het
// getal erbij: drie van de vier alarmen zijn een optelsom die zij zelf
// kan nalopen, en als de optelsom niet klopt met haar gevoel, dan heeft
// zij gelijk en niet de app.
//
// Eén ding scheelt er bewust aan, en dat moet hier staan: Cathelijne
// noemt bij alarm 3 ook misselijkheid. Daar bestond geen veld voor. Het
// is er nu (`symptom_nausea`), maar voor alle dagen vóór vandaag is het
// leeg — dus leest dat alarm over het verleden alleen hoofdpijn,
// uitputting en een slechtere dag erna.

import { todayLocal, addDays, daysBetween } from './datetime';
import { readSymptoms } from './symptoms';
import { loadWorkouts } from './workouts';
import { blokken } from './raceDag';

// ── De grenzen, zoals haar coach ze stelde ──────────────────────
// Deze getallen komen uit coach-rules.json en staan hier als één blok,
// zodat er nooit een tweede plek is waar een grens wordt verzonnen.
export const GRENS = {
  // "3 of meer ziek- of migrainemeldingen in 4 weken"
  ZIEKTE_MELDINGEN: 3,
  ZIEKTE_VENSTER: 28,
  // "gemiddelde HR in easy runs 3 weken op rij stijgend bij gelijk tempo"
  HR_WEKEN: 3,
  // Zonder ondergrens zou één slag ruis een alarm zijn. Drie slagen over
  // drie weken is het kleinste verschil dat in haar data boven de
  // spreiding van terrein uitkomt.
  HR_MIN_STIJGING: 3,
  // "2 of meer keer hoofdpijn/misselijkheid/uitputting na training in 2 weken"
  NA_TRAINING_AANTAL: 2,
  NA_TRAINING_VENSTER: 14,
  // Hoe lang na een loop iets nog "na de training" is. Hetzelfde venster
  // als de PEM-logica elders gebruikt: 24 tot 48 uur.
  NA_TRAINING_DAGEN: 2,
  // "5 of meer slechte nachten in 7 dagen"
  SLAAP_NACHTEN: 5,
  SLAAP_VENSTER: 7,
};

// Een slechte nacht: zij vulde 'slecht' of 'matig' in, of korter dan zes
// uur. Niet ingevuld is niet slecht — dat is het verschil tussen een
// meting en een aanname.
export function slechteNacht(log) {
  if (!log) return null;
  const q = log.sleep_quality != null ? Number(log.sleep_quality) : null;
  const u = log.sleep_hours != null ? Number(log.sleep_hours) : null;
  if (q == null && u == null) return null;
  if (q != null && q <= 1) return true;
  if (u != null && u < 6) return true;
  return false;
}

// ── Alarm 1 · Herhaalde ziekte of migraine ──────────────────────
//
// Drie meldingen, niet drie dagen. Een griep van vier dagen is één
// melding; dat is wat Cathelijne bedoelt en het is ook het enige dat
// iets zegt. Dus: opeenvolgende dagen worden samengevoegd tot een
// episode, met één dag tussenruimte als dezelfde episode — zij vult niet
// elke dag in.
export function ziekteEpisodes({ currentDate = todayLocal(), logs = {},
  venster = GRENS.ZIEKTE_VENSTER } = {}) {
  const vanaf = addDays(currentDate, -(venster - 1));
  const dagen = [];
  for (const [datum, log] of Object.entries(logs)) {
    if (!datum || datum < vanaf || datum > currentDate) continue;
    const s = readSymptoms(log);
    const ziek = s.infection.present;
    const migraine = s.migraine.present;
    if (ziek || migraine) dagen.push({ datum, ziek, migraine });
  }
  dagen.sort((a, b) => a.datum.localeCompare(b.datum));

  const episodes = [];
  for (const d of dagen) {
    const vorige = episodes[episodes.length - 1];
    if (vorige && daysBetween(vorige.tot, d.datum) <= 2) {
      vorige.tot = d.datum;
      vorige.dagen += 1;
      vorige.ziek = vorige.ziek || d.ziek;
      vorige.migraine = vorige.migraine || d.migraine;
    } else {
      episodes.push({ van: d.datum, tot: d.datum, dagen: 1,
        ziek: d.ziek, migraine: d.migraine });
    }
  }
  return episodes;
}

// ── Alarm 2 · Easy-hartslag loopt op bij gelijk tempo ───────────
//
// "Bij gelijk tempo" is het hele punt, en ook het moeilijke deel. Een
// hartslag die oploopt terwijl zij harder loopt zegt niets. Dus: neem
// alleen blokken binnen één tempoband, en vergelijk per week de mediaan.
//
// De band komt uit haar eigen blokken van de afgelopen weken en niet uit
// een afspraak: het middelste deel van wat zij werkelijk liep. Zonder
// blok in die band in een week is er niets te vergelijken, en dan zwijgt
// dit alarm in plaats van twee weken met elkaar te vergelijken en de
// derde te verzinnen.
const BAND_BREEDTE = 0.75;   // minuten per km aan weerszijden van het midden

export function easyHartslagPerWeek({ currentDate = todayLocal(), workouts = null,
  weken = GRENS.HR_WEKEN } = {}) {
  const dagen = weken * 7;
  const alle = blokken({ currentDate, workouts: workouts || loadWorkouts(),
    venster: dagen });
  // Alleen blokken van een minuut of langer: korter is een versnelling en
  // geen tempo waar een hartslag bij hoort.
  const bruikbaar = alle.filter(b => b.sec >= 60);
  if (bruikbaar.length < weken) return { known: false, why: 'Te weinig loopblokken.' };

  const tempos = bruikbaar.map(b => b.paceMin).sort((a, b) => a - b);
  const midden = tempos[Math.floor(tempos.length / 2)];
  const onder = midden - BAND_BREEDTE;
  const boven = midden + BAND_BREEDTE;
  const inBand = bruikbaar.filter(b => b.paceMin >= onder && b.paceMin <= boven);

  const perWeek = [];
  for (let i = weken - 1; i >= 0; i--) {
    const tot = addDays(currentDate, -(i * 7));
    const van = addDays(tot, -6);
    const week = inBand.filter(b => b.date >= van && b.date <= tot);
    const hrs = week.map(b => b.hr).sort((a, b) => a - b);
    perWeek.push({
      van, tot, blokken: week.length,
      hr: hrs.length ? hrs[Math.floor(hrs.length / 2)] : null,
    });
  }

  return {
    known: perWeek.every(w => w.hr != null),
    band: { onder, boven },
    perWeek,
    why: perWeek.every(w => w.hr != null) ? null
      : 'Niet elke week heeft een loopblok in dezelfde tempoband.',
  };
}

// ── Alarm 3 · Klachten na het trainen ───────────────────────────
//
// Hoofdpijn, misselijkheid of uitputting binnen twee dagen na een loop.
// Niet elke hoofdpijn: die van ernst 1 is er bij haar vaak en hoort bij
// haar cyclus. Vanaf ernst 2, of een expliciet gemeld signaal.
//
// En: wat zij zelf aan iets anders toeschreef telt niet mee. Dat is
// dezelfde regel als in verdragen.js — vulde zij "migraine" of "cyclus"
// in als oorzaak, dan is het niet de training, en een alarm dat haar
// eigen lezing overstemt is geen alarm maar een aanname.
export function klachtenNaTraining({ currentDate = todayLocal(), logs = {},
  workouts = null, venster = GRENS.NA_TRAINING_VENSTER } = {}) {
  const vanaf = addDays(currentDate, -(venster - 1));
  const loopdagen = new Set((workouts || loadWorkouts())
    .filter(w => w?.date && (w.activityType === 'run' || w.activityType == null))
    .map(w => w.date));

  const treffers = [];
  for (const [datum, log] of Object.entries(logs)) {
    if (!datum || datum < vanaf || datum > currentDate) continue;
    // Was er een loop in de twee dagen hiervoor, de dag zelf meegerekend?
    let loop = null;
    for (let i = 0; i <= GRENS.NA_TRAINING_DAGEN; i++) {
      const d = addDays(datum, -i);
      if (loopdagen.has(d)) { loop = d; break; }
    }
    if (!loop) continue;

    const s = readSymptoms(log);
    // Haar eigen duiding gaat voor.
    if (s.migraine.present || s.causes.includes('cyclus')
      || s.causes.includes('ziek')) continue;

    const wat = [];
    if (s.headache.severity != null && s.headache.severity >= 2) wat.push('hoofdpijn');
    if (log.symptom_nausea) wat.push('misselijkheid');
    if (s.signs.some(x => x.id === 'malaise')) wat.push('uitputting');
    if (s.signs.some(x => x.id === 'next_day_worse')) wat.push('slechtere dag erna');
    if (wat.length) treffers.push({ datum, loop, wat });
  }
  treffers.sort((a, b) => a.datum.localeCompare(b.datum));
  return treffers;
}

// ── Alarm 4 · Slecht slapen ─────────────────────────────────────
export function slaapWeek({ currentDate = todayLocal(), logs = {},
  venster = GRENS.SLAAP_VENSTER } = {}) {
  let slecht = 0, gemeten = 0;
  const nachten = [];
  for (let i = 0; i < venster; i++) {
    const datum = addDays(currentDate, -i);
    const uitslag = slechteNacht(logs[datum]);
    if (uitslag == null) continue;
    gemeten += 1;
    if (uitslag) slecht += 1;
    nachten.push({ datum, slecht: uitslag });
  }
  return { slecht, gemeten, venster, nachten };
}

// ── De vier alarmen bij elkaar ──────────────────────────────────
//
// Elk alarm levert dezelfde vorm, want ze worden op één plek getoond:
//
//   id       om hem terug te vinden
//   kop      één regel, wat er aan de hand is
//   basis    de getallen waarop het rust — zodat zij het kan nalopen
//   advies   wat haar coach zegt te doen
//   arts     of hier "bel je arts of revalidatieteam" bij hoort
//   beperkt  wat dit vandaag onmogelijk maakt, als dat zo is
export function trendalarmen({ currentDate = todayLocal(), logs = {},
  workouts = null } = {}) {
  const w = workouts || loadWorkouts();
  const uit = [];

  // 1 · Herhaalde ziekte of migraine
  const episodes = ziekteEpisodes({ currentDate, logs });
  if (episodes.length >= GRENS.ZIEKTE_MELDINGEN) {
    const soorten = [];
    if (episodes.some(e => e.ziek)) soorten.push('ziek');
    if (episodes.some(e => e.migraine)) soorten.push('migraine');
    uit.push({
      id: 'herhaalde_ziekte',
      kop: `${episodes.length} keer ${soorten.join(' of ')} in vier weken`,
      basis: episodes.map(e => e.van === e.tot ? e.van.slice(5)
        : `${e.van.slice(5)}–${e.tot.slice(5)}`).join(' · '),
      advies: 'Dit is geen trainingsvraag meer. Neem contact op met je arts '
        + 'of je revalidatieteam, en laat het schema er even buiten.',
      arts: true,
      beperkt: null,
    });
  }

  // 2 · Easy-hartslag loopt op bij gelijk tempo
  const hr = easyHartslagPerWeek({ currentDate, workouts: w });
  if (hr.known) {
    const r = hr.perWeek;
    const stijgtElkeWeek = r.every((x, i) => i === 0 || x.hr > r[i - 1].hr);
    const totaal = r[r.length - 1].hr - r[0].hr;
    if (stijgtElkeWeek && totaal >= GRENS.HR_MIN_STIJGING) {
      uit.push({
        id: 'easy_hr_stijgt',
        kop: `Je hartslag bij hetzelfde tempo liep drie weken op rij op: `
          + `${r.map(x => x.hr).join(' → ')}`,
        basis: `Loopblokken tussen ${(hr.band.onder).toFixed(1).replace('.', ',')} en `
          + `${(hr.band.boven).toFixed(1).replace('.', ',')} min/km, `
          + `${r.map(x => `${x.blokken} in de week van ${x.van.slice(5)}`).join(', ')}.`,
        advies: `${totaal} slagen meer voor hetzelfde werk. Zet de intensiteit `
          + 'omlaag — alles rustig, niets hard — en leg dit voor aan je arts '
          + 'of revalidatieteam.',
        arts: true,
        beperkt: 'intensiteit',
      });
    }
  }

  // 3 · Klachten na het trainen
  const na = klachtenNaTraining({ currentDate, logs, workouts: w });
  if (na.length >= GRENS.NA_TRAINING_AANTAL) {
    const watAlles = [...new Set(na.flatMap(t => t.wat))];
    uit.push({
      id: 'klachten_na_training',
      kop: `${na.length} keer ${watAlles.join(' of ')} na het lopen, in twee weken`,
      basis: na.map(t => `${t.datum.slice(5)} (na ${t.loop.slice(5)}): `
        + t.wat.join(', ')).join(' · '),
      advies: 'Dit patroon hoort niet bij opbouwen. Zet het volume omlaag — '
        + 'minder en korter, niet rustiger — en bespreek het met je arts of '
        + 'revalidatieteam.',
      arts: true,
      beperkt: 'volume',
    });
  }

  // 4 · Slecht slapen
  const slaap = slaapWeek({ currentDate, logs });
  if (slaap.slecht >= GRENS.SLAAP_NACHTEN) {
    uit.push({
      id: 'slecht_slapen',
      kop: `${slaap.slecht} slechte nachten in zeven dagen`,
      basis: `${slaap.gemeten} nachten ingevuld, ${slaap.slecht} slecht of korter `
        + 'dan zes uur.',
      advies: 'Deze week niets intensief en niets in de avond. Slaap is hier de '
        + 'training; een harde sessie op vier uur slaap kost je meer dan hij '
        + 'oplevert.',
      arts: false,
      beperkt: 'intensiteit_en_avond',
    });
  }

  return {
    alarmen: uit,
    // Wat de alarmen samen vandaag onmogelijk maken. Dit is wat de
    // poortwachter leest; de rest is voor haar om te lezen.
    geenIntensiteit: uit.some(a => a.beperkt === 'intensiteit'
      || a.beperkt === 'intensiteit_en_avond'),
    geenAvond: uit.some(a => a.beperkt === 'intensiteit_en_avond'),
    minderVolume: uit.some(a => a.beperkt === 'volume'),
    naarDeArts: uit.some(a => a.arts),
  };
}
